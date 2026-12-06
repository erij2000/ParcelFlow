package com.parcelflow.order;

import com.parcelflow.order.client.carrier.CarrierSoapClient;
import com.parcelflow.order.event.OrderEvent;
import com.parcelflow.order.event.OrderEventPublisher;
import com.parcelflow.order.exception.CarrierFaultException;
import com.parcelflow.order.exception.RemoteServiceUnavailableException;
import com.parcelflow.order.model.Order;
import com.parcelflow.order.model.OrderStatus;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.ws.client.core.WebServiceTemplate;

import java.math.BigDecimal;
import java.util.concurrent.CompletableFuture;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * Tests unitaires pour la résilience (Resilience4j Fallback) et la messagerie Kafka.
 *
 * @author Yessine
 */
class ResilienceAndKafkaTest {

    @Test
    @DisplayName("Resilience4j Fallback : calcule un tarif estimatif si carrier-service est indisponible")
    void shouldReturnFallbackPriceWhenCarrierUnavailable() {
        WebServiceTemplate wsTemplate = mock(WebServiceTemplate.class);
        CarrierSoapClient client = new CarrierSoapClient(wsTemplate);

        CarrierSoapClient.PriceQuote fallback = client.getPriceFallback(
                "Tunis", "Sfax", new BigDecimal("4.0"), "STANDARD",
                new RemoteServiceUnavailableException("carrier-service", new RuntimeException("Connection refused")));

        assertEquals(new BigDecimal("11.00"), fallback.price()); // 5.00 + 4.0 * 1.50
        assertEquals("EUR", fallback.currency());
        assertEquals(5, fallback.estimatedDays());
        assertTrue(fallback.carrierName().contains("Repli"));
    }

    @Test
    @DisplayName("Resilience4j Fallback : propage les erreurs métier SOAP Fault sans appliquer de repli")
    void shouldPropagateBusinessSoapFaultInFallback() {
        WebServiceTemplate wsTemplate = mock(WebServiceTemplate.class);
        CarrierSoapClient client = new CarrierSoapClient(wsTemplate);

        assertThrows(CarrierFaultException.class, () -> client.getPriceFallback(
                "Tunis", "Sfax", new BigDecimal("-1"), "STANDARD",
                new CarrierFaultException("INVALID_WEIGHT", "Poids invalide")));
    }

    @Test
    @DisplayName("Kafka Publisher : publie l'événement ORDER_CREATED quand Kafka est activé")
    @SuppressWarnings("unchecked")
    void shouldPublishOrderCreatedEventToKafka() {
        KafkaTemplate<String, OrderEvent> template = mock(KafkaTemplate.class);
        when(template.send(any(), any(), any())).thenReturn(new CompletableFuture<>());

        ObjectProvider<KafkaTemplate<String, OrderEvent>> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(template);

        OrderEventPublisher publisher = new OrderEventPublisher(provider, "parcelflow.orders.events", true);
        Order order = Order.builder()
                .id("ord-1").trackingReference("PF-2026-00099")
                .senderCity("Tunis").recipientCity("Sfax")
                .weightKg(new BigDecimal("2.5")).shippingPrice(new BigDecimal("10.00"))
                .status(OrderStatus.PENDING)
                .build();

        publisher.publishOrderCreated(order);

        verify(template).send(eq("parcelflow.orders.events"), eq("ord-1"), any(OrderEvent.class));
    }

    @Test
    @DisplayName("Kafka Publisher : n'envoie rien quand Kafka est désactivé")
    @SuppressWarnings("unchecked")
    void shouldSkipPublishWhenKafkaDisabled() {
        ObjectProvider<KafkaTemplate<String, OrderEvent>> provider = mock(ObjectProvider.class);
        OrderEventPublisher publisher = new OrderEventPublisher(provider, "parcelflow.orders.events", false);

        Order order = Order.builder().id("ord-2").trackingReference("PF-2026-00100").build();
        publisher.publishOrderConfirmed(order);

        verifyNoInteractions(provider);
    }
}
