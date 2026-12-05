/**
 * Turns an ApiError into a short English message. Keys off status, faultCode and
 * service rather than the backend's French text, which is kept as a detail.
 */

/** Business fault codes raised by carrier-service (CarrierEndpoint.java). */
export const CARRIER_FAULTS = {
  MISSING_ORIGIN: 'The carrier needs an origin city.',
  MISSING_DESTINATION: 'The carrier needs a destination city.',
  INVALID_WEIGHT: 'The weight must be greater than 0 kg.',
  WEIGHT_LIMIT_EXCEEDED: 'The carrier accepts parcels up to 1000 kg.',
  MISSING_CARRIER_TYPE: 'The carrier needs a transport type.',
  MISSING_ORDER_ID: 'The carrier needs an order identifier to book.',
  CARRIER_FAULT: 'The carrier refused the request.',
};

const SERVICE_NAMES = {
  'carrier-service': 'The carrier service',
  'tracking-service': 'The tracking service',
};

export function describeError(error, fallback = 'Something went wrong.') {
  if (!error) return fallback;
  if (error.isNetworkError) return error.detail || 'Cannot reach the server.';

  switch (error.status) {
    case 400:
      return error.fieldErrors && Object.keys(error.fieldErrors).length
        ? 'Some fields are invalid. Check the highlighted inputs.'
        : `The request was rejected: ${error.detail || 'invalid data.'}`;
    case 404:
      return error.detail || 'Not found.';
    case 409:
      return `Not allowed in the current state. ${error.detail || ''}`.trim();
    case 422:
      return CARRIER_FAULTS[error.faultCode] || `Carrier refusal: ${error.detail}`;
    case 503:
      return `${SERVICE_NAMES[error.service] || 'A backend service'} is unavailable. Try again in a moment.`;
    case 500:
      return 'The server hit an internal error.';
    default:
      return error.detail || error.title || fallback;
  }
}

/** True for 404s, used to show "no tracking yet" empty states. */
export const isNotFound = (error) => error?.status === 404;
