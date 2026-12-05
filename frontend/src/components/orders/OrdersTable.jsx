import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { StatusBadge } from '../ui';
import { formatDateTime, formatPrice, formatWeight } from '../../utils/format';

/** Table on wide screens, stacked cards on narrow screens (same markup, CSS switches). */
export default function OrdersTable({ orders, compact = false }) {
  const navigate = useNavigate();

  return (
    <div className="table-wrap">
      <table className={`table table--orders ${compact ? 'table--compact' : ''}`}>
        <thead>
          <tr>
            <th scope="col">Reference</th>
            <th scope="col">Status</th>
            <th scope="col">Route</th>
            <th scope="col">Recipient</th>
            {!compact && <th scope="col" className="num">Weight</th>}
            <th scope="col" className="num">Price</th>
            {!compact && <th scope="col">Created</th>}
            <th scope="col"><span className="sr-only">Open</span></th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} className="table__row--link" onClick={() => navigate(`/orders/${o.id}`)}>
              <td data-label="Reference">
                <Link to={`/orders/${o.id}`} className="ref" onClick={(e) => e.stopPropagation()}>
                  {o.trackingReference}
                </Link>
              </td>
              <td data-label="Status"><StatusBadge status={o.status} size="sm" /></td>
              <td data-label="Route">
                <span className="route">
                  {o.senderCity} <ArrowRight size={13} aria-label="to" /> {o.recipientCity}
                </span>
              </td>
              <td data-label="Recipient">{o.recipientName}</td>
              {!compact && <td data-label="Weight" className="num">{formatWeight(o.weightKg)}</td>}
              <td data-label="Price" className="num strong">{formatPrice(o.shippingPrice)}</td>
              {!compact && <td data-label="Created" className="muted">{formatDateTime(o.createdAt)}</td>}
              <td className="table__chevron"><ChevronRight size={18} aria-hidden="true" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
