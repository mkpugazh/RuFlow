package com.ruflow.account_service.service;

import com.ruflow.account_service.dto.PostLedgerEntryRequest;
import com.ruflow.account_service.model.Account;
import com.ruflow.account_service.model.AccountUser;
import com.ruflow.account_service.model.LedgerDirection;
import com.ruflow.account_service.model.LedgerEntry;
import com.ruflow.account_service.repository.AccountRepository;
import com.ruflow.account_service.repository.AccountUserRepository;
import com.ruflow.account_service.repository.LedgerEntryRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

@Service
public class LedgerService {

    private final AccountRepository accountRepository;
    private final AccountUserRepository accountUserRepository;
    private final LedgerEntryRepository ledgerEntryRepository;

    public LedgerService(
            AccountRepository accountRepository,
            AccountUserRepository accountUserRepository,
            LedgerEntryRepository ledgerEntryRepository
    ) {
        this.accountRepository = accountRepository;
        this.accountUserRepository = accountUserRepository;
        this.ledgerEntryRepository = ledgerEntryRepository;
    }

    @Transactional
    public LedgerEntry postEntry(String accountId, PostLedgerEntryRequest request) {
        long amount = request.amountMinor();
        Optional<AccountUser> userOpt = accountUserRepository.findByAccountIdForUpdate(accountId);

        String resolvedAccountId;
        String currency;
        long nextBalance;

        if (userOpt.isPresent()) {
            AccountUser user = userOpt.get();
            long currentBalance = user.getAvailableMinor();
            if (request.direction() == LedgerDirection.DEBIT) {
                if (amount > currentBalance) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Insufficient balance for debit"
                    );
                }
                nextBalance = currentBalance - amount;
                user.setMonthlyOutflowMinor(user.getMonthlyOutflowMinor() + amount);
            } else {
                nextBalance = currentBalance + amount;
                user.setMonthlyInflowMinor(user.getMonthlyInflowMinor() + amount);
            }
            user.setAvailableMinor(nextBalance);
            accountUserRepository.save(user);
            resolvedAccountId = user.getAccountId();
            currency = user.getCurrency();
        } else {
            Account account = accountRepository.findByIdForUpdate(accountId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "Account not found: " + accountId
                    ));
            long currentBalance = account.getAvailableBalanceMinor();
            if (request.direction() == LedgerDirection.DEBIT) {
                if (amount > currentBalance) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Insufficient balance for debit"
                    );
                }
                nextBalance = currentBalance - amount;
            } else {
                nextBalance = currentBalance + amount;
            }
            account.setAvailableBalanceMinor(nextBalance);
            accountRepository.save(account);
            resolvedAccountId = account.getId();
            currency = account.getCurrency();
        }

        LedgerEntry entry = new LedgerEntry();
        entry.setAccountId(resolvedAccountId);
        entry.setDirection(request.direction());
        entry.setAmountMinor(amount);
        entry.setRunningBalanceMinor(nextBalance);
        entry.setCurrency(currency);
        entry.setCounterparty(request.counterparty().trim());
        entry.setDescription(
                (request.description() == null || request.description().isBlank())
                        ? request.direction() + " entry"
                        : request.description().trim()
        );
        entry.setDebitAccount(
                (request.debitAccount() == null || request.debitAccount().isBlank())
                        ? (request.direction() == LedgerDirection.DEBIT ? "2010 Accounts Payable" : "1010 Cash Clearing")
                        : request.debitAccount().trim()
        );
        entry.setCreditAccount(
                (request.creditAccount() == null || request.creditAccount().isBlank())
                        ? (request.direction() == LedgerDirection.CREDIT ? "4010 Funding / Settlement" : "1010 Cash Clearing")
                        : request.creditAccount().trim()
        );

        return ledgerEntryRepository.save(entry);
    }

    @Transactional
    public void recordOpeningCredit(Account account) {
        if (account.getAvailableBalanceMinor() == null || account.getAvailableBalanceMinor() <= 0) {
            return;
        }

        LedgerEntry entry = new LedgerEntry();
        entry.setAccountId(account.getId());
        entry.setDirection(LedgerDirection.CREDIT);
        entry.setAmountMinor(account.getAvailableBalanceMinor());
        entry.setRunningBalanceMinor(account.getAvailableBalanceMinor());
        entry.setCurrency(account.getCurrency());
        entry.setCounterparty("Opening Balance");
        entry.setDescription("Initial account funding");
        entry.setDebitAccount("1010 Cash Clearing");
        entry.setCreditAccount("3010 Opening Equity");
        ledgerEntryRepository.save(entry);
    }

    public List<LedgerEntry> getEntriesForAccount(String accountId) {
        return ledgerEntryRepository.findByAccountIdOrderByCreatedAtDesc(accountId);
    }

    public List<LedgerEntry> getAllEntries() {
        return ledgerEntryRepository.findAllByOrderByCreatedAtDesc();
    }
}
