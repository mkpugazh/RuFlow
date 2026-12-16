package com.ruflow.account_service.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "account_users")
public class AccountUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "account_id", nullable = false, unique = true, length = 64)
    private String accountId;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(name = "email", nullable = false, unique = true, length = 160)
    private String email;

    @Column(name = "role", nullable = false, length = 32)
    private String role = "MEMBER";

    @Column(name = "account_number", nullable = false, unique = true, columnDefinition = "char(16)")
    private String accountNumber;

    @Column(name = "ifsc_code", nullable = false, length = 13)
    private String ifscCode;

    @Column(name = "account_type", nullable = false, length = 32)
    private String accountType = "OPERATING";

    @Column(name = "status", nullable = false, length = 20)
    private String status = "ACTIVE";

    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "INR";

    @Column(name = "available_minor", nullable = false)
    private Long availableMinor = 10000000L;

    @Column(name = "pending_holds_minor", nullable = false)
    private Long pendingHoldsMinor = 0L;

    @Column(name = "monthly_inflow_minor", nullable = false)
    private Long monthlyInflowMinor = 0L;

    @Column(name = "monthly_outflow_minor", nullable = false)
    private Long monthlyOutflowMinor = 0L;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getAccountId() {
        return accountId;
    }

    public void setAccountId(String accountId) {
        this.accountId = accountId;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public String getAccountNumber() {
        return accountNumber;
    }

    public void setAccountNumber(String accountNumber) {
        this.accountNumber = accountNumber;
    }

    public String getIfscCode() {
        return ifscCode;
    }

    public void setIfscCode(String ifscCode) {
        this.ifscCode = ifscCode;
    }

    public String getAccountType() {
        return accountType;
    }

    public void setAccountType(String accountType) {
        this.accountType = accountType;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public Long getAvailableMinor() {
        return availableMinor;
    }

    public void setAvailableMinor(Long availableMinor) {
        this.availableMinor = availableMinor;
    }

    public Long getPendingHoldsMinor() {
        return pendingHoldsMinor;
    }

    public void setPendingHoldsMinor(Long pendingHoldsMinor) {
        this.pendingHoldsMinor = pendingHoldsMinor;
    }

    public Long getMonthlyInflowMinor() {
        return monthlyInflowMinor;
    }

    public void setMonthlyInflowMinor(Long monthlyInflowMinor) {
        this.monthlyInflowMinor = monthlyInflowMinor;
    }

    public Long getMonthlyOutflowMinor() {
        return monthlyOutflowMinor;
    }

    public void setMonthlyOutflowMinor(Long monthlyOutflowMinor) {
        this.monthlyOutflowMinor = monthlyOutflowMinor;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
