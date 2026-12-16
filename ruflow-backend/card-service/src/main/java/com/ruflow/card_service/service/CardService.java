package com.ruflow.card_service.service;

import com.ruflow.card_service.dto.FreezeCardRequest;
import com.ruflow.card_service.dto.IssueCardRequest;
import com.ruflow.card_service.dto.UpdateCardChannelsRequest;
import com.ruflow.card_service.dto.UpdateCardLimitsRequest;
import com.ruflow.card_service.model.Card;
import com.ruflow.card_service.model.CardType;
import com.ruflow.card_service.repository.CardRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class CardService {

    private final CardRepository cardRepository;
    private final RestClient restClient;
    private final String accountServiceUrl;

    public CardService(
            CardRepository cardRepository,
            @Value("${ruflow.services.account-url:http://localhost:8081}") String accountServiceUrl
    ) {
        this.cardRepository = cardRepository;
        this.restClient = RestClient.create();
        this.accountServiceUrl = accountServiceUrl;
    }

    @Transactional
    public Card issueCard(IssueCardRequest request) {
        String resolvedAccountNumber = resolveAccountNumber(request.accountNumber(), request.accountId());
        if (resolvedAccountNumber == null || !resolvedAccountNumber.matches("^\\d{16}$")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A valid 16-digit accountNumber or resolvable accountId is required"
            );
        }

        long perTxLimit = request.perTxLimitMinor() == null ? 150000L : request.perTxLimitMinor();
        long monthlyLimit = request.monthlyLimitMinor() == null ? 500000L : request.monthlyLimitMinor();

        if (perTxLimit > monthlyLimit) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Per-transaction limit cannot exceed monthly limit"
            );
        }

        String last4 = String.format("%04d", ThreadLocalRandom.current().nextInt(1000, 10000));
        String cvv = String.format("%03d", ThreadLocalRandom.current().nextInt(100, 1000));
        String cardId = "crd_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);

        Card card = new Card();
        card.setId(cardId);
        card.setAccountNumber(resolvedAccountNumber);
        card.setLabel(
                (request.label() == null || request.label().isBlank())
                        ? "RuFlow Virtual Card"
                        : request.label().trim()
        );
        card.setHolderName(request.holderName().trim().toUpperCase());
        card.setLast4(last4);
        card.setExpiry("12/29");
        card.setCvv(cvv);
        card.setNetwork(
                (request.network() == null || request.network().isBlank())
                        ? "VISA"
                        : request.network().trim().toUpperCase()
        );
        card.setType(request.type() == null ? CardType.VIRTUAL : request.type());
        card.setCurrency(
                (request.currency() == null || request.currency().isBlank())
                        ? "INR"
                        : request.currency().trim().toUpperCase()
        );
        card.setFrozen(false);
        card.setOnlineEnabled(true);
        card.setInternationalEnabled(false);
        card.setContactlessEnabled(card.getType() == CardType.PHYSICAL);
        card.setPerTxLimitMinor(perTxLimit);
        card.setMonthlyLimitMinor(monthlyLimit);
        card.setMonthlySpentMinor(0L);

        return cardRepository.save(card);
    }

    public List<Card> getAllCards(String accountNumber, String accountId) {
        String resolved = resolveAccountNumber(accountNumber, accountId);
        if (resolved != null && !resolved.isBlank()) {
            return cardRepository.findByAccountNumberOrderByCreatedAtDesc(resolved);
        }
        return cardRepository.findAllByOrderByCreatedAtDesc();
    }

    @SuppressWarnings("unchecked")
    private String resolveAccountNumber(String accountNumber, String accountId) {
        if (accountNumber != null && !accountNumber.isBlank()) {
            String digits = accountNumber.replaceAll("\\D", "");
            if (digits.length() == 16) {
                return digits;
            }
        }
        if (accountId == null || accountId.isBlank()) {
            return null;
        }
        String trimmedId = accountId.trim();
        if (trimmedId.matches("^\\d{16}$")) {
            return trimmedId;
        }

        try {
            Map<String, Object> acc = restClient.get()
                    .uri(accountServiceUrl + "/api/v1/accounts/" + trimmedId)
                    .retrieve()
                    .body(Map.class);
            if (acc != null && acc.get("accountNumber") != null) {
                String num = String.valueOf(acc.get("accountNumber")).replaceAll("\\D", "");
                if (num.length() == 16) {
                    return num;
                }
            }
        } catch (Exception ignored) {
            // Fall back to null if account-service cannot resolve an accountNumber
        }
        return null;
    }

    public Card getCardById(String id) {
        return cardRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Card not found: " + id
                ));
    }

    @Transactional
    public Card updateFreeze(String id, FreezeCardRequest request) {
        Card card = getCardById(id);
        card.setFrozen(request.frozen());
        return cardRepository.save(card);
    }

    @Transactional
    public Card updateChannels(String id, UpdateCardChannelsRequest request) {
        Card card = getCardById(id);
        if (request.onlineEnabled() != null) {
            card.setOnlineEnabled(request.onlineEnabled());
        }
        if (request.internationalEnabled() != null) {
            card.setInternationalEnabled(request.internationalEnabled());
        }
        if (request.contactlessEnabled() != null) {
            card.setContactlessEnabled(request.contactlessEnabled());
        }
        return cardRepository.save(card);
    }

    @Transactional
    public Card updateLimits(String id, UpdateCardLimitsRequest request) {
        Card card = getCardById(id);

        long nextPerTx = request.perTxLimitMinor() != null
                ? request.perTxLimitMinor()
                : card.getPerTxLimitMinor();
        long nextMonthly = request.monthlyLimitMinor() != null
                ? request.monthlyLimitMinor()
                : card.getMonthlyLimitMinor();

        if (nextPerTx > nextMonthly) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Per-transaction limit cannot exceed monthly limit"
            );
        }

        card.setPerTxLimitMinor(nextPerTx);
        card.setMonthlyLimitMinor(nextMonthly);
        return cardRepository.save(card);
    }
}
