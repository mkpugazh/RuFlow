package com.ruflow.transfer_service.service;

import com.ruflow.transfer_service.dto.CreatePaymentRequestDto;
import com.ruflow.transfer_service.dto.CreateTransferRequest;
import com.ruflow.transfer_service.dto.RecipientSummaryDto;
import com.ruflow.transfer_service.dto.UpdatePaymentRequestStatusDto;
import com.ruflow.transfer_service.model.PaymentRequestRecord;
import com.ruflow.transfer_service.model.PaymentRequestStatus;
import com.ruflow.transfer_service.model.TransferRecord;
import com.ruflow.transfer_service.model.TransferStatus;
import com.ruflow.transfer_service.model.TransferTransaction;
import com.ruflow.transfer_service.repository.PaymentRequestRepository;
import com.ruflow.transfer_service.repository.TransferRepository;
import com.ruflow.transfer_service.repository.TransferTransactionRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

@Service
public class TransferService {

    public record TransferCreationResult(TransferRecord record, boolean replay) {
    }

    private final TransferRepository transferRepository;
    private final TransferTransactionRepository transferTransactionRepository;
    private final PaymentRequestRepository paymentRequestRepository;
    private final RestClient restClient;
    private final String accountServiceUrl;

    public TransferService(
            TransferRepository transferRepository,
            TransferTransactionRepository transferTransactionRepository,
            PaymentRequestRepository paymentRequestRepository,
            @Value("${ruflow.services.account-url:http://localhost:8081}") String accountServiceUrl
    ) {
        this.transferRepository = transferRepository;
        this.transferTransactionRepository = transferTransactionRepository;
        this.paymentRequestRepository = paymentRequestRepository;
        this.restClient = RestClient.create();
        this.accountServiceUrl = accountServiceUrl;
    }

