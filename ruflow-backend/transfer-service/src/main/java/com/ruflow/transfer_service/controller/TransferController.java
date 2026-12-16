package com.ruflow.transfer_service.controller;

import com.ruflow.transfer_service.dto.CreatePaymentRequestDto;
import com.ruflow.transfer_service.dto.CreateTransferRequest;
import com.ruflow.transfer_service.dto.RecipientSummaryDto;
import com.ruflow.transfer_service.dto.UpdatePaymentRequestStatusDto;
import com.ruflow.transfer_service.model.PaymentRequestRecord;
import com.ruflow.transfer_service.model.TransferRecord;
import com.ruflow.transfer_service.model.TransferTransaction;
import com.ruflow.transfer_service.service.TransferService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/transfers")
public class TransferController {

    private final TransferService transferService;

    public TransferController(TransferService transferService) {
        this.transferService = transferService;
    }

    @PostMapping
    public ResponseEntity<TransferRecord> createTransfer(
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody CreateTransferRequest request
    ) {
        String effectiveKey = (idempotencyKey == null || idempotencyKey.isBlank())
                ? UUID.randomUUID().toString()
                : idempotencyKey.trim();
        TransferService.TransferCreationResult result =
                transferService.createTransfer(effectiveKey, request);
        HttpStatus status = result.replay() ? HttpStatus.OK : HttpStatus.CREATED;
        return ResponseEntity.status(status).body(result.record());
    }

    @GetMapping
    public List<TransferRecord> getAllTransfers() {
        return transferService.getAllTransfers();
    }

    @GetMapping("/transactions")
    public List<TransferTransaction> getTransactions(
            @RequestParam(required = false) String accountNumber,
            @RequestParam(required = false) String accountId
    ) {
        return transferService.getTransactions(accountNumber, accountId);
    }

    @GetMapping("/recipients")
    public List<RecipientSummaryDto> getRecipients() {
        return transferService.getRecipients();
    }

    @GetMapping("/requests")
    public List<PaymentRequestRecord> getPaymentRequests() {
        return transferService.getPaymentRequests();
    }

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    public PaymentRequestRecord createPaymentRequest(
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody CreatePaymentRequestDto request
    ) {
        String effectiveKey = (idempotencyKey == null || idempotencyKey.isBlank())
                ? UUID.randomUUID().toString()
                : idempotencyKey.trim();
        return transferService.createPaymentRequest(effectiveKey, request);
    }

    @PatchMapping("/requests/{id}")
    public PaymentRequestRecord updatePaymentRequestStatus(
            @PathVariable String id,
            @Valid @RequestBody UpdatePaymentRequestStatusDto request
    ) {
        return transferService.updatePaymentRequestStatus(id, request);
    }

    @GetMapping("/{id}")
    public TransferRecord getTransferById(@PathVariable String id) {
        return transferService.getTransferById(id);
    }
}