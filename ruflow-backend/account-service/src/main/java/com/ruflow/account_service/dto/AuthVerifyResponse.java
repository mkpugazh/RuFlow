package com.ruflow.account_service.dto;

public record AuthVerifyResponse(
        boolean valid,
        String id,
        String name,
        String email,
        String role,
        String message
) {
}