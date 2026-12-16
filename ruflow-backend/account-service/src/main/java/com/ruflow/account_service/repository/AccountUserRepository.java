package com.ruflow.account_service.repository;

import com.ruflow.account_service.model.AccountUser;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AccountUserRepository extends JpaRepository<AccountUser, Long> {

    Optional<AccountUser> findByEmailIgnoreCase(String email);

    Optional<AccountUser> findByAccountId(String accountId);

    Optional<AccountUser> findByAccountNumber(String accountNumber);

    List<AccountUser> findAllByOrderByIdAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM AccountUser u WHERE u.accountId = :accountId")
    Optional<AccountUser> findByAccountIdForUpdate(@Param("accountId") String accountId);
}