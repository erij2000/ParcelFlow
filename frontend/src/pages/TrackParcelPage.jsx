import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Search, PackageSearch, CalendarClock, Scale, MapPinned, PackageX } from 'lucide-react';
import { useOrderByReference } from '../hooks/useOrders';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { Card, EmptyState, ErrorState, LoadingBlock, StatusBadge } from '../components/ui';
import OrderLifecycle from '../components/orders/OrderLifecycle';
import TrackingPanel from '../components/tracking/TrackingPanel';
import { hasTracking, isLive } from '../utils/orderStatus';
import { formatDate, formatDays, formatWeight } from '../utils/format';
import { isNotFound } from '../utils/errorMessages';

/**
 * Customer page: GET /api/v1/orders/tracking/{ref}, then the tracking history of
 * the returned order id (GET /api/v1/orders/{id}/tracking/history).
 */
function TrackSearch({ initial }) {
  const navigate = useNavigate();
  const [input, setInput] = useState(initial || '');
  const submit = (e) => {
    e.preventDefault();
    const value = input.trim().toUpperCase();
    if (value) navigate(`/track/${encodeURIComponent(value)}`);
  };
  return (
    <form className="track-search" onSubmit={submit} role="search">
      <label htmlFor="track-ref" className="sr-only">Tracking reference</label>
      <Search size={20} aria-hidden="true" />
      <input
        id="track-ref"
        className="track-search__input"
        placeholder="PF-2026-00001"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
      <button className="btn btn--primary" type="submit" disabled={!input.trim()}>Track</button>
    </form>
  );
}

export default function TrackParcelPage() {
  const { ref } = useParams();
  useDocumentTitle(ref ? `Tracking ${ref}` : 'Track a parcel');
  const { data: order, isLoading, isError, error, refetch } = useOrderByReference(ref);

  return (
    <div className="track">
      <section className={`track-hero ${ref ? 'track-hero--compact' : ''}`}>
        {!ref && (
          <>
            <h1 className="track-hero__title">Where is my parcel?</h1>
            <p className="track-hero__text">Enter the tracking reference you received, for example PF-2026-00001.</p>
          </>
        )}
        <TrackSearch key={ref || ''} initial={ref} />
      </section>

      {ref && isLoading && <LoadingBlock label="Looking up your parcel…" />}

      {ref && isError && (
        isNotFound(error) ? (
          <Card>
            <EmptyState icon={PackageX} title="Reference not found">
              No parcel matches <strong className="mono">{ref}</strong>. Check the reference and try again.
            </EmptyState>
          </Card>
        ) : (
          <ErrorState error={error} title="Tracking is unavailable" onRetry={refetch} />
        )
      )}

      {order && (
        <div className="track-result">
          <Card>
            <div className="track-summary">
              <div>
                <p className="muted small">Tracking reference</p>
                <p className="mono-title">{order.trackingReference}</p>
              </div>
              <StatusBadge status={order.status} size="lg" />
            </div>
            <p className="route route--lg">
              {order.senderCity} <ArrowRight size={18} aria-label="to" /> {order.recipientCity}
            </p>
            <div className="track-facts">
              <span><CalendarClock size={16} aria-hidden="true" /> Sent {formatDate(order.createdAt)}</span>
              <span><PackageSearch size={16} aria-hidden="true" /> Standard · {formatDays(order.estimatedDays)}</span>
              <span><Scale size={16} aria-hidden="true" /> {formatWeight(order.weightKg)}</span>
            </div>
            <OrderLifecycle status={order.status} />
          </Card>

          <Card title="Journey" icon={MapPinned}>
            {hasTracking(order) ? (
              <TrackingPanel orderId={order.id} live={isLive(order)} destinationCity={order.recipientCity} showLastPosition={false} />
            ) : (
              <EmptyState icon={MapPinned} title="Not shipped yet">
                Tracking starts as soon as the carrier picks up your parcel.
              </EmptyState>
            )}
          </Card>
        </div>
      )}

      {!ref && (
        <div className="track-steps">
          <div><span className="track-steps__n">1</span> Order created and priced</div>
          <div><span className="track-steps__n">2</span> Carrier booked</div>
          <div><span className="track-steps__n">3</span> In transit</div>
          <div><span className="track-steps__n">4</span> Delivered</div>
        </div>
      )}
    </div>
  );
}
