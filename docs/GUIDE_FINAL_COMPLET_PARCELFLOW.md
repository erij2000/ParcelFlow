# 📘 ParcelFlow — Guide Final Complet : Sprints, Frontend, Architecture, Ports & Installation
**Mini-projet Architecture SOA et Services Web (2026) — Dr. Ing. Ghada Feki**  
**Équipe :** Erij Kacem · Wiem Ghars · Malek Beltaief · Yessine Elfaires  
**Dépôt GitHub :** [github.com/erij2000/ParcelFlow](https://github.com/erij2000/ParcelFlow)

---

## 1. Vision Globale : Métier & Technique

### 🎯 Problème Métier
**ParcelFlow** est une plateforme cloud-native de **gestion et suivi de livraison de colis en temps réel**. Elle orchestre le cycle complet d'un envoi :
1. **Création & Devis (`PENDING`)** : un **Client** saisit une commande et obtient un devis tarifaire calculé par le transporteur partenaire.
2. **Confirmation & Réservation (`ASSIGNED_TO_CARRIER`)** : le client confirme ; la plateforme réserve le transporteur et initialise le premier point GPS.
3. **Acheminement & Suivi Live (`IN_TRANSIT` ➔ `DELIVERED`)** : un **Livreur** met à jour les coordonnées GPS au fil des étapes ; le client suit le trajet sur une carte interactive en temps réel.

### 🏛️ Architecture Technique Polyglotte (10 Conteneurs Docker)
```
  👤 Navigateur (Client / Livreur / Public)
         │
         ▼  http://localhost:3000
┌─────────────────────────────────────────┐
│   FRONTEND (React 19 + Vite + Nginx)    │  Proxy /api/** & /actuator/**
└────────────────────┬────────────────────┘
                     │
                     ▼  http://api-gateway:8090
┌─────────────────────────────────────────┐
│        API GATEWAY (:8090)              │  Spring Cloud Gateway (WebFlux/Netty)
│  • Authentification JWT + RBAC          │  POST /api/auth/token
│  • Circuit Breaker + Fallback 503       │
└───┬────────────────┬────────────────┬───┘
    │                │                │
    ▼ :8081          ▼ :8082          ▼ :8083 / :9090
┌─────────┐      ┌─────────┐      ┌──────────┐
│  ORDER  │ SOAP │ CARRIER │      │ TRACKING │
│  REST   ├─────►│  SOAP   │      │   gRPC   │
│ OpenAPI │      │WSDL/XSD │      │ Protobuf │
│         ├──────┼─────────┼─────►│Streaming │
└────┬────┘      └────▲────┘      └────┬─────┘
     │ Kafka Pub      │ Kafka Sub      │
     ▼                │                │
┌─────────────────────┴───┐            │
│   APACHE KAFKA (:9092)  │            │
│   (Mode KRaft, Async)   │            │
└─────────────────────────┘            │
     │                │                │
┌────▼────┐      ┌────▼────┐      ┌────▼─────┐
│order-db │      │carrier- │      │tracking- │
│ (:5433) │      │db(:5434)│      │db (:5435)│
└─────────┘      └─────────┘      └──────────┘

   📊 Observabilité : Zipkin (:9411) — OpenTelemetry + Micrometer
```

---

## 2. Tableau Récapitulatif des Sprints Réalisés

| Sprint | Objectifs & Réalisations | Responsables | Statut |
|:---|:---|:---|:---:|
| **Sprint 0** | Dépôt GitHub, GitFlow (`main`, `develop`, `feature/*`), Backlog (53 SP), README | Tous | ✅ |
| **Sprint 1** | 4 microservices Spring Boot 3.3.5, 3 BDD PostgreSQL isolées, API Gateway réactive, OpenAPI/Swagger, XSD/WSDL Contract-First, `.proto` gRPC | Wiem, Yessine, Malek, Erij | ✅ |
| **Sprint 2** | Appels réels inter-services : REST ➔ SOAP (`WebServiceTemplate`) + REST ➔ gRPC (`TrackingGrpcClient` avec deadline 2s), `TrackingGrpcService` complet (unaire + Server Streaming), Kafka KRaft (`OrderEventPublisher` / `OrderEventConsumer`), Frontend React + Leaflet | Yessine, Malek, Erij, Wiem | ✅ |
| **Sprint 3 & Bonus** | Resilience4j (`@Retry` + `@CircuitBreaker` + `getPriceFallback` + Fallback Gateway 503), Sécurité JWT + RBAC (`CLIENT` / `LIVREUR` / `ADMIN`) sur Gateway et Frontend, OpenTelemetry + Zipkin, Frontend dockerisé (Nginx), 45 tests automatisés | Tous | ✅ |

---

## 3. Ce que le Frontend met en valeur (et cohérence Back / Front)

| Fonctionnalité Frontend | Cohérence Backend |
|:---|:---|
| **Login JWT (`/login`) + Boutons Démo 1-clic** | Appelle `POST /api/auth/token` sur `api-gateway:8090`, stocke le Bearer JWT et l'envoie dans chaque requête Axios (`Authorization: Bearer ...`). |
| **Séparation des Acteurs (RBAC)** | • **`CLIENT`** : Dashboard, liste, création (`POST /api/v1/orders`), confirmation (`POST /confirm`).<br>• **`LIVREUR`** : Console Chauffeur (`/driver`) et formulaire GPS (`POST /tracking/positions`).<br>• **`ADMIN`** : Accès complet + Administration (override statut / suppression).<br>• **Public (`/track/:ref`)** : accessible sans connexion (routes `GET /tracking/**` publiques sur la Gateway). |
| **Cycle de vie dynamique (`OrderLifecycle`)** | Affiche le stepper `PENDING ➔ ASSIGNED_TO_CARRIER ➔ IN_TRANSIT ➔ DELIVERED`, et adapte les actions disponibles selon le statut exact du backend (ex: `Confirm` uniquement si `PENDING`, `PositionForm` uniquement si `ASSIGNED_TO_CARRIER` ou `IN_TRANSIT`, bannière verte si `DELIVERED`). |
| **Suivi GPS & Carte Interactive** | Carte **OpenStreetMap / Leaflet** (`TrackingMap.jsx`) traçant l'itinéraire complet + marqueurs + timeline chronologique (`TrackingTimeline.jsx`) alimentés par gRPC via `GET /tracking/history`, avec rafraîchissement live automatique toutes les 8 s tant que le colis roule. |
| **Vitrine SOA sur le Dashboard** | Panneau *Architecture SOA & Protocoles actifs* présentant en un coup d'œil les 6 briques (`:8090` Gateway, REST, SOAP, gRPC, Kafka, Zipkin). |

---

## 4. Annuaire Complet des Ports & URLs

| Service / Conteneur | Port Hôte | URL / Accès | Rôle |
|:---|:---:|:---|:---|
| **Frontend React (Nginx)** | **`3000`** | `http://localhost:3000` | Interface utilisateur complète (ou `:5173` en dev Vite) |
| **API Gateway** | **`8090`** | `http://localhost:8090/actuator/health` | Point d'entrée unique, JWT RBAC, Circuit Breaker |
| **Order Service (REST)** | **`8081`** | `http://localhost:8081/swagger-ui.html` | API REST OpenAPI 3 / Swagger & Orchestrateur |
| **Carrier Service (SOAP)** | **`8082`** | `http://localhost:8082/ws/carrier.wsdl` | Service SOAP Contract-First & Consommateur Kafka |
| **Tracking Service (HTTP)** | **`8083`** | `http://localhost:8083/actuator/health` | Endpoints Actuator & supervision |
| **Tracking Service (gRPC)** | **`9090`** | `localhost:9090` (`grpcurl`) | Serveur gRPC HTTP/2 (unaire + Server Streaming) |
| **Apache Kafka** | **`9092`** | `kafka:9092` (interne Docker) | Broker asynchrone (`parcelflow.orders.events`) |
| **Zipkin (OpenTelemetry)** | **`9411`** | `http://localhost:9411` | Interface visuelle des traces distribuées |
| **PostgreSQL `orderdb`** | **`5433`** | `localhost:5433` | Base isolée Order Service |
| **PostgreSQL `carrierdb`** | **`5434`** | `localhost:5434` | Base isolée Carrier Service |
| **PostgreSQL `trackingdb`** | **`5435`** | `localhost:5435` | Base isolée Tracking Service |

---

## 5. Guide d'Installation & Lancement pour tes Collègues (Wiem, Malek, Yessine)

### Prérequis à installer sur chaque PC :
1. **Docker Desktop** (obligatoire pour lancer tout le système en 1 commande).
2. **Git** (pour cloner et travailler sur les branches).
3. *(Optionnel pour dev local sans Docker)* : **Java 17+**, **Maven 3.9+**, **Node.js 20+ / 22+**.

### Étape 1 : Récupérer le projet
```bash
git clone https://github.com/erij2000/ParcelFlow.git
cd ParcelFlow
git checkout feature/new-version
```

### Étape 2 : Préparer le fichier `.env`
*(Sous Linux/Mac : `cp .env.example .env` — Sous Windows PowerShell : `Copy-Item .env.example .env`)*

### Étape 3 : Lancer tout le système (Backend + Frontend + BDD + Kafka + Zipkin)
```bash
docker compose up --build -d
docker compose ps
```
> Attendez ~1-2 minutes que tous les conteneurs passent à `(healthy)` / `running`.  
> Ouvrez ensuite **`http://localhost:3000`** dans le navigateur !

### *(Optionnel)* Lancer uniquement le Frontend en mode dev local :
```bash
cd frontend
npm ci
npm run dev
```
*(Accessible sur `http://localhost:5173`, redirige automatiquement `/api` vers `http://localhost:8090`.)*

---

## 6. Lancer les Tests Automatisés

À la racine du projet (aucun Docker requis pour les tests unitaires/intégration Maven) :
* **Windows CMD :** `run-all-tests.bat`
* **PowerShell :** `.\run-all-tests.ps1`
* **Frontend (lint + build) :** `cd frontend && npm ci && npm run lint && npm run build`
