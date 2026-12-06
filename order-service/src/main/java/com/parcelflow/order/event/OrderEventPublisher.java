package com.parcelflow.order.event;

import com.parcelflow.order.model.Order;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.UUID;

/**
 * Producteur d'événements Kafka pour l'Order Service.
 *
 * <p>Publie de manière asynchrone les événements {@code ORDER_CREATED} et
 * {@code ORDER_CONFIRMED} sur le topic {@code parcelflow.orders.events}.
 * Si Kafka est désactivé (ex: tests unitaires sans broker), l'événement est
 * simplement journalisé sans bloquer le flux métier.
 *
 * @author Yessine
 */
@Component
@Slf4j
public class OrderEventPublisher {

    private final ObjectProvider<KafkaTemplate<String, OrderEvent>> kafkaTemplateProvider;
    private final String topic;
    private final boolean kafkaEnabled;

    public OrderEventPublisher(
            ObjectProvider<KafkaTemplate<String, OrderEvent>> kafkaTemplateProvider,
            @Value("${parcelflow.kafka.topic:parcelflow.orders.events}") String topic,
            @Value("${parcelflow.kafka.enabled:false}") boolean kafkaEnabled) {
        this.kafkaTemplateProvider = kafkaTemplateProvider;
        this.topic = topic;
        this.kafkaEnabled = kafkaEnabled;
    }

    public void publishOrderCreated(Order order) {
        publish("ORDER_CREATED", order);
    }

    public void publishOrderConfirmed(Order order) {
        publish("ORDER_CONFIRMED", order);
    }

    private void publish(String eventType, Order order) {
        OrderEvent event = new OrderEvent(
                UUID.randomUUID().toString(),
                eventType,
                order.getId(),
                order.getTrackingReference(),
                order.getSenderCity(),
                order.getRecipientCity(),
                order.getWeightKg(),
                order.getShippingPrice(),
                Instant.now()
        );

        if (!kafkaEnabled) {
            log.debug("[Kafka désactivé] Événement {} ignoré pour commande {}", eventType, order.getTrackingReference());
            return;
        }
        KafkaTemplate<String, OrderEvent> template = kafkaTemplateProvider.getIfAvailable();
        if (template == null) {
            log.debug("[KafkaTemplate absent] Événement {} ignoré pour commande {}", eventType, order.getTrackingReference());
            return;
        }

        log.info("Kafka -> Publication {} sur '{}' (ref={})", eventType, topic, order.getTrackingReference());
        template.send(topic, order.getId(), event)
                .whenComplete((result, ex) -> {
                    if (ex != null) {
                        log.warn("Kafka -> Échec publication {} pour {} : {}", eventType, order.getTrackingReference(), ex.getMessage());
                    } else if (result != null) {
                        log.debug("Kafka -> Événement {} envoyé (partition={}, offset={})",
                                eventType, result.getRecordMetadata().partition(), result.getRecordMetadata().offset());
                    }
                });
    }
}
