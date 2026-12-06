package com.parcelflow.carrier.event;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Consommateur d'événements Kafka du Carrier Service.
 *
 * <p>Écoute le topic {@code parcelflow.orders.events} pour recevoir les notifications
 * asynchrones de création et confirmation de commandes (préparation logistique).
 *
 * @author Malek
 */
@Component
@ConditionalOnProperty(name = "parcelflow.kafka.enabled", havingValue = "true")
@Slf4j
public class OrderEventConsumer {

    private final List<OrderEvent> receivedEvents = new CopyOnWriteArrayList<>();

    @KafkaListener(
            topics = "${parcelflow.kafka.topic:parcelflow.orders.events}",
            groupId = "${spring.kafka.consumer.group-id:carrier-group}"
    )
    public void onOrderEvent(OrderEvent event) {
        log.info("Kafka <- Événement reçu par carrier-service : type={}, ref={}, trajet={} -> {} ({} kg)",
                event.eventType(), event.trackingReference(),
                event.senderCity(), event.recipientCity(), event.weightKg());
        receivedEvents.add(event);
    }

    public List<OrderEvent> getReceivedEvents() {
        return Collections.unmodifiableList(receivedEvents);
    }
}
