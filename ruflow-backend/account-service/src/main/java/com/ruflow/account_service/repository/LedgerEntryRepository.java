package com.ruflow.account_service.repository;

import com.ruflow.account_service.model.LedgerEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LedgerEntryRepository extends JpaRepository<LedgerEntry, String> {
    List<LedgerEntry> findByAccountIdOrderByCreatedAtDesc(String accountId);
    List<LedgerEntry> findAllByOrderByCreatedAtDesc();
}