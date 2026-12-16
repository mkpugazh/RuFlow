package com.ruflow.card_service.controller;

import com.ruflow.card_service.dto.FreezeCardRequest;
import com.ruflow.card_service.dto.IssueCardRequest;
import com.ruflow.card_service.dto.UpdateCardChannelsRequest;
import com.ruflow.card_service.dto.UpdateCardLimitsRequest;
import com.ruflow.card_service.model.Card;
import com.ruflow.card_service.service.CardService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/cards")
public class CardController {

    private final CardService cardService;

    public CardController(CardService cardService) {
        this.cardService = cardService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Card issueCard(@Valid @RequestBody IssueCardRequest request) {
        return cardService.issueCard(request);
    }

    @GetMapping
    public List<Card> getAllCards(
            @RequestParam(required = false) String accountNumber,
            @RequestParam(required = false) String accountId
    ) {
        return cardService.getAllCards(accountNumber, accountId);
    }

    @GetMapping("/{id}")
    public Card getCardById(@PathVariable String id) {
        return cardService.getCardById(id);
    }

    @PatchMapping("/{id}/freeze")
    public Card updateFreeze(
            @PathVariable String id,
            @Valid @RequestBody FreezeCardRequest request
    ) {
        return cardService.updateFreeze(id, request);
    }

    @PatchMapping("/{id}/channels")
    public Card updateChannels(
            @PathVariable String id,
            @RequestBody UpdateCardChannelsRequest request
    ) {
        return cardService.updateChannels(id, request);
    }

    @PatchMapping("/{id}/limits")
    public Card updateLimits(
            @PathVariable String id,
            @Valid @RequestBody UpdateCardLimitsRequest request
    ) {
        return cardService.updateLimits(id, request);
    }
}
