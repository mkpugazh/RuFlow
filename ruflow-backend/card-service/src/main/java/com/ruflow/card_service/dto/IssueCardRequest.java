package com.ruflow.card_service.dto;

import com.ruflow.card_service.model.CardType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

public record IssueCardRequest(
        String accountId,
        String accountNumber,
        String label,

        @NotBlank(message = "Cardholder name is required")
        String holderName,

        String network,
        CardType type,
        String currency,

        @Min(value = 1, message = "Per-transaction limit in paise must be at least 1")
        Long perTxLimitMinor,

        @Min(value = 1, message = "Monthly limit in paise must be at least 1")
        Long monthlyLimitMinor
) {
}
