package com.ruflow.transfer_service.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateTransferRequest(
        @NotBlank(message = "Source account ID is required")
        String sourceAccountId,

        String sourceAccountNumber,
        String destinationAccountId,

        @NotBlank(message = "Counterparty name is required")
        String counterpartyName,

        @NotBlank(message = "Counterparty account reference is required")
        String counterpartyAccount,

        String counterpartyIfsc,

        @NotNull(message = "Amount in paise is required")
        @Min(value = 1, message = "Amount in paise must be at least 1")
        Long amountMinor,

        String currency,
        String memo
) {
}
