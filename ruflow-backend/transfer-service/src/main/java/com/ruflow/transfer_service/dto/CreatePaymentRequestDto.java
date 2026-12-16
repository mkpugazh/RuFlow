package com.ruflow.transfer_service.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreatePaymentRequestDto(
        String idempotencyKey,

        @NotBlank(message = "Source account ID is required")
        String sourceAccountId,

        @NotBlank(message = "Counterparty name is required")
        String fromName,

        @NotBlank(message = "Counterparty account reference is required")
        String fromAccount,

        String fromIfsc,

        @NotNull(message = "Amount in paise is required")
        @Min(value = 1, message = "Amount in paise must be at least 1")
        Long amountMinor,

        String currency,
        String memo
) {
}