    public TransferCreationResult createTransfer(String idempotencyKey, CreateTransferRequest request) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Idempotency-Key header is required"
            );
        }

        String normalizedKey = idempotencyKey.trim();
        String sourceAccountId = request.sourceAccountId().trim();
        String explicitDestinationId = (request.destinationAccountId() == null || request.destinationAccountId().isBlank())
                ? null
                : request.destinationAccountId().trim();
        String counterpartyName = request.counterpartyName().trim();
        String counterpartyAccount = request.counterpartyAccount().trim();
        String counterpartyIfsc = (request.counterpartyIfsc() == null || request.counterpartyIfsc().isBlank())
                ? null
                : request.counterpartyIfsc().trim().toUpperCase();
        String currency = (request.currency() == null || request.currency().isBlank())
                ? "INR"
                : request.currency().trim().toUpperCase();
        String memo = (request.memo() == null || request.memo().isBlank())
                ? "Idempotent transfer"
                : request.memo().trim();

        Map<String, Map<String, Object>> accountsByNumber = loadAccountsByNumber();
        Map<String, Object> sourceAccountInfo = fetchAccountById(sourceAccountId);
        String sourceAccountNumber = resolveDigits(
                request.sourceAccountNumber(),
                sourceAccountInfo != null ? String.valueOf(sourceAccountInfo.getOrDefault("accountNumber", "")) : null
        );
        String sourceOwnerName = sourceAccountInfo != null && sourceAccountInfo.get("ownerName") != null
                ? String.valueOf(sourceAccountInfo.get("ownerName"))
                : sourceAccountId;
        String sourceIfsc = sourceAccountInfo != null && sourceAccountInfo.get("ifscCode") != null
                ? String.valueOf(sourceAccountInfo.get("ifscCode"))
                : "RFLO000000001";

        String destinationAccountId = explicitDestinationId;
        if (destinationAccountId == null && counterpartyAccount.matches("^\\d{16}$")) {
            Map<String, Object> matchedDest = accountsByNumber.get(counterpartyAccount);
            if (matchedDest != null && matchedDest.get("id") != null) {
                destinationAccountId = String.valueOf(matchedDest.get("id"));
            }
        }

        if (destinationAccountId != null && destinationAccountId.equals(sourceAccountId)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Destination account must differ from source account"
            );
        }

        Optional<TransferRecord> existing = transferRepository.findByIdempotencyKey(normalizedKey);
        if (existing.isPresent()) {
            return handleExistingIdempotencyRecord(
                    existing.get(),
                    sourceAccountId,
                    counterpartyAccount,
                    request.amountMinor()
            );
        }

        TransferRecord pendingRecord = new TransferRecord();
        pendingRecord.setIdempotencyKey(normalizedKey);
        pendingRecord.setSourceAccountId(sourceAccountId);
        pendingRecord.setDestinationAccountId(destinationAccountId);
        pendingRecord.setCounterpartyName(counterpartyName);
        pendingRecord.setCounterpartyAccount(counterpartyAccount);
        pendingRecord.setCounterpartyIfsc(counterpartyIfsc);
        pendingRecord.setAmountMinor(request.amountMinor());
        pendingRecord.setCurrency(currency);
        pendingRecord.setMemo(memo);
        pendingRecord.setStatus(TransferStatus.PENDING);

        TransferRecord reserved;
        try {
            reserved = transferRepository.saveAndFlush(pendingRecord);
        } catch (DataIntegrityViolationException ex) {
            Optional<TransferRecord> concurrent = transferRepository.findByIdempotencyKey(normalizedKey);
            if (concurrent.isPresent()) {
                return handleExistingIdempotencyRecord(
                        concurrent.get(),
                        sourceAccountId,
                        counterpartyAccount,
                        request.amountMinor()
                );
            }
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Duplicate idempotency key in flight"
            );
        }

        Long debitRunningBalance;
        Long creditRunningBalance = null;
        try {
            Map<String, Object> debitEntry = postLedgerEntry(
                    sourceAccountId,
                    "DEBIT",
                    request.amountMinor(),
                    counterpartyName,
                    memo + " (" + counterpartyAccount + ")",
                    "2010 Accounts Payable",
                    destinationAccountId != null ? "1020 Treasury Clearing" : "1010 Cash Clearing"
            );
            debitRunningBalance = extractRunningBalance(debitEntry);

            if (destinationAccountId != null) {
                try {
                    Map<String, Object> creditEntry = postLedgerEntry(
                            destinationAccountId,
                            "CREDIT",
                            request.amountMinor(),
                            sourceOwnerName,
                            "Incoming settlement: " + memo,
                            "1010 Cash Clearing",
                            "4010 Client Settlements"
                    );
                    creditRunningBalance = extractRunningBalance(creditEntry);
                } catch (RuntimeException creditEx) {
                    compensateSourceDebit(
                            sourceAccountId,
                            request.amountMinor(),
                            counterpartyName,
                            "Reversal of failed inter-account credit: " + memo
                    );
                    throw creditEx;
                }
            }
        } catch (RuntimeException ex) {
            transferRepository.deleteById(reserved.getId());
            throw ex;
        }

        reserved.setStatus(TransferStatus.COMPLETED);
        TransferRecord completed = transferRepository.save(reserved);

        recordTransferTransactions(
                sourceAccountNumber,
                sourceOwnerName,
                sourceIfsc,
                counterpartyAccount,
                counterpartyName,
                counterpartyIfsc,
                destinationAccountId != null,
                request.amountMinor(),
                currency,
                memo,
                debitRunningBalance,
                creditRunningBalance
        );

        return new TransferCreationResult(completed, false);
    }

    private void recordTransferTransactions(
            String sourceAccountNumber,
            String sourceOwnerName,
            String sourceIfsc,
            String counterpartyAccount,
            String counterpartyName,
            String counterpartyIfsc,
            boolean isInternal,
            Long amountMinor,
            String currency,
            String memo,
            Long debitRunningBalance,
            Long creditRunningBalance
    ) {
        if (sourceAccountNumber == null || !sourceAccountNumber.matches("^\\d{16}$")) {
            return;
        }
        String cpAcc = resolveDigits(counterpartyAccount, null);
        if (cpAcc == null || !cpAcc.matches("^\\d{16}$")) {
            return;
        }
        String resolvedIfsc = (counterpartyIfsc != null && counterpartyIfsc.matches("^RFLO000[A-Z0-9]{6}$"))
                ? counterpartyIfsc
                : "RFLO000000000";

        TransferTransaction debitTx = new TransferTransaction();
        debitTx.setId(generateTxId());
        debitTx.setAccountNumber(sourceAccountNumber);
        debitTx.setTxChannel("USER_TRANSFER");
        debitTx.setOccurredAt(Instant.now());
        debitTx.setCounterparty(counterpartyName);
        debitTx.setCounterpartyAccount(cpAcc);
        debitTx.setCounterpartyIfsc(resolvedIfsc);
        debitTx.setDescription(memo);
        debitTx.setDirection("DEBIT");
        debitTx.setDebitAccount("2010 Accounts Payable");
        debitTx.setCreditAccount("1010 Cash Clearing");
        debitTx.setAmountMinor(-Math.abs(amountMinor));
        debitTx.setRunningBalanceMinor(debitRunningBalance != null ? debitRunningBalance : 0L);
        debitTx.setCurrency(currency);
        debitTx.setStatus("COMPLETED");
        transferTransactionRepository.save(debitTx);

        if (isInternal && creditRunningBalance != null) {
            TransferTransaction creditTx = new TransferTransaction();
            creditTx.setId(generateTxId());
            creditTx.setAccountNumber(cpAcc);
            creditTx.setTxChannel("USER_TRANSFER");
            creditTx.setOccurredAt(Instant.now());
            creditTx.setCounterparty(sourceOwnerName);
            creditTx.setCounterpartyAccount(sourceAccountNumber);
            creditTx.setCounterpartyIfsc(
                    sourceIfsc != null && sourceIfsc.matches("^RFLO000[A-Z0-9]{6}$")
                            ? sourceIfsc
                            : "RFLO000000000"
            );
            creditTx.setDescription("Incoming transfer: " + memo);
            creditTx.setDirection("CREDIT");
            creditTx.setDebitAccount("1010 Cash Clearing");
            creditTx.setCreditAccount("4010 Client Settlements");
            creditTx.setAmountMinor(Math.abs(amountMinor));
            creditTx.setRunningBalanceMinor(creditRunningBalance);
            creditTx.setCurrency(currency);
            creditTx.setStatus("COMPLETED");
            transferTransactionRepository.save(creditTx);
        }
    }

    private String generateTxId() {
        return "TX-" + ThreadLocalRandom.current().nextInt(10000, 99999)
                + ThreadLocalRandom.current().nextInt(10, 99);
    }

    private TransferCreationResult handleExistingIdempotencyRecord(
            TransferRecord existing,
            String sourceAccountId,
            String counterpartyAccount,
            Long amountMinor
    ) {
        if (existing.getStatus() == TransferStatus.PENDING) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Transfer with this Idempotency-Key is currently in progress"
            );
        }
        boolean matches = Objects.equals(existing.getSourceAccountId(), sourceAccountId)
                && Objects.equals(existing.getCounterpartyAccount(), counterpartyAccount)
                && Objects.equals(existing.getAmountMinor(), amountMinor);
        if (!matches) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Idempotency-Key already used with different transfer details"
            );
        }
        return new TransferCreationResult(existing, true);
    }

    private Map<String, Object> postLedgerEntry(
            String accountId,
            String direction,
            Long amountMinor,
            String counterparty,
            String description,
            String debitAccount,
            String creditAccount
    ) {
        Map<String, Object> ledgerPayload = Map.of(
                "direction", direction,
                "amountMinor", amountMinor,
                "counterparty", counterparty,
                "description", description,
                "debitAccount", debitAccount,
                "creditAccount", creditAccount
        );

        try {
            return restClient.post()
                    .uri(accountServiceUrl + "/api/v1/accounts/" + accountId + "/ledger")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(ledgerPayload)
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {});
        } catch (RestClientResponseException ex) {
            throw new ResponseStatusException(
                    HttpStatus.valueOf(ex.getStatusCode().value()),
                    "Account service rejected " + direction.toLowerCase() + ": " + ex.getResponseBodyAsString()
            );
        } catch (Exception ex) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to reach account-service on " + accountServiceUrl
            );
        }
    }

    private Long extractRunningBalance(Map<String, Object> entry) {
        if (entry == null || entry.get("runningBalanceMinor") == null) {
            return null;
        }
        return ((Number) entry.get("runningBalanceMinor")).longValue();
    }

    private void compensateSourceDebit(
            String sourceAccountId,
            Long amountMinor,
            String counterparty,
            String description
    ) {
        try {
            postLedgerEntry(
                    sourceAccountId,
                    "CREDIT",
                    amountMinor,
                    counterparty,
                    description,
                    "1010 Cash Clearing",
                    "4010 Reversal Clearing"
            );
        } catch (RuntimeException ignored) {
            // Best-effort compensation if destination credit failed
        }
    }

    private List<Map<String, Object>> fetchAllAccounts() {
        try {
            List<Map<String, Object>> accounts = restClient.get()
                    .uri(accountServiceUrl + "/api/v1/accounts")
                    .retrieve()
                    .body(new ParameterizedTypeReference<List<Map<String, Object>>>() {});
            return accounts != null ? accounts : List.of();
        } catch (Exception ex) {
            return List.of();
        }
    }

    private Map<String, Object> fetchAccountById(String accountId) {
        try {
            return restClient.get()
                    .uri(accountServiceUrl + "/api/v1/accounts/" + accountId)
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {});
        } catch (Exception ex) {
            return null;
        }
    }

    private Map<String, Map<String, Object>> loadAccountsByNumber() {
        Map<String, Map<String, Object>> map = new HashMap<>();
        for (Map<String, Object> acc : fetchAllAccounts()) {
            Object rawNum = acc.get("accountNumber");
            if (rawNum != null) {
                String digits = String.valueOf(rawNum).replaceAll("\\D", "");
                if (digits.length() == 16) {
                    map.put(digits, acc);
                }
            }
        }
        return map;
    }

    private String resolveDigits(String primary, String fallback) {
        if (primary != null) {
            String d = primary.replaceAll("\\D", "");
            if (d.length() == 16) {
                return d;
            }
        }
        if (fallback != null) {
            String d = fallback.replaceAll("\\D", "");
            if (d.length() == 16) {
                return d;
            }
        }
        return null;
    }

    public List<TransferRecord> getAllTransfers() {
        return transferRepository.findAllByOrderByCreatedAtDesc();
    }

    public TransferRecord getTransferById(String id) {
        return transferRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Transfer not found: " + id
                ));
    }

    public List<TransferTransaction> getTransactions(String accountNumber, String accountId) {
        String resolvedNumber = resolveDigits(accountNumber, accountId);
        if (resolvedNumber == null && accountId != null && !accountId.isBlank()) {
            Map<String, Object> acc = fetchAccountById(accountId.trim());
            if (acc != null && acc.get("accountNumber") != null) {
                resolvedNumber = resolveDigits(String.valueOf(acc.get("accountNumber")), null);
            }
        }
        if (resolvedNumber != null) {
            return transferTransactionRepository.findByAccountNumberOrderByOccurredAtDesc(resolvedNumber);
        }
        return transferTransactionRepository.findAllByOrderByOccurredAtDesc();
    }

    public List<RecipientSummaryDto> getRecipients() {
        List<TransferTransaction> allTransactions = transferTransactionRepository.findAllByOrderByOccurredAtDesc();
        Map<String, List<TransferTransaction>> txByAccountNumber = new LinkedHashMap<>();
        for (TransferTransaction tx : allTransactions) {
            String accNum = tx.getAccountNumber();
            if (accNum != null && !accNum.isBlank()) {
                txByAccountNumber.computeIfAbsent(accNum, k -> new ArrayList<>()).add(tx);
            }
        }

        List<RecipientSummaryDto> recipients = new ArrayList<>();
        Map<String, Boolean> seenAccountNumbers = new HashMap<>();

        for (Map<String, Object> acc : fetchAllAccounts()) {
            Object rawNum = acc.get("accountNumber");
            if (rawNum == null) {
                continue;
            }
            String accNum = resolveDigits(String.valueOf(rawNum), null);
            if (accNum == null) {
                continue;
            }
            seenAccountNumbers.put(accNum, Boolean.TRUE);
            String id = String.valueOf(acc.getOrDefault("id", accNum));
            String name = String.valueOf(acc.getOrDefault("ownerName", acc.getOrDefault("name", "RuFlow Account")));
            String ifsc = acc.get("ifscCode") != null ? String.valueOf(acc.get("ifscCode")) : "";
            String currency = acc.get("currency") != null ? String.valueOf(acc.get("currency")) : "INR";
            Long availableMinor = acc.get("availableMinor") instanceof Number n ? n.longValue() : null;

            List<RecipientSummaryDto.PreviousTransactionDto> prev = txByAccountNumber
                    .getOrDefault(accNum, List.of())
                    .stream()
                    .limit(6)
                    .map(tx -> new RecipientSummaryDto.PreviousTransactionDto(
                            tx.getId(),
                            tx.getCounterparty(),
                            tx.getDescription(),
                            tx.getAmountMinor(),
                            tx.getCurrency(),
                            tx.getOccurredAt()
                    ))
                    .toList();

            recipients.add(new RecipientSummaryDto(id, name, accNum, ifsc, currency, availableMinor, prev));
        }

        Map<String, List<TransferRecord>> externalGrouped = new LinkedHashMap<>();
        for (TransferRecord record : transferRepository.findAllByOrderByCreatedAtDesc()) {
            if (record.getStatus() != TransferStatus.COMPLETED) {
                continue;
            }
            String cpDigits = resolveDigits(record.getCounterpartyAccount(), null);
            if (cpDigits != null && seenAccountNumbers.containsKey(cpDigits)) {
                continue;
            }
            String key = record.getCounterpartyAccount() + "|" + (record.getCounterpartyIfsc() == null ? "" : record.getCounterpartyIfsc());
            externalGrouped.computeIfAbsent(key, k -> new ArrayList<>()).add(record);
        }

        for (Map.Entry<String, List<TransferRecord>> entry : externalGrouped.entrySet()) {
            List<TransferRecord> group = entry.getValue();
            TransferRecord latest = group.get(0);
            List<RecipientSummaryDto.PreviousTransactionDto> history = group.stream()
                    .limit(5)
                    .map(tr -> new RecipientSummaryDto.PreviousTransactionDto(
                            tr.getId(),
                            tr.getCounterpartyName(),
                            tr.getMemo(),
                            -Math.abs(tr.getAmountMinor()),
                            tr.getCurrency(),
                            tr.getCreatedAt()
                    ))
                    .toList();

            recipients.add(new RecipientSummaryDto(
                    entry.getKey(),
                    latest.getCounterpartyName(),
                    latest.getCounterpartyAccount(),
                    latest.getCounterpartyIfsc() == null ? "" : latest.getCounterpartyIfsc(),
                    latest.getCurrency(),
                    null,
                    history
            ));
        }

        return recipients;
    }

    public List<PaymentRequestRecord> getPaymentRequests() {
        return paymentRequestRepository.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public PaymentRequestRecord createPaymentRequest(
            String headerIdempotencyKey,
            CreatePaymentRequestDto dto
    ) {
        String resolvedKey = (headerIdempotencyKey != null && !headerIdempotencyKey.isBlank())
                ? headerIdempotencyKey.trim()
                : (dto.idempotencyKey() != null && !dto.idempotencyKey().isBlank()
                ? dto.idempotencyKey().trim()
                : null);

        if (resolvedKey != null) {
            Optional<PaymentRequestRecord> existing = paymentRequestRepository.findByIdempotencyKey(resolvedKey);
            if (existing.isPresent()) {
                return existing.get();
            }
        }

        PaymentRequestRecord record = new PaymentRequestRecord();
        record.setIdempotencyKey(resolvedKey);
        record.setSourceAccountId(dto.sourceAccountId().trim());
        record.setFromName(dto.fromName().trim());
        record.setFromAccount(dto.fromAccount().trim());
        record.setFromIfsc(
                (dto.fromIfsc() == null || dto.fromIfsc().isBlank())
                        ? null
                        : dto.fromIfsc().trim().toUpperCase()
        );
        record.setAmountMinor(dto.amountMinor());
        record.setCurrency(
                (dto.currency() == null || dto.currency().isBlank())
                        ? "INR"
                        : dto.currency().trim().toUpperCase()
        );
        record.setMemo(
                (dto.memo() == null || dto.memo().isBlank())
                        ? "Payment request"
                        : dto.memo().trim()
        );
        record.setStatus(PaymentRequestStatus.PENDING);

        return paymentRequestRepository.save(record);
    }

    @Transactional
    public PaymentRequestRecord updatePaymentRequestStatus(
            String id,
            UpdatePaymentRequestStatusDto dto
    ) {
        PaymentRequestRecord record = paymentRequestRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Payment request not found: " + id
                ));
        record.setStatus(dto.status());
        return paymentRequestRepository.save(record);
    }
}