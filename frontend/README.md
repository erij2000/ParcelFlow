# ParcelFlow — React frontend

A React 19 + Vite web app for the ParcelFlow backend: operations dashboard, order management, carrier booking, a driver console for recording positions, and a public parcel-tracking page.

The backend in `../backend/` was **not modified** (its code, endpoints and logic are unchanged). The frontend talks only to the existing **API Gateway on port 8080**, which forwards `/api/v1/orders/**` to `order-service`.

---

## 1. What it does

| Page | Route | Backend endpoint(s) used |
| --- | --- | --- |
| Dashboard (KPIs, status breakdown, recent orders, busiest routes) | `/` | `GET /api/v1/orders` |
| Orders list (search, status filter, sort) | `/orders` | `GET /api/v1/orders` |
| New order (form + carrier quote) | `/orders/new` | `POST /api/v1/orders` |
| Order detail (lifecycle, confirm booking, record position, live tracking with map, admin status override, delete) | `/orders/:id` | `GET /api/v1/orders/{id}` · `POST /{id}/confirm` · `POST /{id}/tracking/positions` · `GET /{id}/tracking` · `GET /{id}/tracking/history` · `PATCH /{id}/status?status=` · `DELETE /{id}` |
| Driver console (active shipments, report positions) | `/driver` | `GET /api/v1/orders` · `POST /{id}/tracking/positions` · `GET /{id}/tracking` · `GET /{id}/tracking/history` |
| Public tracking (customer page) | `/track`, `/track/:ref` | `GET /api/v1/orders/tracking/{ref}` · `GET /{id}/tracking/history` |
| Gateway status indicator (top bar) | all pages | `GET /actuator/health` (gateway) |

All 10 REST endpoints of `OrderController` are used. Nothing is mocked: every screen shows live backend data.

### Order lifecycle as the backend implements it

```
PENDING ──confirm──▶ ASSIGNED_TO_CARRIER ──position IN_TRANSIT──▶ IN_TRANSIT ──position DELIVERED──▶ DELIVERED
   │                       (SOAP BookCarrier + first gRPC position)
   └─ CONFIRMED / FAILED / CANCELLED only through the admin "Override status" (PATCH /status)
```

The UI only offers actions the backend accepts in the current status: **Confirm** on `PENDING`, **Record position** on `ASSIGNED_TO_CARRIER` / `IN_TRANSIT`.

---

## 2. Tech stack and structure

React 19, Vite 8, React Router 7, Axios, TanStack Query 5 (server state, caching, polling), Leaflet + React Leaflet (map), lucide-react (icons), plain CSS with design tokens.

```
frontend/
├── index.html
├── vite.config.js          # dev proxy /api and /actuator -> gateway :8080
├── .env.example
├── public/favicon.svg
└── src/
    ├── main.jsx            # providers: React Query, Router, Toasts, Confirm dialog
    ├── App.jsx             # routes (lazy-loaded pages)
    ├── config/env.js       # environment variables
    ├── services/           # apiClient (axios + RFC 7807 error parsing), ordersApi, healthApi
    ├── hooks/              # useOrders (queries + mutations), useGatewayHealth, useDocumentTitle
    ├── context/            # ToastContext, ConfirmContext
    ├── layouts/            # AppLayout (sidebar + top bar), PublicLayout
    ├── components/
    │   ├── ui/             # badges, cards, stats, fields, empty/error/loading states
    │   ├── orders/         # OrdersTable, OrderLifecycle
    │   └── tracking/       # TrackingPanel, TrackingMap, TrackingTimeline, PositionForm
    ├── pages/              # Dashboard, Orders, CreateOrder, OrderDetail, DriverConsole, TrackParcel, NotFound
    ├── utils/              # statuses, formatting, validation, error messages, city presets
    └── styles/             # tokens.css, base.css, components.css, pages.css
```

**Authentication:** the backend has none (no login, users, roles or tokens), so the frontend has no login page and sends no credentials. "Operations", "Driver" and "Customer" are areas of the UI, not security roles.

**Errors:** the order-service answers errors as RFC 7807 `application/problem+json`. `apiClient.js` turns them into one `ApiError` shape. The UI keys its English messages off `status`, `faultCode` (carrier refusals, HTTP 422) and `service` (HTTP 503). Validation errors (400) are mapped back to the form fields.

---

## 3. Run it on Windows (PowerShell + VS Code)

### Prerequisites

| Tool | Version | Check with |
| --- | --- | --- |
| Docker Desktop (running, engine green) | recent | `docker --version` and `docker compose version` |
| Node.js | 20.19+ or 22.12+ (LTS 22 recommended) | `node -v` |
| npm | comes with Node | `npm -v` |
| Free ports | 8080–8083, 9090, 5433–5435 (backend), 5173 (frontend) | — |

