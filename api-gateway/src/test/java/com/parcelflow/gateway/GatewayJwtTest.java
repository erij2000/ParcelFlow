package com.parcelflow.gateway;

import com.parcelflow.gateway.security.AuthController;
import com.parcelflow.gateway.security.JwtAuthenticationFilter;
import com.parcelflow.gateway.security.JwtService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.reactive.AutoConfigureWebTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.reactive.server.WebTestClient;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Tests d'intégration de la sécurité JWT et du Fallback Resilience4j sur l'API Gateway.
 *
 * @author Wiem
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"security.jwt.enabled=true"})
@AutoConfigureWebTestClient
class GatewayJwtTest {

    @Autowired
    private WebTestClient webTestClient;

    @Autowired
    private JwtService jwtService;

    @Test
    @DisplayName("JwtService : génère et valide un token HMAC-SHA256")
    void shouldGenerateAndValidateJwt() {
        String token = jwtService.generateToken("erij", "ADMIN");
        Claims claims = jwtService.validateAndParseClaims(token);

        assertEquals("erij", claims.getSubject());
        assertEquals("ADMIN", claims.get("role", String.class));
        assertThrows(JwtException.class, () -> jwtService.validateAndParseClaims("invalid.jwt.token"));
    }

    @Test
    @DisplayName("POST /api/auth/token : retourne un Bearer token JWT valide")
    void shouldIssueJwtToken() {
        webTestClient.post()
                .uri("/api/auth/token")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(new AuthController.TokenRequest("erij", "secret123", "USER"))
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.token").isNotEmpty()
                .jsonPath("$.type").isEqualTo("Bearer")
                .jsonPath("$.username").isEqualTo("erij");
    }

    @Test
    @DisplayName("Route protégée sans token JWT → 401 Unauthorized")
    void shouldRejectProtectedRouteWithoutToken() {
        webTestClient.get()
                .uri("/api/v1/orders")
                .exchange()
                .expectStatus().isUnauthorized()
                .expectBody()
                .jsonPath("$.status").isEqualTo(401)
                .jsonPath("$.error").isEqualTo("Unauthorized");
    }

    @Test
    @DisplayName("Route protégée avec token invalide → 401 Unauthorized")
    void shouldRejectInvalidToken() {
        webTestClient.get()
                .uri("/api/v1/orders")
                .header("Authorization", "Bearer fake.invalid.token")
                .exchange()
                .expectStatus().isUnauthorized();
    }

    @Test
    @DisplayName("FallbackController : retourne 503 Service Unavailable JSON")
    void shouldReturn503OnFallback() {
        String token = jwtService.generateToken("wiem", "USER");
        webTestClient.get()
                .uri("/fallback/order-service")
                .header("Authorization", "Bearer " + token)
                .exchange()
                .expectStatus().isEqualTo(503)
                .expectBody()
                .jsonPath("$.status").isEqualTo(503)
                .jsonPath("$.service").isEqualTo("order-service");
    }

    @Test
    @DisplayName("RBAC : un CLIENT ne peut pas enregistrer de position GPS (403 Forbidden)")
    void shouldForbidClientFromRecordingPosition() {
        String clientToken = jwtService.generateToken("ahmed", "CLIENT");
        webTestClient.post()
                .uri("/api/v1/orders/ord-1/tracking/positions")
                .header("Authorization", "Bearer " + clientToken)
                .exchange()
                .expectStatus().isForbidden()
                .expectBody()
                .jsonPath("$.status").isEqualTo(403)
                .jsonPath("$.error").isEqualTo("Forbidden");
    }

    @Test
    @DisplayName("RBAC : un LIVREUR ne peut pas créer de commande (403 Forbidden)")
    void shouldForbidDriverFromCreatingOrder() {
        String driverToken = jwtService.generateToken("karim", "LIVREUR");
        webTestClient.post()
                .uri("/api/v1/orders")
                .header("Authorization", "Bearer " + driverToken)
                .exchange()
                .expectStatus().isForbidden()
                .expectBody()
                .jsonPath("$.status").isEqualTo(403);
    }

    @Test
    @DisplayName("Public : GET /api/v1/orders/{id}/tracking/history ne renvoie pas 401 sans token")
    void shouldAllowPublicTrackingHistoryWithoutToken() {
        webTestClient.get()
                .uri("/api/v1/orders/ord-1/tracking/history")
                .exchange()
                .expectStatus().value(status -> assertNotEquals(401, status));
    }
}
