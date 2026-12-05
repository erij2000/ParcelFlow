const currency = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' });
const weight = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 });
const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const dateOnly = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** Shipping prices come back in EUR (carrier.xsd: currency fixed="EUR"). */
export const formatPrice = (value) =>
  value === null || value === undefined || value === '' ? '—' : currency.format(Number(value));

export const formatWeight = (value) =>
  value === null || value === undefined ? '—' : `${weight.format(Number(value))} kg`;

/**
 * Order timestamps are java LocalDateTime without a zone ("2026-12-03T11:20:45.123").
 * JavaScript parses such strings as local time, which matches the server when both run locally.
 */
export const parseDate = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const d = typeof value === 'number' ? new Date(value) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const formatDateTime = (value) => {
  const d = parseDate(value);
  return d ? dateTime.format(d) : '—';
};

export const formatDate = (value) => {
  const d = parseDate(value);
  return d ? dateOnly.format(d) : '—';
};

export const formatRelative = (value) => {
  const d = parseDate(value);
  if (!d) return '';
  const seconds = Math.round((d.getTime() - Date.now()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return relative.format(seconds, 'second');
  if (abs < 3600) return relative.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), 'hour');
  return relative.format(Math.round(seconds / 86400), 'day');
};

export const formatCoords = (lat, lng) =>
  `${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`;

export const formatDays = (days) =>
  days === null || days === undefined ? '—' : `${days} day${Number(days) === 1 ? '' : 's'}`;

export const shortId = (id) => (id ? `${String(id).slice(0, 8)}…` : '—');
