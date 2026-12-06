import axios from 'axios';
import { config } from '../config/env';

/**
 * Normalised error thrown by every API call.
 *
 * The order-service answers errors as RFC 7807 ProblemDetail
 * (application/problem+json) – see GlobalExceptionHandler.java:
 *   { type, title, status, detail, instance, timestamp, faultCode?, service? }
 */
export class ApiError extends Error {
  constructor({ status, title, detail, faultCode, service, fieldErrors, isNetworkError, raw }) {
    super(detail || title || 'Request failed');
    this.name = 'ApiError';
    this.status = status ?? 0;
    this.title = title || '';
    this.detail = detail || '';
    this.faultCode = faultCode || null;
    this.service = service || null;
    this.fieldErrors = fieldErrors || {};
    this.isNetworkError = Boolean(isNetworkError);
    this.raw = raw;
  }
}

/**
 * Bean-validation errors arrive as ONE string: "field : message, field : message".
 * This turns it into { field: message } so forms can show them next to inputs.
 */
export function parseValidationDetail(detail) {
  const result = {};
  if (!detail) return result;
  const pattern = /(\w+) : (.*?)(?=, \w+ : |$)/g;
  let match;
  while ((match = pattern.exec(detail)) !== null) {
    result[match[1]] = match[2];
  }
  return result;
}

function toApiError(error) {
  if (error instanceof ApiError) return error;

  if (axios.isCancel(error)) {
    return new ApiError({ status: 0, title: 'Cancelled', detail: 'Request cancelled', raw: error });
  }

  const response = error.response;
  if (!response) {
    const timedOut = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
    return new ApiError({
      status: 0,
      isNetworkError: true,
      title: timedOut ? 'Request timed out' : 'Network error',
      detail: timedOut
        ? 'The server took too long to answer.'
        : 'Cannot reach the ParcelFlow API Gateway. Is the backend running on port 8090?',
      raw: error,
    });
  }

  const data = response.data && typeof response.data === 'object' ? response.data : {};
  const status = response.status;
  const title = data.title || data.error || response.statusText || `HTTP ${status}`;
  const detail = data.detail || data.message || '';
  const isValidation = status === 400 && /validation/i.test(data.title || '');

  return new ApiError({
    status,
    title,
    detail,
    faultCode: data.faultCode,
    service: data.service,
    fieldErrors: isValidation ? parseValidationDetail(detail) : {},
    raw: data,
  });
}

/** Single axios instance used by every service module. */
export const apiClient = axios.create({
  baseURL: config.apiBaseUrl,
  timeout: config.apiTimeoutMs,
  headers: { Accept: 'application/json, application/problem+json' },
});

apiClient.interceptors.request.use((reqConfig) => {
  try {
    const raw = localStorage.getItem('parcelflow_auth');
    if (raw) {
      const { token } = JSON.parse(raw);
      if (token) {
        reqConfig.headers.Authorization = `Bearer ${token}`;
      }
    }
  } catch {
    // Ignore storage parse errors
  }
  return reqConfig;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && !error?.config?.url?.includes('/api/auth/')) {
      localStorage.removeItem('parcelflow_auth');
      window.dispatchEvent(new Event('parcelflow:unauthorized'));
    }
    return Promise.reject(toApiError(error));
  },
);
