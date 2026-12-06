package com.parcelflow.carrier.event;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * Tests unitaires du consommateur Kafka du Carrier Service.
 *
 * @author Malek
 */
class OrderEventConsumerTest {

    @Test
    @DisplayName("Kafka Consumer : reçoit et enregistre l'événement OrderEvent")
    void shouldConsumeOrderEvent() {
        OrderEventConsumer consumer = new OrderEventConsumer();
        OrderEvent event = new OrderEvent(
                "evt-1", "ORDER_CREATED", "ord-1", "PF-2026-00001",
                "Tunis", "Sfax", new BigDecimal("2.5"), new BigDecimal("12.50"), Instant.now());

        consumer.onOrderEvent(event);

        assertEquals(1, consumer.getReceivedEvents().size());
        assertEquals("PF-2026-00001", consumer.getReceivedEvents().get(0).trackingReference());
        assertEquals("ORDER_CREATED", consumer.getReceivedEvents().get(0).eventType());
    }
}
