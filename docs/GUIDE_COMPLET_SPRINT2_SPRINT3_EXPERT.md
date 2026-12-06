# 🏆 ParcelFlow — Guide Expert Complet (Sprints 1, 2, 3 & Bonus)
**Architecture Microservices Cloud-Native, Sécurité JWT, Kafka, Résilience & Traçage Distribué**  
**Module :** Architecture SOA et Services Web (2026) — **Dr. Ing. Ghada Feki**  
**Équipe :** Erij Kacem · Wiem Ghars · Malek Beltaief · Yessine Elfaires

---

## 1. Vue d'Ensemble de l'Architecture Finale (100 % Opérationnelle)

ParcelFlow couvre désormais **100 % des exigences obligatoires** de la grille d'évaluation **et les fonctionnalités Bonus (+2 points)** :

```
                         ┌─────────────────────────────────────────┐
                         │        CLIENTS (Web / Postman / Curl)   │
                         └────────────────────┬────────────────────┘
                                              │ HTTP + Bearer JWT
                                              ▼
                         ┌─────────────────────────────────────────┐
                         │           API GATEWAY (:8080)           │
                         │  • Spring Cloud Gateway (Netty/WebFlux) │
                         │  • Sécurité JWT (POST /api/auth/token)  │
                         │  • Circuit Breaker + Fallback 503       │
                         └──────┬─────────────┬─────────────┬──────┘
                                │             │             │
              /api/v1/orders/** │             │ /api/carrier/**  /api/tracking/**
                                ▼             ▼             ▼
                     ┌──────────────┐   ┌──────────┐   ┌────────────────┐
                     │ ORDER SERVICE│   │ CARRIER  │   │TRACKING SERVICE│
                     │ REST (:8081) │   │SOAP(:8082│   │ gRPC (:9090)   │
                     │              │   │          │   │ HTTP (:8083)   │
                     │ • OpenAPI 3  │   │• WSDL/XSD│   │ • Protobuf v3  │
                     │ • Resilience │   │• Faults  │   │ • Streaming    │
                     └──┬───┬───┬───┘   └────┬──▲──┘   └───────▲────┬───┘
                        │   │   │            │  │              │    │
       Appel Réel SOAP  │   │   │            │  │  Appel Réel  │    │
       WebServiceTempl. └───┼───┼────────────┘  │  gRPC Stub   │    │
                            │   └───────────────┼──────────────┘    │
                            │                   │                   │
                            ▼ (Async Pub)       │ (Async Sub)       │
                     ┌──────────────────────────┴──┐                │
                     │    APACHE KAFKA (:9092)     │                │
                     │ Topic: parcelflow.orders.   │                │
                     │        events (KRaft)       │                │
                     └─────────────────────────────┘                │
                                                                    │
         ┌──────────────────┐   ┌──────────────────┐   ┌────────────▼─────┐
         │ order-db (:5433) │   │carrier-db (:5434)│   │tracking-db(:5435)│
         └──────────────────┘   └──────────────────┘   └──────────────────┘

         ┌────────────────────────────────────────────────────────────────┐
         │    TRAÇAGE DISTRIBUÉ : Micrometer + OpenTelemetry + Zipkin     │
         │    UI de visualisation des traces : http://localhost:9411      │
         └────────────────────────────────────────────────────────────────┘
```

---

## 2. Détail des Implémentations Clés (Sprint 2, Sprint 3 & Bonus)

