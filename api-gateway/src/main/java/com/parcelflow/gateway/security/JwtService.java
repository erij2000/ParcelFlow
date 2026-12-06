package com.parcelflow.gateway.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

/**
 * Service de gestion des tokens JWT (HMAC-SHA256) sur l'API Gateway.
 *
 * <p>Permet :
 * <ul>
 *   <li>D'émettre un token signé lors de l'authentification ({@code POST /api/auth/token})</li>
 *   <li>De valider la signature et l'expiration de chaque requête entrante</li>
 * </ul>
 *
 * @author Wiem
 */
@Service
public class JwtService {

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtService(
            @Value("${JWT_SECRET:parcelflow-super-secret-key-change-in-production-2026}") String secret,
            @Value("${JWT_EXPIRATION_MS:86400000}") long expirationMs) {
        // S'assurer que la clé fait au moins 32 octets (256 bits) pour HS256
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalArgumentException("JWT_SECRET doit contenir au moins 32 caractères (256 bits)");
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        this.expirationMs = expirationMs;
    }

    /** Génère un JWT signé pour un utilisateur et un rôle donnés. */
    public String generateToken(String username, String role) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + expirationMs);
        return Jwts.builder()
                .subject(username)
                .claim("role", role)
                .issuedAt(now)
                .expiration(expiry)
                .signWith(signingKey)
                .compact();
    }

    /** Valide la signature et l'expiration, puis retourne les claims du token. */
    public Claims validateAndParseClaims(String token) throws JwtException {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public long getExpirationMs() {
        return expirationMs;
    }
}
