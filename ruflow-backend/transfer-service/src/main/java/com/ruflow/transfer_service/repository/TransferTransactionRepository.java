package com.ruflow.transfer_service.repository;

import com.ruflow.transfer_service.model.TransferTransaction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TransferTransactionRepository extends JpaRepository<TransferTransaction, String> {
    List<TransferTransaction> findAllByOrderByOccurredAtDesc();
    List<TransferTransaction> findByAccountNumberOrderByOccurredAtDesc(String accountNumber);
}
