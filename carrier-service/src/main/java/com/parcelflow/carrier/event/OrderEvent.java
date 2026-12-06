package com.parcelflow.carrier.event;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Représentation de l'événement Kafka reçu depuis l'Order Service.
 *
 * @author Malek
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
