import { MapPin, Truck, PackageCheck, Navigation } from 'lucide-react';
import { formatCoords, formatDateTime, formatRelative } from '../../utils/format';
import { positionStatusLabel } from '../../utils/orderStatus';

const ICON = { DELIVERED: PackageCheck, IN_TRANSIT: Truck, ASSIGNED_TO_CARRIER: Navigation };

/** History from GET /{id}/tracking/history, shown newest first. */
export default function TrackingTimeline({ positions }) {
  const items = [...positions].reverse();
  return (
    <ol className="timeline">
      {items.map((p, i) => {
        const Icon = ICON[p.status] || MapPin;
        const latest = i === 0;
        return (
          <li key={`${p.timestamp}-${i}`} className={`timeline__item ${latest ? 'timeline__item--latest' : ''}`}>
            <span className="timeline__icon">
              <Icon size={16} aria-hidden="true" />
            </span>
            <div className="timeline__content">
              <div className="timeline__head">
                <span className="timeline__city">{p.city}</span>
                <span className={`chip chip--${p.status === 'DELIVERED' ? 'green' : latest ? 'accent' : 'plain'}`}>
                  {positionStatusLabel(p.status)}
                </span>
              </div>
              {p.description && <p className="timeline__desc">{p.description}</p>}
              <p className="timeline__meta">
                <time dateTime={new Date(p.timestamp).toISOString()} title={formatDateTime(p.timestamp)}>
                  {formatDateTime(p.timestamp)}
                </time>
                <span aria-hidden="true"> · </span>
                <span>{formatRelative(p.timestamp)}</span>
                <span aria-hidden="true"> · </span>
                <span className="mono">{formatCoords(p.latitude, p.longitude)}</span>
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
