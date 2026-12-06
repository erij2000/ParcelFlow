# 📦 ParcelFlow — Plateforme Cloud-Native de Suivi de Livraison de Colis
**Mini-projet Architecture SOA et Services Web (2026) · Dr. Ing. Ghada Feki**  
**Équipe :** Erij Kacem · Wiem Ghars · Malek Beltaief · Yessine Elfaires  
**Dépôt GitHub :** [github.com/erij2000/ParcelFlow](https://github.com/erij2000/ParcelFlow)

---

## 1. Présentation du Projet & Problème Métier

**ParcelFlow** est une application distribuée de gestion logistique et de suivi de livraison de colis en temps réel.  
Elle orchestre le cycle de vie complet d'un colis entre plusieurs acteurs distincts :
- **Client (`CLIENT`)** : crée une demande de livraison (avec choix du livreur et téléphone du destinataire), obtient un devis tarifaire immédiat, confirme la réservation, annule avant le départ en transit, et suit ses propres commandes.
- **Livreur (`LIVREUR`)** : consulte uniquement les colis qui lui sont assignés, appelle le destinataire grâce au numéro affiché, met à jour la progression GPS (`In transit`), valide la livraison (`Delivered`) ou signale un retard/incident avec nouvelle date proposée (`Failed / Delay`).
- **Administrateur (`ADMIN`)** : supervise en **lecture seule** (monitoring global) l'ensemble des clients, livreurs, commandes, revenus et routes.
- **Visiteur Public (`/track`)** : suit un colis sans connexion grâce à sa référence publique (`PF-2026-00001`) sur une carte interactive OpenStreetMap.

---

## 2. Architecture Globale & Communication Inter-Services

```
  👤 Navigateur (Client / Livreur / Admin / Public)
         │
         ▼  http://localhost:3000
┌───────────────────────────────────────────────────────────────────────────┐
│               FRONTEND (React 19 + Vite + Leaflet + Nginx)                │
│   Proxy interne /api/** & /actuator/** ➔ http://api-gateway:8090          │
└─────────────────────────────────────┬─────────────────────────────────────┘
                                      │ HTTP + Authorization: Bearer <JWT>
                                      ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                        API GATEWAY (:8090) — Wiem                         │
│  • Spring Cloud Gateway (Netty / WebFlux réactif non-bloquant)            │
│  • Authentification JWT (POST /api/auth/token) + RBAC par rôle            │
│  • Circuit Breakers Resilience4j (orderCB, carrierCB, trackingCB → 503)   │
└───────────┬─────────────────────────┬─────────────────────────┬───────────┘
            │ /api/v1/orders/**       │ /api/carrier/**         │ /api/tracking/**
            ▼                         ▼                         ▼
┌───────────────────────┐   ┌───────────────────┐   ┌───────────────────────┐
│ ORDER SERVICE (:8081) │   │  CARRIER (:8082)  │   │TRACKING (:8083/:9090) │
│       Yessine         │   │       Malek       │   │         Erij          │
│                       │   │                   │   │                       │
│ • REST + OpenAPI 3    │   │ • SOAP 1.1 / WSDL │   │ • gRPC HTTP/2 (:9090) │
│ • Orchestrateur SOA   │   │ • Contract-First  │   │ • Protobuf v3         │
│ • Resilience4j Retry  │   │ • XSD + SOAP Fault│   │ • Server Streaming    │
│   & Circuit Breaker   │   │                   │   │ • Actuator (:8083)    │
└──┬────────┬────────┬──┘   └────────▲──▲───────┘   └──────────▲────────┬───┘
   │        │        │               │  │                      │        │
   │        │        └───────────────┘  │                      │        │
   │        │   Appel Réel SOAP         │                      │        │
   │        │   (WebServiceTemplate)    │                      │        │
   │        │                           │                      │        │
   │        └───────────────────────────┼──────────────────────┘        │
   │            Appel Réel gRPC         │                               │
   │            (BlockingStub + 2s)     │                               │
   │                                    │                               │
   │ Kafka Pub (OrderEventPublisher)    │ Kafka Sub (OrderEventConsumer)│
   ▼                                    │                               │
┌───────────────────────────────────────┴───┐                           │
│        APACHE KAFKA (:9092 - KRaft)       │                           │
│        Topic: parcelflow.orders.events    │                           │
└───────────────────────────────────────────┘                           │
   │                                    │                               │
┌──▼────────────┐            ┌──────────▼──────┐            ┌───────────▼───┐
│ order-db      │            │ carrier-db      │            │ tracking-db   │
│ PostgreSQL    │            │ PostgreSQL      │            │ PostgreSQL    │
│ (Port 5433)   │            │ (Port 5434)     │            │ (Port 5435)   │
└───────────────┘            └─────────────────┘            └───────────────┘

        ┌───────────────────────────────────────────────────────────┐
        │   ZIPKIN (:9411) — Micrometer + OpenTelemetry Tracing     │
        │   Collecte 100 % des traces distribuées (traceId/spanId)  │
        └───────────────────────────────────────────────────────────┘
```

### Pourquoi chaque protocole & comment les services communiquent

| Service | Protocole | Rôle & Justification Technique |
|:---|:---:|:---|
| **API Gateway** | **HTTP / WebFlux** | Point d'entrée unique réactif (`Netty`). Centralise CORS, authentification **JWT**, contrôle **RBAC** (`CLIENT` / `LIVREUR` / `ADMIN`), et Circuit Breakers vers `/fallback/{service}`. |
| **Order Service** | **REST (JSON)** | Exposé aux clients Web/Mobile via OpenAPI 3 (`/api/v1/orders`). **Orchestrateur central** : appelle `carrier-service` en SOAP et `tracking-service` en gRPC. |
| **Carrier Service** | **SOAP 1.1 (XML)** | Approche **Contract-First** (`carrier.xsd` ➔ `carrier.wsdl` ➔ génération JAXB). Simule l'interopérabilité B2B stricte avec des transporteurs partenaires (`GetPrice`, `BookCarrier`, `SOAP Fault`). |
| **Tracking Service** | **gRPC (HTTP/2)** | Télémétrie GPS binaire ultra-légère via **Protobuf** (`tracking.proto`). Offre 3 RPC unaires (`RecordPosition`, `GetLastPosition`, `GetHistory`) + **Server Streaming** (`StreamPositions`) sans polling HTTP. |

### Où sont utilisés Kafka, Resilience4j et Zipkin ?

1. **Apache Kafka (`parcelflow-kafka:9092`, mode KRaft sans Zookeeper) :**
   - **Où ?** Producteur [`OrderEventPublisher.java`](order-service/src/main/java/com/parcelflow/order/event/OrderEventPublisher.java) dans `order-service` ➔ Topic `parcelflow.orders.events` ➔ Consommateur [`OrderEventConsumer.java`](carrier-service/src/main/java/com/parcelflow/carrier/event/OrderEventConsumer.java) dans `carrier-service`.
   - **À quoi ça sert ?** À chaque création (`ORDER_CREATED`) ou confirmation (`ORDER_CONFIRMED`) de commande, un événement JSON asynchrone est publié sur Kafka et consommé en arrière-plan par `carrier-service` sans bloquer l'utilisateur.
   - **Vérifier en live :** `docker compose logs carrier-service | findstr Kafka`

2. **Zipkin + OpenTelemetry + Micrometer (`parcelflow-zipkin:9411`) :**
   - **Qu'est-ce que c'est ?** Le **traçage distribué**. Chaque requête entrante reçoit un `traceId` unique propagé automatiquement de `api-gateway` ➔ `order-service` ➔ `carrier-service` / `tracking-service` (visible dans tous les logs `[service,traceId,spanId]` et graphiquement sur **`http://localhost:9411`**).
   - **Dépendances :** `micrometer-tracing-bridge-otel` + `opentelemetry-exporter-zipkin` dans [`pom.xml`](pom.xml).

3. **Résilience (Resilience4j) :**
   - **Timeouts explicites** sur tout appel réseau : SOAP (`connect 2s / read 3s`) et gRPC (`.withDeadlineAfter(2000ms)`).
   - **Retry + Circuit Breaker + Fallback** dans [`CarrierSoapClient.java`](order-service/src/main/java/com/parcelflow/order/client/carrier/CarrierSoapClient.java) : si `carrier-service` est en panne, `getPriceFallback` calcule un tarif estimatif de repli (les erreurs métier `SOAP Fault` restent propagées en HTTP 422).

---

## 3. Contrats & Documentation Technique

| Service | Contrat / Spécification | Accès en local |
|:---|:---|:---|
| **Order Service (REST)** | [`order-service/docs/openapi-contract.yaml`](order-service/docs/openapi-contract.yaml) | `http://localhost:8081/swagger-ui.html` |
| **Carrier Service (SOAP)** | [`carrier.xsd`](carrier-service/src/main/resources/wsdl/carrier.xsd) · [`carrier.wsdl`](carrier-service/src/main/resources/wsdl/carrier.wsdl) · [`soap-contract.yaml`](carrier-service/docs/soap-contract.yaml) | `http://localhost:8082/ws/carrier.wsdl` |
| **Tracking Service (gRPC)** | [`tracking.proto`](tracking-service/src/main/proto/tracking.proto) · [`grpc-contract.yaml`](tracking-service/docs/grpc-contract.yaml) | `localhost:9090` (`grpcurl`) |
| **API Gateway** | [`api-gateway/docs/gateway-contract.yaml`](api-gateway/docs/gateway-contract.yaml) | `http://localhost:8090/actuator/health` |

---

## 4. Évolution des Sprints (0 ➔ 3 & Bonus)

- **Sprint 0 :** Dépôt GitHub, GitFlow (`main`, `develop`, `feature/*`), [`BACKLOG.md`](BACKLOG.md) (53 Story Points).
- **Sprint 1 :** 4 microservices Spring Boot 3.3.5 (Java 17), 3 bases PostgreSQL isolées (*Database-per-Service*), OpenAPI/Swagger, SOAP Contract-First, Protobuf initial, API Gateway réactive.
- **Sprint 2 :** Appels réels REST ➔ SOAP (`WebServiceTemplate`) et REST ➔ gRPC (`TrackingGrpcClient`), `TrackingGrpcService` complet (unaire + Server Streaming), Kafka asynchrone, Frontend React + Leaflet.
- **Sprint 3 & Bonus :** Resilience4j (Timeouts, Retry, Circuit Breaker & Fallback), Sécurité **JWT + RBAC** (`CLIENT`, `LIVREUR`, `ADMIN` lecture seule) alignée Front & Back, **OpenTelemetry + Zipkin**, Frontend dockerisé sous Nginx (`:3000`), et **48 tests automatisés**.

---

## 5. Annuaire des Ports & URLs

| Service / Conteneur | Port | URL / Accès |
|:---|:---:|:---|
| **Frontend React (Nginx)** | `3000` | `http://localhost:3000` *(ou `:5173` en dev Vite)* |
| **API Gateway** | `8090` | `http://localhost:8090/actuator/health` |
| **Order Service (REST)** | `8081` | `http://localhost:8081/swagger-ui.html` |
| **Carrier Service (SOAP)** | `8082` | `http://localhost:8082/ws/carrier.wsdl` |
| **Tracking Service (HTTP / gRPC)** | `8083` / `9090` | `http://localhost:8083/actuator/health` · `localhost:9090` |
| **Zipkin (Tracing UI)** | `9411` | `http://localhost:9411` |
| **Apache Kafka** | `9092` | `kafka:9092` (réseau interne Docker) |
| **PostgreSQL (`orderdb` / `carrierdb` / `trackingdb`)** | `5433` / `5434` / `5435` | `localhost:5433` · `5434` · `5435` |

---

## 6. Cloner, Installer et Lancer le Projet

### Prérequis
- **Docker Desktop** (obligatoire pour lancer les 10 conteneurs en 1 commande)
- **Git**
- *(Optionnel pour dev local)* : Java 17+, Maven 3.9+, Node.js 20+

### 1. Cloner le projet et préparer `.env`
```bash
git clone https://github.com/erij2000/ParcelFlow.git
cd ParcelFlow
git checkout feature/new-version

# Linux / Mac / Git Bash :
cp .env.example .env
# Windows PowerShell :
Copy-Item .env.example .env
```

### 2. Lancer tout l'écosystème avec Docker (1 commande)
```bash
docker compose up --build -d
docker compose ps
```
> *Astuce si votre PC a peu de RAM (< 4 Go alloués à Docker) :* buildez les images une par une (`docker build -f api-gateway/Dockerfile -t parcelflow-api-gateway .`, puis `order-service`, `carrier-service`, `tracking-service`, `frontend`), puis lancez `docker compose up -d`.

### 3. *(Alternative)* Lancer manuellement sans Docker pour les apps Java/React
```cmd
:: 1. Lancer uniquement l'infra (BDD + Kafka + Zipkin)
docker compose up -d order-db carrier-db tracking-db kafka zipkin

:: 2. Dans 4 terminaux CMD (avec les mots de passe .env) :
set SPRING_DATASOURCE_PASSWORD=tracking_pass_dev && mvn -f tracking-service\pom.xml spring-boot:run
set SPRING_DATASOURCE_PASSWORD=carrier_pass_dev && mvn -f carrier-service\pom.xml spring-boot:run
set SPRING_DATASOURCE_PASSWORD=order_pass_dev && mvn -f order-service\pom.xml spring-boot:run
mvn -f api-gateway\pom.xml spring-boot:run

:: 3. Dans un 5e terminal (Frontend Vite) :
cd frontend && npm ci && npm run dev
```

---

## 7. Comment Tester (Automatisé & Manuel)

### ✅ Tests Automatisés (48 / 48 tests Maven)
Sans avoir besoin de lancer Docker :
- **Windows CMD :** `run-all-tests.bat`
- **PowerShell :** `.\run-all-tests.ps1`

Couverture : `api-gateway` (`GatewayJwtTest` : 8), `order-service` (`OrderControllerIntegrationTest` : 15, `OrderServiceTest` : 10, `ResilienceAndKafkaTest` : 4), `carrier-service` (`CarrierEndpointTest` : 5, `OrderEventConsumerTest` : 1), `tracking-service` (`TrackingGrpcServiceTest` : 5).

### 🧪 Tests Manuels (Interface Web `http://localhost:3000`)
1. **Client (`Client · Ahmed` ou `Client · Hela`) :** crée une commande (`New order`), saisit le téléphone du destinataire, choisit le livreur (ex: `livreur.karim`), confirme le devis (**SOAP** + **gRPC** + **Kafka**), ou annule avant transit (`Annuler la commande`).
2. **Livreur (`Livreur · Karim` vs `Livreur · Mohamed`) :** chaque livreur ne voit **que ses propres colis assignés**. Dans *Driver console*, met à jour le trajet (`In transit`), livre (`Delivered`), ou signale un retard avec nouvelle date (`Failed / Delay`).
3. **Administrateur (`erij.admin`) :** supervise toutes les commandes, livreurs et statistiques en **lecture seule**.
4. **Public (`/track`) :** suit n'importe quelle référence `PF-2026-XXXXX` sur la carte sans connexion.

### 🔧 Tests Manuels CLI (`curl` & `grpcurl`)
```cmd
:: 1. Vérifier que la Gateway protège les routes (401 Unauthorized)
curl -i http://localhost:8090/api/v1/orders

:: 2. Obtenir un JWT Token
curl -X POST http://localhost:8090/api/auth/token -H "Content-Type: application/json" -d "{\"username\":\"client.ahmed\",\"password\":\"password123\",\"role\":\"CLIENT\"}"

:: 3. Tester le Streaming gRPC en direct via Docker
docker run --rm fullstorydev/grpcurl -plaintext -d "{\"parcel_id\": \"PF-2026-00001\"}" host.docker.internal:9090 tracking.TrackingService/StreamPositions
```

---

## 8. Documentation Complémentaire (`docs/`)
- [`docs/GUIDE_FINAL_COMPLET_PARCELFLOW.md`](docs/GUIDE_FINAL_COMPLET_PARCELFLOW.md) — Résumé détaillé Sprints, Ports & Soutenance
- [`docs/EXPLICATION_APPELS_REELS_ET_GRPC_NEW_VERSION.md`](docs/EXPLICATION_APPELS_REELS_ET_GRPC_NEW_VERSION.md) — Explication des appels réels SOAP/gRPC & Streaming
- [`docs/ARCHITECTURE_GLOBALE.md`](docs/ARCHITECTURE_GLOBALE.md) — Choix d'architecture SOA & FAQ Jury
- [`BACKLOG.md`](BACKLOG.md) — Product Backlog & User Stories (53 SP)
