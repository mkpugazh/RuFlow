package com.ruflow.transfer_service.repository;

import com.ruflow.transfer_service.model.TransferRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TransferRepository extends JpaRepository<TransferRecord, String> {
    Optional<TransferRecord> findByIdempotencyKey(String idempotencyKey);
    List<TransferRecord> findAllByOrderByCreatedAtDesc();
}