package com.ruflow.transfer_service.dto;

import com.ruflow.transfer_service.model.PaymentRequestStatus;
import jakarta.validation.constraints.NotNull;

public record UpdatePaymentRequestStatusDto(
        @NotNull(message = "Status is required")
        PaymentRequestStatus status
) {
}