The backend images are built inside Docker (Maven + JDK 17 are pulled automatically), so you do not need Java or Maven installed locally. The first build needs internet and takes about 3–5 minutes.

### Step 1 — Open a terminal in the project root

Run from: the project root, the folder containing `docker-compose.yml`, `backend\` and `frontend\`.

```powershell
cd C:\path\to\ParcelFlow
code .
```

`code .` opens the project in VS Code (optional). In VS Code, open a terminal with **Ctrl+`**; it starts in the project root.

### Step 2 — Create the backend environment file (first time only)

Run from: project root.

```powershell
Copy-Item .env.example .env
```

This copies the backend's own example settings (ports, DB users, passwords) to `.env`, which `docker compose` reads. Success: no output, and `.env` appears in the root folder.

### Step 3 — Start the backend (all services + 3 PostgreSQL databases)

Run from: project root.

```powershell
docker compose up --build -d
```

This builds the 4 Spring Boot services and starts 7 containers in the background, as described in the backend's own `README.md`. Success: the command ends with lines like `Container parcelflow-api-gateway Started`.

Wait until everything is healthy (about 1–2 minutes after the build):

```powershell
docker compose ps
```

Success: 7 containers, every one showing `(healthy)`. The gateway starts last, because it waits for the other services.

Check the gateway answers:

```powershell
Invoke-RestMethod http://localhost:8080/actuator/health
Invoke-RestMethod http://localhost:8080/api/v1/orders
```

Success: the first prints `status : UP`; the second prints nothing (an empty list) or your existing orders, with no error.

### Step 4 — Install frontend dependencies (first time only)

Run from: `frontend\`.

```powershell
cd frontend
npm install
```

This downloads React, Vite and the other libraries listed in `package.json` into `node_modules\`. Success: ends with `added N packages` and `found 0 vulnerabilities`.

### Step 5 — Create the frontend environment file (first time only)

Run from: `frontend\`.

```powershell
Copy-Item .env.example .env
```

The defaults work as-is: requests go to `/api/...` and the Vite dev server forwards them to `http://localhost:8080`, so the browser makes no cross-origin call.

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_API_BASE_URL` | *(empty)* | Gateway origin for the browser. Empty = use the dev proxy. |
| `VITE_PROXY_TARGET` | `http://localhost:8080` | Where the dev/preview server forwards `/api` and `/actuator`. |
| `VITE_TRACKING_POLL_MS` | `8000` | Live-tracking refresh interval. |
| `VITE_API_TIMEOUT_MS` | `15000` | Browser request timeout. |

### Step 6 — Start the frontend

Run from: `frontend\`.

```powershell
npm run dev
```

Success:

```
  VITE v8.x  ready in ... ms
  ➜  Local:   http://localhost:5173/
```

Keep this terminal open (press **Ctrl+C** to stop).

### Step 7 — Open the app

Open **http://localhost:5173** in your browser.

- Operations console: `http://localhost:5173/`
- Public tracking page: `http://localhost:5173/track`

### Step 8 (optional) — Lint and production build

