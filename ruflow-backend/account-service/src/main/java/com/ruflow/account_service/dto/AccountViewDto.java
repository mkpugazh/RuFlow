package com.ruflow.account_service.dto;

import com.ruflow.account_service.model.Account;
import com.ruflow.account_service.model.AccountUser;

import java.time.Instant;

public record AccountViewDto(
        String id,
        String name,
        String ownerName,
        String email,
        String role,
        String accountNumber,
        String ifscCode,
        String accountType,
        String currency,
        String status,
        Long availableMinor,
        Long availableBalanceMinor,
        Long pendingHoldsMinor,
        Long monthlyInflowMinor,
        Long monthlyOutflowMinor,
        Instant createdAt
) {
    public static AccountViewDto fromUser(AccountUser user) {
        String displayName = user.getFullName()
                + (user.getAccountType() != null && !user.getAccountType().isBlank()
                ? " (" + user.getAccountType() + ")"
                : "");
        return new AccountViewDto(
                user.getAccountId(),
                displayName,
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getAccountNumber() != null ? user.getAccountNumber().trim() : null,
                user.getIfscCode(),
                user.getAccountType(),
                user.getCurrency(),
                user.getStatus(),
                user.getAvailableMinor(),
                user.getAvailableMinor(),
                user.getPendingHoldsMinor(),
                user.getMonthlyInflowMinor(),
                user.getMonthlyOutflowMinor(),
                user.getCreatedAt()
        );
    }

    public static AccountViewDto fromAccount(Account account) {
        return new AccountViewDto(
                account.getId(),
                account.getOwnerName(),
                account.getOwnerName(),
                null,
                null,
                null,
                null,
                null,
                account.getCurrency(),
                account.getStatus(),
                account.getAvailableBalanceMinor(),
                account.getAvailableBalanceMinor(),
                0L,
                0L,
                0L,
                account.getCreatedAt()
        );
    }
}
