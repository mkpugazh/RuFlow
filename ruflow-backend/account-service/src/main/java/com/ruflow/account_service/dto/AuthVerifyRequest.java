package com.ruflow.account_service.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record AuthVerifyRequest(
        @NotBlank(message = "Enter valid credentials within the login page")
        @Pattern(
                regexp = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$",
                message = "Enter valid credentials within the login page"
        )
        String email,
        String name
) {
}