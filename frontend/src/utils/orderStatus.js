/**
 * OrderStatus enum (order-service/model/OrderStatus.java) with UI metadata.
 *
 * Real flow driven by the backend:
 *   PENDING --confirm--> ASSIGNED_TO_CARRIER --position--> IN_TRANSIT --position--> DELIVERED
 * CONFIRMED, FAILED and CANCELLED are reachable only through PATCH /status.
 */
export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'ASSIGNED_TO_CARRIER',
  'IN_TRANSIT',
  'DELIVERED',
  'FAILED',
  'CANCELLED',
];

export const STATUS_META = {
  PENDING: {
    label: 'Pending',
    tone: 'amber',
    description: 'Quoted by the carrier, waiting for confirmation.',
  },
  CONFIRMED: {
    label: 'Confirmed',
    tone: 'indigo',
    description: 'Marked confirmed manually. The booking flow only confirms PENDING orders.',
  },
  ASSIGNED_TO_CARRIER: {
    label: 'Carrier assigned',
    tone: 'blue',
    description: 'Carrier booked, tracking started at the sender city.',
  },
  IN_TRANSIT: {
    label: 'In transit',
    tone: 'violet',
    description: 'The parcel is moving.',
  },
  DELIVERED: {
    label: 'Delivered',
    tone: 'green',
    description: 'Delivered to the recipient.',
  },
  FAILED: {
    label: 'Failed',
    tone: 'red',
    description: 'Delivery failed.',
  },
  CANCELLED: {
    label: 'Cancelled',
    tone: 'gray',
    description: 'Order cancelled.',
  },
};

export const statusLabel = (status) => STATUS_META[status]?.label || status || 'Unknown';
export const statusTone = (status) => STATUS_META[status]?.tone || 'gray';

/** Main path shown in the lifecycle stepper. */
export const LIFECYCLE = ['PENDING', 'ASSIGNED_TO_CARRIER', 'IN_TRANSIT', 'DELIVERED'];

/** Only PENDING orders can be confirmed (OrderService.confirmOrder → else 409). */
export const canConfirm = (order) => order?.status === 'PENDING';

/** Client can cancel an order before it enters IN_TRANSIT or DELIVERED. */
export const canCancel = (order) =>
  order?.status === 'PENDING' || order?.status === 'CONFIRMED' || order?.status === 'ASSIGNED_TO_CARRIER';

/** Positions are accepted only in these states (OrderService.recordTrackingPosition → else 409). */
export const canRecordPosition = (order) =>
  order?.status === 'ASSIGNED_TO_CARRIER' || order?.status === 'IN_TRANSIT';

/** States in which tracking data may exist and is worth loading. */
export const hasTracking = (order) => Boolean(order) && order.status !== 'PENDING';

/** States where the parcel is still moving, so tracking is polled. */
export const isLive = (order) => canRecordPosition(order);

/** Statuses accepted by PositionUpdateRequest (@Pattern IN_TRANSIT|DELIVERED|FAILED). */
export const POSITION_STATUSES = ['IN_TRANSIT', 'DELIVERED', 'FAILED'];

/** Labels for the status strings stored with tracking positions. */
export const positionStatusLabel = (status) => STATUS_META[status]?.label || status;
