package com.ruflow.account_service.service;

import com.ruflow.account_service.dto.AccountViewDto;
import com.ruflow.account_service.dto.CreateAccountRequest;
import com.ruflow.account_service.model.Account;
import com.ruflow.account_service.model.AccountUser;
import com.ruflow.account_service.repository.AccountRepository;
import com.ruflow.account_service.repository.AccountUserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

@Service
public class AccountService {

    private final AccountRepository accountRepository;
    private final AccountUserRepository accountUserRepository;
    private final LedgerService ledgerService;

    public AccountService(
            AccountRepository accountRepository,
            AccountUserRepository accountUserRepository,
            LedgerService ledgerService
    ) {
        this.accountRepository = accountRepository;
        this.accountUserRepository = accountUserRepository;
        this.ledgerService = ledgerService;
    }

    public AccountViewDto verifyOperator(String email, String name) {
        String normalizedEmail = email == null ? "" : email.trim().toLowerCase();
        if (normalizedEmail.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email is required");
        }

        AccountUser user = accountUserRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "No registered user found for email: " + normalizedEmail
                ));

        if (!"ACTIVE".equalsIgnoreCase(user.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Account is not active for: " + normalizedEmail
            );
        }

        if (name != null && !name.isBlank() && user.getFullName() != null) {
            String providedName = name.trim().replaceAll("\\s+", " ");
            String dbName = user.getFullName().trim().replaceAll("\\s+", " ");
            if (!providedName.equalsIgnoreCase(dbName)) {
                throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Operator name does not match registered user for " + normalizedEmail
                );
            }
        }

        return AccountViewDto.fromUser(user);
    }

    @Transactional
    public AccountViewDto createAccount(CreateAccountRequest request) {
        Account account = new Account();
        account.setOwnerName(request.ownerName().trim());
        account.setCurrency(
                (request.currency() == null || request.currency().isBlank())
                        ? "INR"
                        : request.currency().trim().toUpperCase()
        );
        account.setAvailableBalanceMinor(
                request.initialBalanceMinor() == null ? 0L : request.initialBalanceMinor()
        );
        Account saved = accountRepository.save(account);
        ledgerService.recordOpeningCredit(saved);
        return AccountViewDto.fromAccount(saved);
    }

    public List<AccountViewDto> getAccountsForOperator(String operatorEmail) {
        String normalizedEmail = operatorEmail == null ? "" : operatorEmail.trim().toLowerCase();

        if (!normalizedEmail.isBlank()) {
            Optional<AccountUser> byEmail = accountUserRepository.findByEmailIgnoreCase(normalizedEmail);
            if (byEmail.isPresent()) {
                return List.of(AccountViewDto.fromUser(byEmail.get()));
            }
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "No account found for operator: " + normalizedEmail
            );
        }

        List<AccountUser> users = accountUserRepository.findAllByOrderByIdAsc();
        if (!users.isEmpty()) {
            return List.of(AccountViewDto.fromUser(users.get(0)));
        }

        return accountRepository.findAll().stream()
                .limit(1)
                .map(AccountViewDto::fromAccount)
                .toList();
    }

    public AccountViewDto getAccountById(String id, String operatorEmail) {
        String key = id.trim();
        Optional<AccountUser> targetUser = accountUserRepository.findByAccountId(key)
                .or(() -> accountUserRepository.findByAccountNumber(key));

        if (targetUser.isPresent()) {
            AccountUser user = targetUser.get();
            String normalizedEmail = operatorEmail == null ? "" : operatorEmail.trim().toLowerCase();
            if (!normalizedEmail.isBlank()
                    && user.getEmail() != null
                    && !user.getEmail().trim().equalsIgnoreCase(normalizedEmail)) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Access denied for account: " + id
                );
            }
            return AccountViewDto.fromUser(user);
        }

        return accountRepository.findById(key)
                .map(AccountViewDto::fromAccount)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Account not found: " + id
                ));
    }
}