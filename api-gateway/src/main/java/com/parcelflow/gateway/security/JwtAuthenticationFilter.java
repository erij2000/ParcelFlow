package com.parcelflow.gateway.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * Filtre global réactif de validation JWT sur l'API Gateway.
 *
 * <p>Routes publiques (sans token requis) :
 * <ul>
 *   <li>{@code /api/auth/**} : génération de token</li>
 *   <li>{@code /actuator/**} : healthchecks et métriques</li>
 *   <li>{@code /api/v1/orders/tracking/**} : suivi public d'un colis par référence</li>
 *   <li>{@code /swagger-ui/**}, {@code /v3/api-docs/**} : documentation OpenAPI</li>
 * </ul>
 *
 * <p>Toutes les autres routes vers les microservices exigent un en-tête
 * {@code Authorization: Bearer <jwt>}.
 *
 * @author Wiem
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class JwtAuthenticationFilter implements GlobalFilter, Ordered {

    private static final List<String> PUBLIC_PREFIXES = List.of(
            "/api/auth/",
            "/actuator/",
            "/api/v1/orders/tracking/",
            "/swagger-ui",
            "/v3/api-docs"
    );

    private final JwtService jwtService;

    @Value("${security.jwt.enabled:true}")
    private boolean jwtEnabled;

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        if (!jwtEnabled) {
            return chain.filter(exchange);
        }

        ServerHttpRequest request = exchange.getRequest();
        // Laisser passer les requêtes CORS pre-flight OPTIONS
        if (request.getMethod() == HttpMethod.OPTIONS) {
            return chain.filter(exchange);
        }

        String path = request.getURI().getPath();
        if (isPublicPath(request.getMethod(), path)) {
            return chain.filter(exchange);
        }

        String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            log.warn("Requête rejetée (401) : token JWT manquant pour {}", path);
            return unauthorized(exchange.getResponse(), "Token JWT manquant. Obtenez un token via POST /api/auth/token");
        }

        String token = authHeader.substring(7);
        try {
            Claims claims = jwtService.validateAndParseClaims(token);
            String username = claims.getSubject();
            String role = claims.get("role", String.class);
            String normalizedRole = role == null ? "USER" : role.toUpperCase();

            // Contrôle d'accès par rôle (RBAC) aligné avec les acteurs du frontend (CLIENT / LIVREUR / ADMIN)
            if (!isAuthorizedForRole(request.getMethod(), path, normalizedRole)) {
                log.warn("Requête refusée (403) : rôle '{}' non autorisé pour {} {}", normalizedRole, request.getMethod(), path);
                return errorResponse(exchange.getResponse(), HttpStatus.FORBIDDEN, "Forbidden",
                        "Rôle '" + normalizedRole + "' non autorisé pour cette action");
            }

            ServerHttpRequest mutatedRequest = request.mutate()
                    .header("X-Authenticated-User", username == null ? "" : username)
                    .header("X-Authenticated-Role", normalizedRole)
                    .build();

            return chain.filter(exchange.mutate().request(mutatedRequest).build());
        } catch (JwtException | IllegalArgumentException ex) {
            log.warn("Requête rejetée (401) : token JWT invalide ou expiré ({})", ex.getMessage());
            return unauthorized(exchange.getResponse(), "Token JWT invalide ou expiré");
        }
    }

    private boolean isAuthorizedForRole(HttpMethod method, String path, String role) {
        if ("ADMIN".equals(role)) {
            // L'administrateur supervise en lecture seule (monitoring uniquement, pas de modification)
            return method == HttpMethod.GET;
        }
        // Enregistrement position GPS : réservé au LIVREUR
        if (method == HttpMethod.POST && path.matches("^/api/v1/orders/[^/]+/tracking/positions$")) {
            return "LIVREUR".equals(role);
        }
        // Création / confirmation / annulation de commande : réservé au CLIENT
        if (method == HttpMethod.POST && (path.equals("/api/v1/orders")
                || path.matches("^/api/v1/orders/[^/]+/confirm$")
                || path.matches("^/api/v1/orders/[^/]+/cancel$"))) {
            return "CLIENT".equals(role) || "USER".equals(role);
        }
        if (method == HttpMethod.DELETE && path.startsWith("/api/v1/orders/")) {
            return "CLIENT".equals(role);
        }
        if (method == HttpMethod.PATCH && path.matches("^/api/v1/orders/[^/]+/status$")) {
            return false;
        }
        return true;
    }

    private boolean isPublicPath(HttpMethod method, String path) {
        if (PUBLIC_PREFIXES.stream().anyMatch(path::startsWith)) {
            return true;
        }
        // Lecture du suivi GPS public pour la page /track/:ref
        return method == HttpMethod.GET
                && (path.matches("^/api/v1/orders/[^/]+/tracking$")
                    || path.matches("^/api/v1/orders/[^/]+/tracking/history$"));
    }

    private Mono<Void> unauthorized(ServerHttpResponse response, String message) {
        return errorResponse(response, HttpStatus.UNAUTHORIZED, "Unauthorized", message);
    }

    private Mono<Void> errorResponse(ServerHttpResponse response, HttpStatus status, String error, String message) {
        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        String body = String.format("{\"status\":%d,\"error\":\"%s\",\"message\":\"%s\"}", status.value(), error, message);
        DataBuffer buffer = response.bufferFactory().wrap(body.getBytes(StandardCharsets.UTF_8));
        return response.writeWith(Mono.just(buffer));
    }

    @Override
    public int getOrder() {
        // S'exécute avant les filtres de routage
        return -100;
    }
}
