import { apiClient } from './apiClient';
import { config } from '../config/env';

/**
 * Every endpoint exposed by OrderController (order-service), reached through
 * the API Gateway route /api/v1/orders/** (forwarded without rewriting).
 * Shapes follow OrderResponse, CreateOrderRequest, PositionUpdateRequest and
 * TrackingPositionResponse in order-service/src/main/java/.../dto.
 */
const base = config.ordersPath;
const enc = encodeURIComponent;

export const ordersApi = {
  /** GET /api/v1/orders → OrderResponse[] */
  list: (signal) => apiClient.get(base, { signal }).then((r) => r.data),

  /** GET /api/v1/orders/{id} → OrderResponse */
  get: (id, signal) => apiClient.get(`${base}/${enc(id)}`, { signal }).then((r) => r.data),

  /** GET /api/v1/orders/tracking/{ref} → OrderResponse (public lookup) */
  getByReference: (ref, signal) =>
    apiClient.get(`${base}/tracking/${enc(ref)}`, { signal }).then((r) => r.data),

  /** POST /api/v1/orders (CreateOrderRequest) → 201 OrderResponse; calls SOAP GetPrice */
  create: (payload) => apiClient.post(base, payload).then((r) => r.data),

  /** POST /api/v1/orders/{id}/confirm → OrderResponse; SOAP BookCarrier + gRPC RecordPosition */
  confirm: (id) => apiClient.post(`${base}/${enc(id)}/confirm`).then((r) => r.data),

  /** POST /api/v1/orders/{id}/cancel → OrderResponse (CANCELLED before IN_TRANSIT) */
  cancel: (id) => apiClient.post(`${base}/${enc(id)}/cancel`).then((r) => r.data),

  /** PATCH /api/v1/orders/{id}/status?status=X → OrderResponse (no transition rules server-side) */
  updateStatus: (id, status) =>
    apiClient.patch(`${base}/${enc(id)}/status`, null, { params: { status } }).then((r) => r.data),

  /** DELETE /api/v1/orders/{id} → 204 */
  remove: (id) => apiClient.delete(`${base}/${enc(id)}`).then(() => undefined),

  /** GET /api/v1/orders/{id}/tracking → TrackingPositionResponse (gRPC GetLastPosition) */
  lastPosition: (id, signal) =>
    apiClient.get(`${base}/${enc(id)}/tracking`, { signal }).then((r) => r.data),

  /** GET /api/v1/orders/{id}/tracking/history?limit=N → TrackingPositionResponse[] oldest first */
  history: (id, limit = 0, signal) =>
    apiClient
      .get(`${base}/${enc(id)}/tracking/history`, { params: { limit }, signal })
      .then((r) => r.data),

  /** POST /api/v1/orders/{id}/tracking/positions (PositionUpdateRequest) → OrderResponse */
  recordPosition: (id, payload) =>
    apiClient.post(`${base}/${enc(id)}/tracking/positions`, payload).then((r) => r.data),
};
