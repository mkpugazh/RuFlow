package com.ruflow.transfer_service.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "transfer_transactions")
public class TransferTransaction {

    @Id
    @Column(name = "id", nullable = false, length = 32)
    private String id;

    @Column(name = "account_number", nullable = false, columnDefinition = "char(16)")
    private String accountNumber;

    @Column(name = "card_id", length = 32)
    private String cardId;

    @Column(name = "tx_channel", nullable = false, length = 24)
    private String txChannel = "USER_TRANSFER";

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    @Column(name = "counterparty", nullable = false, length = 140)
    private String counterparty;

    @Column(name = "counterparty_account", nullable = false, columnDefinition = "char(16)")
    private String counterpartyAccount;

    @Column(name = "counterparty_ifsc", nullable = false, length = 13)
    private String counterpartyIfsc;

    @Column(name = "description", nullable = false, length = 240)
    private String description;

    @Column(name = "direction", nullable = false, length = 10)
    private String direction;

    @Column(name = "debit_account", nullable = false, length = 80)
    private String debitAccount;

    @Column(name = "credit_account", nullable = false, length = 80)
    private String creditAccount;

    @Column(name = "amount_minor", nullable = false)
    private Long amountMinor;

    @Column(name = "running_balance_minor", nullable = false)
    private Long runningBalanceMinor;

    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "INR";

    @Column(name = "status", nullable = false, length = 24)
    private String status = "COMPLETED";

    @PrePersist
    protected void onCreate() {
        if (this.occurredAt == null) {
            this.occurredAt = Instant.now();
        }
        if (this.currency == null || this.currency.isBlank()) {
            this.currency = "INR";
        }
        if (this.status == null || this.status.isBlank()) {
            this.status = "COMPLETED";
        }
        if (this.txChannel == null || this.txChannel.isBlank()) {
            this.txChannel = "USER_TRANSFER";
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

    public String getCardId() {
        return cardId;
    }

    public void setCardId(String cardId) {
        this.cardId = cardId;
    }

    public String getTxChannel() {
        return txChannel;
    }

    public void setTxChannel(String txChannel) {
        this.txChannel = txChannel;
    }

    public Instant getOccurredAt() {
        return occurredAt;
    }

    public void setOccurredAt(Instant occurredAt) {
        this.occurredAt = occurredAt;
    }

    public String getCounterparty() {
        return counterparty;
    }

    public void setCounterparty(String counterparty) {
        this.counterparty = counterparty;
    }

    public String getCounterpartyAccount() {
        return counterpartyAccount != null ? counterpartyAccount.trim() : null;
    }

    public void setCounterpartyAccount(String counterpartyAccount) {
        this.counterpartyAccount = counterpartyAccount;
    }

    public String getCounterpartyIfsc() {
        return counterpartyIfsc;
    }

    public void setCounterpartyIfsc(String counterpartyIfsc) {
        this.counterpartyIfsc = counterpartyIfsc;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getDirection() {
        return direction;
    }

    public void setDirection(String direction) {
        this.direction = direction;
    }

    public String getDebitAccount() {
        return debitAccount;
    }

    public void setDebitAccount(String debitAccount) {
        this.debitAccount = debitAccount;
    }

    public String getCreditAccount() {
        return creditAccount;
    }

    public void setCreditAccount(String creditAccount) {
        this.creditAccount = creditAccount;
    }

    public Long getAmountMinor() {
        return amountMinor;
    }

    public void setAmountMinor(Long amountMinor) {
        this.amountMinor = amountMinor;
    }

    public Long getRunningBalanceMinor() {
        return runningBalanceMinor;
    }

    public void setRunningBalanceMinor(Long runningBalanceMinor) {
        this.runningBalanceMinor = runningBalanceMinor;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}
