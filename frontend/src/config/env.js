// Centralised runtime configuration, read from Vite environment variables.
// See .env.example for the meaning of each variable.

const trimSlash = (value) => (value || '').replace(/\/+$/, '');

const toNumber = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export const config = {
  /** Gateway origin; empty = same origin (Vite proxy in development). */
  apiBaseUrl: trimSlash(import.meta.env.VITE_API_BASE_URL),
  /** Prefix of every order-service route, as declared in OrderController. */
  ordersPath: '/api/v1/orders',
  trackingPollMs: toNumber(import.meta.env.VITE_TRACKING_POLL_MS, 8000),
  apiTimeoutMs: toNumber(import.meta.env.VITE_API_TIMEOUT_MS, 15000),
};
