package com.parcelflow.order.event;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Événement asynchrone publié sur Kafka lors du cycle de vie d'une commande.
 *
 * <p>Topic : {@code parcelflow.orders.events}
 *
 * @author Yessine
 */
public record OrderEvent(
        String eventId,
        String eventType,
        String orderId,
        String trackingReference,
        String senderCity,
        String recipientCity,
        BigDecimal weightKg,
        BigDecimal shippingPrice,
        Instant timestamp
) {
}
