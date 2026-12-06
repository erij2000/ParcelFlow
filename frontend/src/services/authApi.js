import { apiClient } from './apiClient';

/**
 * Auth API on the API Gateway (POST /api/auth/token).
 */
export const authApi = {
  login: ({ username, password, role }) =>
    apiClient.post('/api/auth/token', { username, password, role }).then((r) => r.data),
};
