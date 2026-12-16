package com.ruflow.account_service.controller;

import com.ruflow.account_service.dto.PostLedgerEntryRequest;
import com.ruflow.account_service.model.LedgerEntry;
import com.ruflow.account_service.service.LedgerService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class LedgerController {

    private final LedgerService ledgerService;

    public LedgerController(LedgerService ledgerService) {
        this.ledgerService = ledgerService;
    }

    @PostMapping("/accounts/{accountId}/ledger")
    @ResponseStatus(HttpStatus.CREATED)
    public LedgerEntry postEntry(
            @PathVariable String accountId,
            @Valid @RequestBody PostLedgerEntryRequest request
    ) {
        return ledgerService.postEntry(accountId, request);
    }

    @GetMapping("/accounts/{accountId}/ledger")
    public List<LedgerEntry> getEntriesForAccount(@PathVariable String accountId) {
        return ledgerService.getEntriesForAccount(accountId);
    }

    @GetMapping("/ledger")
    public List<LedgerEntry> getAllEntries() {
        return ledgerService.getAllEntries();
    }
}