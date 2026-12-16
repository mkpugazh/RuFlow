package com.ruflow.account_service.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

public record CreateAccountRequest(
        @NotBlank(message = "Owner name is required")
        String ownerName,

        String currency,

        @Min(value = 0, message = "Initial balance in paise cannot be negative")
        Long initialBalanceMinor
) {
}