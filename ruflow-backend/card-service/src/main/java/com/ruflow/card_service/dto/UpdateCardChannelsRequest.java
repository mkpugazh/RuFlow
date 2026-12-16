package com.ruflow.card_service.dto;

public record UpdateCardChannelsRequest(
        Boolean onlineEnabled,
        Boolean internationalEnabled,
        Boolean contactlessEnabled
) {
}