### 🔐 A. Sécurité JWT sur l'API Gateway (`api-gateway`)
* **Objectif :** Centraliser l'authentification à l'entrée unique du système sans dupliquer la logique de sécurité dans chaque microservice.
* **Fichiers créés :**
  1. `JwtService.java` : signe et vérifie les tokens HMAC-SHA256 avec la bibliothèque standard `jjwt 0.12.6` et le secret injecté via `${JWT_SECRET}`.
  2. `AuthController.java` : expose `POST /api/auth/token` (WebFlux réactif) pour délivrer un `Bearer` token.
  3. `JwtAuthenticationFilter.java` (`GlobalFilter`, `Ordered`) :
     - **Routes publiques (sans token) :** `/api/auth/**`, `/actuator/**`, `/api/v1/orders/tracking/**` (suivi public), `/swagger-ui/**`, `/v3/api-docs/**`.
     - **Routes protégées :** toutes les autres requêtes vers `/api/v1/orders/**`, `/api/carrier/**`, `/api/tracking/**` exigent `Authorization: Bearer <token>`, sinon **401 Unauthorized**.
     - Propage `X-Authenticated-User` et `X-Authenticated-Role` vers les services en aval.

---

### 📨 B. Messagerie Asynchrone avec Apache Kafka (`order-service` ➔ `carrier-service`)
* **Objectif :** Découpler les notifications logistiques de la transaction synchrone (Bonus +2 pts).
* **Infrastructure (`docker-compose.yml`) :** Broker **Apache Kafka 3.7.0 en mode KRaft** (conteneur unique sans Zookeeper, avec healthcheck).
* **Producteur (`order-service`) :**
  - `OrderEvent.java` : record immuable (`eventId`, `eventType`, `orderId`, `trackingReference`, `senderCity`, `recipientCity`, `weightKg`, `shippingPrice`, `timestamp`).
  - `OrderEventPublisher.java` : publie `ORDER_CREATED` et `ORDER_CONFIRMED` sur le topic `parcelflow.orders.events` via `KafkaTemplate`. Configurable via `PARCELFLOW_KAFKA_ENABLED` (désactivé en tests H2 pour rapidité, activé dans Docker).
* **Consommateur (`carrier-service`) :**
  - `OrderEventConsumer.java` : écoute `@KafkaListener(topics = "parcelflow.orders.events", groupId = "carrier-group")` et journalise/stocke les notifications reçues.

---

### 🛡️ C. Résilience Cloud-Native avec Resilience4j (`order-service` & `api-gateway`)
* **Objectif (Sprint 3) :** Garantir la tolérance aux pannes réseaux sans cascade de défaillances (*Cascading Failures*).
* **1. Timeouts explicites sur tous les appels réseau :**
  - SOAP (`CarrierClientConfig`) : `connect-timeout-ms: 2000`, `read-timeout-ms: 3000`.
  - gRPC (`TrackingGrpcClient`) : `.withDeadlineAfter(2000, TimeUnit.MILLISECONDS)`.
* **2. Retry avec Exponential Backoff & Circuit Breaker (`CarrierSoapClient.java`) :**
  - `@Retry(name = "carrierService")` : 3 tentatives (500ms ➔ 1000ms) sur `RemoteServiceUnavailableException`.
  - `@CircuitBreaker(name = "carrierService", fallbackMethod = "getPriceFallback")` :
    - Si `carrier-service` est arrêté ou dépasse le timeout, le circuit s'ouvre et **`getPriceFallback`** calcule un tarif estimatif standard de repli (`5.00 + poids × 1.50 EUR`, `ParcelFlow Standard (Repli Resilience4j)`).
    - **Subtilité experte :** les erreurs métier SOAP (`CarrierFaultException`, ex: poids négatif) sont dans `ignoreExceptions` — elles ne déclenchent **pas** le repli et remontent proprement en **HTTP 422**.
* **3. Circuit Breaker sur la Gateway (`GatewayRoutesConfig` + `FallbackController`) :**
  - Chaque route (`orderCB`, `carrierCB`, `trackingCB`) redirige vers `/fallback/{service}` (HTTP **503** JSON propre) si le service cible est inaccessible.

---

