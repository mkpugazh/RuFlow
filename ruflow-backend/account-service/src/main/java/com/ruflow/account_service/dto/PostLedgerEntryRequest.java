package com.ruflow.account_service.dto;

import com.ruflow.account_service.model.LedgerDirection;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record PostLedgerEntryRequest(
        @NotNull(message = "Direction (DEBIT or CREDIT) is required")
        LedgerDirection direction,

        @NotNull(message = "Amount in paise is required")
        @Min(value = 1, message = "Amount in paise must be at least 1")
        Long amountMinor,

        @NotBlank(message = "Counterparty is required")
        String counterparty,

        String description,
        String debitAccount,
        String creditAccount
) {
}