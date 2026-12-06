package com.parcelflow.gateway.security;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

import java.util.Map;

/**
 * Endpoint d'authentification réactif de l'API Gateway.
 *
 * <p>Permet aux clients (Web, Mobile, Postman, Swagger) d'obtenir un JWT Bearer token
 * via {@code POST /api/auth/token}.
 *
 * @author Wiem
 */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Slf4j
public class AuthController {

    private final JwtService jwtService;

    public record TokenRequest(String username, String password, String role) {
    }

    public record TokenResponse(String token, String type, long expiresInMs, String username, String role) {
    }

    @PostMapping("/token")
    public Mono<ResponseEntity<?>> generateToken(@RequestBody TokenRequest request) {
        if (request == null || request.username() == null || request.username().isBlank()) {
            return Mono.just(ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "username est obligatoire")));
        }

        // En environnement universitaire, on accepte tout mot de passe non vide (ou rôle par défaut USER)
        if (request.password() == null || request.password().isBlank()) {
            return Mono.just(ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Identifiants invalides : password requis")));
        }

        String role = (request.role() == null || request.role().isBlank()) ? "USER" : request.role().toUpperCase();
        String token = jwtService.generateToken(request.username(), role);

        log.info("JWT émis sur la Gateway pour l'utilisateur '{}' (rôle={})", request.username(), role);
        return Mono.just(ResponseEntity.ok(
                new TokenResponse(token, "Bearer", jwtService.getExpirationMs(), request.username(), role)));
    }
}
