package com.ruflow.account_service.controller;

import com.ruflow.account_service.dto.AccountViewDto;
import com.ruflow.account_service.dto.CreateAccountRequest;
import com.ruflow.account_service.service.AccountService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/accounts")
public class AccountController {

    private final AccountService accountService;

    public AccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    @GetMapping
    public List<AccountViewDto> getAccounts(
            @RequestHeader(value = "X-Operator-Email", required = false) String operatorEmail
    ) {
        return accountService.getAccountsForOperator(operatorEmail);
    }

    @GetMapping("/{id}")
    public AccountViewDto getAccountById(
            @PathVariable String id,
            @RequestHeader(value = "X-Operator-Email", required = false) String operatorEmail
    ) {
        return accountService.getAccountById(id, operatorEmail);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AccountViewDto createAccount(@Valid @RequestBody CreateAccountRequest request) {
        return accountService.createAccount(request);
    }
}