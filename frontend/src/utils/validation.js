/**
 * Client-side mirror of the backend rules so users get instant feedback.
 * The backend still validates everything; its 400/422 answers are shown too.
 *  - CreateOrderRequest.java (Bean Validation)
 *  - CarrierEndpoint.validateShipment (weight ≤ 1000 kg → else SOAP fault, HTTP 422)
 *  - PositionUpdateRequest.java
 */

const blank = (v) => v === undefined || v === null || String(v).trim() === '';

export const MAX_WEIGHT_KG = 1000;

export function validateOrder(values) {
  const errors = {};
  const required = {
    senderName: 'Sender name is required.',
    senderAddress: 'Sender address is required.',
    senderCity: 'Sender city is required.',
    recipientName: 'Recipient name is required.',
    recipientAddress: 'Recipient address is required.',
    recipientCity: 'Recipient city is required.',
    recipientPhone: 'Recipient phone number is required.',
    driverUsername: 'Please assign a driver.',
  };
  Object.entries(required).forEach(([field, message]) => {
    if (blank(values[field])) errors[field] = message;
  });
  if (!errors.senderName && values.senderName.trim().length > 100) {
    errors.senderName = 'At most 100 characters.';
  }
  if (!errors.recipientName && values.recipientName.trim().length > 100) {
    errors.recipientName = 'At most 100 characters.';
  }

  if (blank(values.weightKg)) {
    errors.weightKg = 'Weight is required.';
  } else {
    const w = Number(values.weightKg);
    if (!Number.isFinite(w) || w <= 0) errors.weightKg = 'Weight must be greater than 0.';
    else if (w > MAX_WEIGHT_KG) errors.weightKg = `The carrier accepts at most ${MAX_WEIGHT_KG} kg.`;
  }

  if (!blank(values.declaredValue)) {
    const v = Number(values.declaredValue);
    if (!Number.isFinite(v) || v < 0) errors.declaredValue = 'Declared value cannot be negative.';
  }
  return errors;
}

/** Builds the exact CreateOrderRequest body (trimmed strings, numbers, optional value omitted). */
export function toCreateOrderPayload(values) {
  const payload = {
    senderName: values.senderName.trim(),
    senderAddress: values.senderAddress.trim(),
    senderCity: values.senderCity.trim(),
    recipientName: values.recipientName.trim(),
    recipientAddress: values.recipientAddress.trim(),
    recipientCity: values.recipientCity.trim(),
    recipientPhone: values.recipientPhone.trim(),
    driverUsername: values.driverUsername.trim(),
    weightKg: Number(values.weightKg),
  };
  if (!blank(values.declaredValue)) payload.declaredValue = Number(values.declaredValue);
  return payload;
}

export function validatePosition(values) {
  const errors = {};
  const lat = Number(values.latitude);
  const lng = Number(values.longitude);
  if (blank(values.latitude) || !Number.isFinite(lat)) errors.latitude = 'Latitude is required.';
  else if (lat < -90 || lat > 90) errors.latitude = 'Between -90 and 90.';
  if (blank(values.longitude) || !Number.isFinite(lng)) errors.longitude = 'Longitude is required.';
  else if (lng < -180 || lng > 180) errors.longitude = 'Between -180 and 180.';
  if (blank(values.city)) errors.city = 'City is required.';
  if (!['IN_TRANSIT', 'DELIVERED', 'FAILED'].includes(values.status)) errors.status = 'Choose a status.';
  return errors;
}

/** Builds the exact PositionUpdateRequest body. */
export function toPositionPayload(values) {
  const payload = {
    latitude: Number(values.latitude),
    longitude: Number(values.longitude),
    city: values.city.trim(),
    status: values.status,
  };
  if (!blank(values.description)) payload.description = values.description.trim();
  return payload;
}
