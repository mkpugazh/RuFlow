package com.ruflow.card_service.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "cards")
public class Card {

    @Id
    @Column(name = "id", nullable = false, length = 32)
    private String id;

    @Column(name = "account_number", nullable = false, columnDefinition = "char(16)")
    private String accountNumber;

    @Column(name = "label", nullable = false, length = 100)
    private String label;

    @Column(name = "holder_name", nullable = false, length = 120)
    private String holderName;

    @Column(name = "last4", nullable = false, columnDefinition = "char(4)")
    private String last4;

    @Column(name = "expiry", nullable = false, length = 5)
    private String expiry;

    @Column(name = "cvv", nullable = false, length = 4)
    private String cvv;

    @Column(name = "network", nullable = false, length = 20)
    private String network = "VISA";

    @Enumerated(EnumType.STRING)
    @Column(name = "card_type", nullable = false, length = 16)
    private CardType type = CardType.VIRTUAL;

    @Column(name = "frozen", nullable = false)
    private boolean frozen = false;

    @Column(name = "online_enabled", nullable = false)
    private boolean onlineEnabled = true;

    @Column(name = "international_enabled", nullable = false)
    private boolean internationalEnabled = false;

    @Column(name = "contactless_enabled", nullable = false)
    private boolean contactlessEnabled = true;

    // Stored in minor units (paise): e.g., 150000L = ₹1,500.00
    @Column(name = "per_tx_limit_minor", nullable = false)
    private Long perTxLimitMinor = 150000L;

    // Stored in minor units (paise): e.g., 500000L = ₹5,000.00
    @Column(name = "monthly_limit_minor", nullable = false)
    private Long monthlyLimitMinor = 500000L;

    // Stored in minor units (paise)
    @Column(name = "monthly_spent_minor", nullable = false)
    private Long monthlySpentMinor = 0L;

    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "INR";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.currency == null || this.currency.isBlank()) {
            this.currency = "INR";
        }
        if (this.network == null || this.network.isBlank()) {
            this.network = "VISA";
        }
        if (this.type == null) {
            this.type = CardType.VIRTUAL;
        }
        if (this.perTxLimitMinor == null) {
            this.perTxLimitMinor = 150000L;
        }
        if (this.monthlyLimitMinor == null) {
            this.monthlyLimitMinor = 500000L;
        }
        if (this.monthlySpentMinor == null) {
            this.monthlySpentMinor = 0L;
        }
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getAccountNumber() {
        return accountNumber != null ? accountNumber.trim() : null;
    }

    public void setAccountNumber(String accountNumber) {
        this.accountNumber = accountNumber;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public String getHolderName() {
        return holderName;
    }

    public void setHolderName(String holderName) {
        this.holderName = holderName;
    }

    public String getLast4() {
        return last4 != null ? last4.trim() : null;
    }

    public void setLast4(String last4) {
        this.last4 = last4;
    }

    public String getExpiry() {
        return expiry;
    }

    public void setExpiry(String expiry) {
        this.expiry = expiry;
    }

    public String getCvv() {
        return cvv;
    }

    public void setCvv(String cvv) {
        this.cvv = cvv;
    }

    public String getNetwork() {
        return network;
    }

    public void setNetwork(String network) {
        this.network = network;
    }

    public CardType getType() {
        return type;
    }

    public void setType(CardType type) {
        this.type = type;
    }

    public boolean isFrozen() {
        return frozen;
    }

    public void setFrozen(boolean frozen) {
        this.frozen = frozen;
    }

    public boolean isOnlineEnabled() {
        return onlineEnabled;
    }

    public void setOnlineEnabled(boolean onlineEnabled) {
        this.onlineEnabled = onlineEnabled;
    }

    public boolean isInternationalEnabled() {
        return internationalEnabled;
    }

    public void setInternationalEnabled(boolean internationalEnabled) {
        this.internationalEnabled = internationalEnabled;
    }

    public boolean isContactlessEnabled() {
        return contactlessEnabled;
    }

    public void setContactlessEnabled(boolean contactlessEnabled) {
        this.contactlessEnabled = contactlessEnabled;
    }

    public Long getPerTxLimitMinor() {
        return perTxLimitMinor;
    }

    public void setPerTxLimitMinor(Long perTxLimitMinor) {
        this.perTxLimitMinor = perTxLimitMinor;
    }

    public Long getMonthlyLimitMinor() {
        return monthlyLimitMinor;
    }

    public void setMonthlyLimitMinor(Long monthlyLimitMinor) {
        this.monthlyLimitMinor = monthlyLimitMinor;
    }

    public Long getMonthlySpentMinor() {
        return monthlySpentMinor;
    }

    public void setMonthlySpentMinor(Long monthlySpentMinor) {
        this.monthlySpentMinor = monthlySpentMinor;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