Run from: `frontend\`.

```powershell
npm run lint
npm run build
npm run preview
```

`lint` checks the code (two warnings about fast refresh in the context files are expected and harmless). `build` writes an optimised bundle to `dist\` and should end with `✓ built in ...`. `preview` serves that bundle on **http://localhost:4173**, with the same proxy to the gateway.

The backend's own tests run with Maven, which needs Java 17 and Maven installed locally: `mvn test` from `backend\`. The project's Docker build skips them.

### Stopping everything

```powershell
# in the frontend terminal
Ctrl+C
# from the project root
docker compose down        # stops containers, keeps database data
docker compose down -v     # stops containers AND deletes all orders/positions
```

---

## 4. Ports

| What | Port | URL |
| --- | --- | --- |
| **Frontend (Vite dev server)** | 5173 | http://localhost:5173 |
| Frontend production preview | 4173 | http://localhost:4173 |
| **API Gateway (the only one the frontend calls)** | 8080 | http://localhost:8080/api/v1/orders |
| order-service (Swagger UI) | 8081 | http://localhost:8081/swagger-ui.html |
| carrier-service (SOAP, WSDL) | 8082 | http://localhost:8082/ws/carrier.wsdl |
| tracking-service (HTTP / gRPC) | 8083 / 9090 | http://localhost:8083/actuator/health |
| PostgreSQL order / carrier / tracking | 5433 / 5434 / 5435 | — |

---

## 5. Check the frontend is talking to the backend

1. The top bar shows a green dot and **Gateway online**. A red dot means the gateway on port 8080 is not reachable.
2. Go to **New order**, fill in, for example, Sousse → Marseille, 2.5 kg, and submit. You should land on the order page with a carrier quote of **€10.75**, 4 days, and status **Pending**. The price is computed by the carrier-service over SOAP: 5.00 + 1.50 × 2.5 kg + 2.00 for different cities.
3. Click **Confirm & book carrier**. The status becomes **Carrier assigned**, the Carrier card shows `CARRIER-001` and a booking ID, and Tracking shows a first position at Sousse. These come from the SOAP booking and a gRPC call to the tracking service.
4. Record a position (Quick pick → Tunis → **Record position**). The status becomes **In transit** and the history shows 2 points.
5. Open DevTools (**F12**) → **Network**, filter `api/v1`. Requests go to `localhost:5173/api/v1/orders...` and return 200/201. The proxy forwards them to port 8080.
6. Cross-check in Swagger: http://localhost:8081/swagger-ui.html → `GET /api/v1/orders` lists the same orders.

From PowerShell, through the frontend proxy:

```powershell
Invoke-RestMethod http://localhost:5173/api/v1/orders | Format-Table trackingReference, status, shippingPrice
```

---

## 6. Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `npm : File ...\npm.ps1 cannot be loaded because running scripts is disabled` | PowerShell execution policy. Run once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or use `npm.cmd install` / `npm.cmd run dev`. |
| `npm install` fails with an engine or syntax error | Node too old. Install Node 22 LTS from nodejs.org, reopen the terminal, check `node -v`. |
| Red **Gateway unreachable** dot, or "Cannot reach the ParcelFlow API Gateway" | The backend is not running or still starting. Run `docker compose ps` from the root and wait for `(healthy)`. Check `docker compose logs -f api-gateway`. |
| `Port 5173 is in use` | Another Vite app is running. Stop it, or run `npm run dev -- --port 5174`. |
| `docker compose up` fails: port is already allocated (8080, 5433…) | Another program uses that port. Stop it, or change the port in the root `.env`. |
| `docker compose up` cannot find `.env` values / empty `${...}` warnings | Step 2 was skipped. Run `Copy-Item .env.example .env` in the root. |
| "The carrier service is unavailable" (503) when creating or confirming | carrier-service is down or restarting: `docker compose logs -f carrier-service`, `docker compose restart carrier-service`. |
| "The tracking service is unavailable" (503) on tracking | tracking-service is down: `docker compose logs -f tracking-service`. An order confirmed while tracking was down has no position; record one to start tracking. |
| "The carrier accepts parcels up to 1000 kg" (422) | Carrier business rule (`WEIGHT_LIMIT_EXCEEDED`). The form also blocks it before sending. |
| "Not allowed in the current state" (409) | Confirm works only on Pending; positions only on Carrier assigned / In transit. Refresh the page; someone may have changed the status. |
| Map is grey, but markers and route are drawn | Map tiles come from openstreetmap.org and need internet. Tracking data still displays. |
| A city appears at 0, 0 on the map after confirmation | The backend only knows 15 cities (`CityCoordinates.java`); others get (0, 0). The create form warns about this. |
| Times look shifted | Order times are server-local without a timezone; tracking times are epoch ms. Run the backend and browser in the same timezone. |
| Changes in `.env` not applied | Restart `npm run dev`. Vite reads `.env` at start-up. |

---

## 7. Backend limitations handled on the frontend side

These come from the existing backend, which was left unchanged:

- **No authentication or roles.** The UI has no login; anyone who can reach port 8080 can use every action, including delete.
- **No real-time push to browsers.** `StreamPositions` is gRPC-only, so live tracking polls the REST endpoints every 8 s while a parcel is moving.
- **No quote-only endpoint, and the carrier type is fixed to STANDARD.** The price appears after the order is created (status Pending). It is booked only when you confirm.
- **Addresses and declared value are stored but not returned.** The detail page shows names and cities only.
- **No edit endpoint.** Orders cannot be edited after creation, except their status.
- **No paging, sorting or filtering on `GET /orders`.** Done in the browser.
- **`PATCH /status` has no transition rules.** The UI asks for confirmation and warns; setting a Pending order to another status makes it impossible to book.
- **`DELETE` works in any status** and does not cancel the carrier booking or remove tracking history. The UI says so in the confirmation dialog.
- **Two meanings of 404 on tracking endpoints** ("order not found" vs "no position yet"). The UI loads the order first, then treats a tracking 404 as "no tracking data yet".
- **Gateway routes `/api/carrier/**` and `/api/tracking/**` return 404** (they strip only `/api`). The frontend does not use them.
