import { apiClient } from './apiClient';

/**
 * GET /actuator/health on the API Gateway (exposed in api-gateway/application.yml).
 * It reports the gateway itself only; it does not prove order-service is up.
 */
export const healthApi = {
  gateway: (signal) => apiClient.get('/actuator/health', { signal, timeout: 5000 }).then((r) => r.data),
};
