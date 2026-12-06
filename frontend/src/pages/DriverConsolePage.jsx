import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, RefreshCw, Truck, Navigation, MapPinned, PackageSearch } from 'lucide-react';
import { useOrders } from '../hooks/useOrders';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { Card, EmptyState, ErrorState, PageHeader, Skeleton, Spinner, StatusBadge } from '../components/ui';
import PositionForm from '../components/tracking/PositionForm';
import TrackingPanel from '../components/tracking/TrackingPanel';
import { canRecordPosition } from '../utils/orderStatus';
import { formatWeight, parseDate } from '../utils/format';

/**
 * Driver / dispatcher view: shipments that accept positions
 * (ASSIGNED_TO_CARRIER or IN_TRANSIT) and a form to report where they are.
 */
export default function DriverConsolePage() {
  useDocumentTitle('Driver console');
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('order');
  const { data, isLoading, isError, error, refetch, isFetching } = useOrders();

  const active = useMemo(
    () =>
      (data || [])
        .filter(canRecordPosition)
        .sort((a, b) => (parseDate(b.updatedAt)?.getTime() || 0) - (parseDate(a.updatedAt)?.getTime() || 0)),
    [data],
  );
  const selected = active.find((o) => o.id === selectedId) || null;

  const select = (id) => setParams(id ? { order: id } : {}, { replace: true });

  return (
    <div className="page">
      <PageHeader
        title="Driver console"
        subtitle="Report where active parcels are. Each report updates tracking and the order status."
        actions={
          <button className="btn btn--ghost" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? <Spinner size={15} /> : <RefreshCw size={16} />} Refresh
          </button>
        }
      />

      {isError ? (
        <ErrorState error={error} title="Could not load shipments" onRetry={refetch} />
      ) : (
        <div className="driver-grid">
          <Card title={`Active shipments (${active.length})`} icon={Truck} padded={false}>
            {isLoading ? (
              <div className="card__body">
                {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} height={58} style={{ marginBottom: 8 }} />)}
              </div>
            ) : !active.length ? (
              <EmptyState icon={PackageSearch} title="No shipment on the road">
                Orders appear here once their carrier is booked. Confirm a pending order first.
              </EmptyState>
            ) : (
              <ul className="ship-list">
                {active.map((o) => (
                  <li key={o.id}>
                    <button
                      className={`ship ${selected?.id === o.id ? 'ship--active' : ''}`}
                      onClick={() => select(o.id)}
                      aria-pressed={selected?.id === o.id}
                    >
                      <span className="ship__top">
                        <span className="ref">{o.trackingReference}</span>
                        <StatusBadge status={o.status} size="sm" />
                      </span>
                      <span className="route small">
                        {o.senderCity} <ArrowRight size={12} aria-label="to" /> {o.recipientCity}
                      </span>
                      <span className="muted small">{o.recipientName} · {formatWeight(o.weightKg)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="driver-grid__main">
            {selected ? (
              <>
                <Card
                  title={`Report position · ${selected.trackingReference}`}
                  icon={Navigation}
                  actions={<Link to={`/orders/${selected.id}`} className="link-arrow">Order <ArrowRight size={15} /></Link>}
                >
                  <p className="muted small" style={{ marginBottom: '0.75rem' }}>
                    Destinataire : <strong>{selected.recipientName}</strong> ({selected.recipientCity})
                    {selected.recipientPhone && <> · Tél : <strong className="mono">{selected.recipientPhone}</strong></>}
                  </p>
                  <PositionForm
                    key={selected.id}
                    order={selected}
                    onRecorded={(updated) => {
                      if (!canRecordPosition(updated)) select(null);
                    }}
                  />
                </Card>
                <Card title="Tracking" icon={MapPinned}>
                  <TrackingPanel orderId={selected.id} live destinationCity={selected.recipientCity} />
                </Card>
              </>
            ) : (
              <Card>
                <EmptyState icon={Navigation} title="Select a shipment">
                  Pick a shipment on the left to record its current position.
                </EmptyState>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
