package com.parcelflow.gateway.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

import java.time.Instant;
import java.util.Map;

/**
 * Contrôleur de repli (Fallback) Resilience4j sur l'API Gateway.
 *
 * <p>Lorsqu'un microservice aval est indisponible ou que son Circuit Breaker est ouvert,
 * la Gateway retourne une réponse JSON 503 propre au lieu d'une erreur 500 brute.
 *
 * @author Wiem
 */
@RestController
@RequestMapping("/fallback")
public class FallbackController {

    @RequestMapping("/{service}")
    public Mono<ResponseEntity<Map<String, Object>>> fallback(@PathVariable String service) {
        return Mono.just(ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of(
                        "status", 503,
                        "error", "Service Unavailable (Gateway Circuit Breaker)",
                        "service", service,
                        "message", "Le service '" + service + "' est temporairement indisponible. Réessayez plus tard.",
                        "timestamp", Instant.now().toString()
                )));
    }
}
