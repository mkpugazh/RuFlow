package com.ruflow.transfer_service.repository;

import com.ruflow.transfer_service.model.PaymentRequestRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PaymentRequestRepository extends JpaRepository<PaymentRequestRecord, String> {
    Optional<PaymentRequestRecord> findByIdempotencyKey(String idempotencyKey);
    List<PaymentRequestRecord> findAllByOrderByCreatedAtDesc();
}
