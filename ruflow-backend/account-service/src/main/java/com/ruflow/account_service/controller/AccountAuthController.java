package com.ruflow.account_service.controller;

import com.ruflow.account_service.dto.AuthVerifyRequest;
import com.ruflow.account_service.dto.AuthVerifyResponse;
import com.ruflow.account_service.model.AccountUser;
import com.ruflow.account_service.repository.AccountUserRepository;
import jakarta.validation.Valid;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/accounts/auth")
public class AccountAuthController {

    private static final String INVALID_CREDENTIALS_MSG =
            "Enter valid credentials within the login page";

    private final AccountUserRepository accountUserRepository;

    public AccountAuthController(AccountUserRepository accountUserRepository) {
        this.accountUserRepository = accountUserRepository;
    }

    @PostMapping("/verify")
    public ResponseEntity<AuthVerifyResponse> verifyCredentials(
            @Valid @RequestBody AuthVerifyRequest request
    ) {
        String normalizedEmail = request.email().trim().toLowerCase();
        String requestedName = request.name() == null
                ? ""
                : request.name().trim().replaceAll("\\s+", " ");

        Optional<AccountUser> userOpt = accountUserRepository.findByEmailIgnoreCase(normalizedEmail);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    new AuthVerifyResponse(
                            false,
                            null,
                            null,
                            normalizedEmail,
                            null,
                            INVALID_CREDENTIALS_MSG
                    )
            );
        }

        AccountUser user = userOpt.get();

        if (user.getStatus() != null && !"ACTIVE".equalsIgnoreCase(user.getStatus().trim())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    new AuthVerifyResponse(
                            false,
                            null,
                            null,
                            normalizedEmail,
                            null,
                            INVALID_CREDENTIALS_MSG
                    )
            );
        }

        if (!requestedName.isEmpty()
                && user.getFullName() != null
                && !user.getFullName().isBlank()) {
            String dbName = user.getFullName().trim().replaceAll("\\s+", " ");
            if (!dbName.equalsIgnoreCase(requestedName)) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                        new AuthVerifyResponse(
                                false,
                                null,
                                null,
                                normalizedEmail,
                                null,
                                INVALID_CREDENTIALS_MSG
                        )
                );
            }
        }

        String resolvedId = (user.getAccountId() != null && !user.getAccountId().isBlank())
                ? user.getAccountId().trim()
                : String.valueOf(user.getId());

        String resolvedName = (user.getFullName() != null && !user.getFullName().isBlank())
                ? user.getFullName().trim().replaceAll("\\s+", " ")
                : requestedName;

        String resolvedRole = (user.getRole() != null && !user.getRole().isBlank())
                ? user.getRole().trim()
                : "OWNER";

        return ResponseEntity.ok(
                new AuthVerifyResponse(
                        true,
                        resolvedId,
                        resolvedName,
                        user.getEmail().trim().toLowerCase(),
                        resolvedRole,
                        "Authenticated"
                )
        );
    }
}