### 📊 D. Traçage Distribué (Micrometer + OpenTelemetry + Zipkin)
* **Objectif (Bonus +2 pts) :** Suivre une requête de bout en bout à travers la Gateway, Order Service, Carrier Service et Tracking Service.
* **Configuration :**
  - Dépendances `micrometer-tracing-bridge-otel` et `opentelemetry-exporter-zipkin` dans le `pom.xml` parent.
  - `management.tracing.sampling.probability: 1.0` (100 % des requêtes tracées).
  - Format de log enrichi sur tous les services : `%5p [${spring.application.name:},%X{traceId:-},%X{spanId:-}]`.
  - Interface Zipkin accessible sur **`http://localhost:9411`**.

---

## 3. Suite Complète de Tests Automatisés

Pour exécuter **tous les tests de tous les microservices** en une seule commande :

* **Windows CMD :** `run-all-tests.bat`
* **PowerShell :** `.\run-all-tests.ps1`

### Couverture des tests par service :
| Service | Classes de test | Ce qui est vérifié |
|:---|:---|:---|
| `api-gateway` | `GatewayJwtTest` | Génération & validation JWT, 401 sans/mauvais token, `/api/auth/token`, Fallback 503 |
| `order-service` | `OrderControllerIntegrationTest`, `OrderServiceTest`, `ResilienceAndKafkaTest` | CRUD REST `/api/v1/orders`, validation `@Valid`, RFC 7807, orchestration SOAP+gRPC, Fallback Resilience4j, Producteur Kafka |
| `carrier-service` | `CarrierEndpointTest`, `OrderEventConsumerTest` | Opérations SOAP `GetPrice` / `BookCarrier`, `SOAP Faults`, Consommateur Kafka |
| `tracking-service` | `TrackingGrpcServiceTest` | RPC gRPC `GetLastPosition`, `RecordPosition`, statuts `NOT_FOUND` & `INVALID_ARGUMENT` |

---

## 4. Scénario de Démonstration Complète (Soutenance 15 min)

### 1. Lancer tout l'écosystème en une commande :
```cmd
docker compose up --build -d
docker compose ps
```
*(9 conteneurs actifs : 3 PostgreSQL, Kafka, Zipkin, 3 microservices métier, API Gateway).*

### 2. Obtenir un JWT Token sur la Gateway :
```cmd
curl -X POST http://localhost:8080/api/auth/token -H "Content-Type: application/json" -d "{\"username\":\"erij\",\"password\":\"soa2026\",\"role\":\"ADMIN\"}"
```
- Montrer d'abord qu'un appel sans token sur `http://localhost:8080/api/v1/orders` renvoie **401 Unauthorized**.
- Copier le `token` reçu et l'utiliser dans `Authorization: Bearer <TOKEN>`.

### 3. Tester le flux complet (REST ➔ SOAP + Kafka + gRPC) :
- **Créer une commande (`POST /api/v1/orders`)** avec le header `Authorization: Bearer <TOKEN>` ➔ appelle **Carrier SOAP `GetPrice`** et publie **`ORDER_CREATED` sur Kafka**.
- **Confirmer (`POST /api/v1/orders/{id}/confirm`)** ➔ appelle **Carrier SOAP `BookCarrier`**, **Tracking gRPC `RecordPosition`**, et publie **`ORDER_CONFIRMED` sur Kafka**.
- **Vérifier les logs Kafka :** `docker compose logs carrier-service | findstr Kafka` ➔ montre la réception asynchrone !

### 4. Démontrer la Résilience Resilience4j (panne simulée) :
```cmd
docker compose stop carrier-service
```
- Créer une nouvelle commande via `POST /api/v1/orders` ➔ `order-service` ne plante pas : le **Circuit Breaker** active `getPriceFallback` et renvoie un tarif estimatif (`ParcelFlow Standard (Repli Resilience4j)`).
- Relancer ensuite : `docker compose start carrier-service`.

### 5. Montrer le Traçage Distribué dans Zipkin :
- Ouvrir **`http://localhost:9411`** dans le navigateur ➔ cliquer **Run Query** ➔ afficher la cascade complète d'une requête `api-gateway ➔ order-service ➔ carrier-service / tracking-service` avec le `traceId` unique !
