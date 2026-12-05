import { Check, CircleDot, Ban, AlertTriangle } from 'lucide-react';
import { LIFECYCLE, STATUS_META, statusLabel } from '../../utils/orderStatus';

const STEP_HINTS = {
  PENDING: 'Order created and quoted',
  ASSIGNED_TO_CARRIER: 'Carrier booked',
  IN_TRANSIT: 'On the way',
  DELIVERED: 'Handed to recipient',
};

/** Horizontal stepper for the backend's main path; off-path statuses get a banner. */
export default function OrderLifecycle({ status }) {
  const index = LIFECYCLE.indexOf(status);
  const offPath = index === -1;

  return (
    <div className="lifecycle">
      <ol className="stepper" aria-label="Order progress">
        {LIFECYCLE.map((step, i) => {
          const done = !offPath && i < index;
          const current = !offPath && i === index;
          const finished = current && step === 'DELIVERED';
          const state = done || finished ? 'done' : current ? 'current' : 'todo';
          return (
            <li key={step} className={`stepper__step stepper__step--${state}`} aria-current={current ? 'step' : undefined}>
              <span className="stepper__marker">
                {done || finished ? <Check size={14} /> : current ? <CircleDot size={14} /> : i + 1}
              </span>
              <span className="stepper__text">
                <span className="stepper__label">{statusLabel(step)}</span>
                <span className="stepper__hint">{STEP_HINTS[step]}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {offPath && (
        <div className={`callout callout--${status === 'CONFIRMED' ? 'info' : 'warning'}`}>
          {status === 'CANCELLED' ? <Ban size={18} /> : <AlertTriangle size={18} />}
          <div>
            <strong>{statusLabel(status)}.</strong> {STATUS_META[status]?.description}
          </div>
        </div>
      )}
    </div>
  );
}
