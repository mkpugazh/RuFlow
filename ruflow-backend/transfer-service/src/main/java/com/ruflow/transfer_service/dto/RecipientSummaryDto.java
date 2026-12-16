package com.ruflow.transfer_service.dto;

import java.time.Instant;
import java.util.List;

public record RecipientSummaryDto(
        String id,
        String name,
        String accountNumber,
        String ifscCode,
        String currency,
        Long availableMinor,
        List<PreviousTransactionDto> previousTransactions
) {
    public record PreviousTransactionDto(
            String id,
            String counterparty,
            String description,
            Long amountMinor,
            String currency,
            Instant occurredAt
    ) {
    }
}
