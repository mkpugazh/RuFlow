package com.ruflow.card_service.dto;

import jakarta.validation.constraints.Min;

public record UpdateCardLimitsRequest(
        @Min(value = 1, message = "Per-transaction limit in paise must be at least 1")
        Long perTxLimitMinor,

        @Min(value = 1, message = "Monthly limit in paise must be at least 1")
        Long monthlyLimitMinor
) {
}