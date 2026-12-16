package com.ruflow.card_service.dto;

import jakarta.validation.constraints.NotNull;

public record FreezeCardRequest(
        @NotNull(message = "frozen flag is required")
        Boolean frozen
) {
}