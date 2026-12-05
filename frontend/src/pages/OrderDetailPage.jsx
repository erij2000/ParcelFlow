import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  ClipboardCopy,
  ExternalLink,
  MapPinned,
  PackageX,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Trash2,
  Truck,
  Navigation,
  Receipt,
  Sparkles,
} from 'lucide-react';
import { useConfirmOrder, useDeleteOrder, useOrder, useUpdateOrderStatus } from '../hooks/useOrders';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { Card, DefinitionList, EmptyState, ErrorState, LoadingBlock, PageHeader, Spinner, StatusBadge } from '../components/ui';
import OrderLifecycle from '../components/orders/OrderLifecycle';
import TrackingPanel from '../components/tracking/TrackingPanel';
import PositionForm from '../components/tracking/PositionForm';
import { ORDER_STATUSES, canConfirm, canRecordPosition, hasTracking, isLive, statusLabel } from '../utils/orderStatus';
import { formatDateTime, formatDays, formatPrice, formatWeight } from '../utils/format';
import { describeError, isNotFound } from '../utils/errorMessages';

function ConfirmBookingCard({ order }) {
  const confirmOrder = useConfirmOrder();
  const confirm = useConfirm();
  const toast = useToast();

  const run = async () => {
    const ok = await confirm({
      title: 'Confirm and book the carrier?',
      message: (
        <>
          <p>
            The carrier will be booked for <strong>{order.trackingReference}</strong> ({order.senderCity} →{' '}
            {order.recipientCity}) at the quoted <strong>{formatPrice(order.shippingPrice)}</strong>.
          </p>
          <p className="muted small">Tracking starts at {order.senderCity}. This cannot be undone.</p>
        </>
      ),
      confirmLabel: 'Book carrier',
    });
    if (!ok) return;
    try {
      const updated = await confirmOrder.mutateAsync(order.id);
      toast.success('Carrier booked', `Booking ${updated.carrierBookingId?.slice(0, 8)}… · ${formatPrice(updated.shippingPrice)}`);
    } catch (error) {
      toast.error('Booking failed', describeError(error));
    }
  };

  return (
    <Card title="Next step: confirm the booking" icon={BadgeCheck} className="card--highlight">
      <div className="quote">
        <div className="quote__item">
          <span className="quote__label">Carrier quote</span>
          <span className="quote__value">{formatPrice(order.shippingPrice)}</span>
        </div>
        <div className="quote__item">
          <span className="quote__label">Estimated delivery</span>
          <span className="quote__value">{formatDays(order.estimatedDays)}</span>
        </div>
        <div className="quote__item">
          <span className="quote__label">Service</span>
          <span className="quote__value quote__value--sm">Standard</span>
        </div>
      </div>
      <p className="muted small">
        Confirming books the carrier (SOAP BookCarrier) and records the first tracking position (gRPC).
      </p>
      <button className="btn btn--primary btn--block" onClick={run} disabled={confirmOrder.isPending}>
        {confirmOrder.isPending ? <Spinner size={15} label="Booking carrier…" /> : <><Truck size={16} /> Confirm &amp; book carrier</>}
      </button>
    </Card>
  );
}

function AdminCard({ order }) {
  const [status, setStatus] = useState(order.status);
  const updateStatus = useUpdateOrderStatus();
  const deleteOrder = useDeleteOrder();
  const confirm = useConfirm();
  const toast = useToast();
  const navigate = useNavigate();

  const applyStatus = async () => {
    if (status === order.status) return;
    const ok = await confirm({
      title: `Set status to ${statusLabel(status)}?`,
      tone: status === 'CANCELLED' || status === 'FAILED' ? 'danger' : 'primary',
      message: (
        <>
          <p>
            This overrides the normal flow: no carrier booking or tracking update is made.
          </p>
          {order.status === 'PENDING' && status !== 'PENDING' && (
            <p className="muted small">Only Pending orders can be confirmed; after this change the carrier can no longer be booked.</p>
          )}
        </>
      ),
      confirmLabel: 'Change status',
    });
    if (!ok) return;
    try {
      const updated = await updateStatus.mutateAsync({ id: order.id, status });
      toast.success('Status updated', `${order.trackingReference} is now ${statusLabel(updated.status)}.`);
    } catch (error) {
      toast.error('Status not changed', describeError(error));
      setStatus(order.status);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: 'Delete this order?',
      tone: 'danger',
      message: (
        <>
          <p>
            <strong>{order.trackingReference}</strong> will be permanently deleted.
          </p>
          <p className="muted small">
            The carrier booking is not cancelled and tracking history stays in the tracking service.
          </p>
        </>
      ),
      confirmLabel: 'Delete order',
    });
    if (!ok) return;
    try {
      await deleteOrder.mutateAsync(order.id);
      toast.success('Order deleted', order.trackingReference);
      navigate('/orders', { replace: true });
    } catch (error) {
      toast.error('Order not deleted', describeError(error));
    }
  };

  return (
    <Card title="Administration" icon={Settings2}>
      <div className="admin">
        <label className="field__label" htmlFor="admin-status">Override status</label>
        <div className="inline-form">
          <select id="admin-status" className="input" value={status} onChange={(e) => setStatus(e.target.value)} disabled={updateStatus.isPending}>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{statusLabel(s)}</option>
            ))}
          </select>
          <button className="btn btn--secondary" onClick={applyStatus} disabled={status === order.status || updateStatus.isPending}>
            {updateStatus.isPending ? <Spinner size={15} /> : 'Apply'}
          </button>
        </div>
        <p className="field__hint"><ShieldAlert size={13} /> The backend applies any status without checks.</p>
        <hr className="divider" />
        <button className="btn btn--danger-ghost btn--block" onClick={remove} disabled={deleteOrder.isPending}>
          {deleteOrder.isPending ? <Spinner size={15} /> : <Trash2 size={16} />} Delete order
        </button>
      </div>
    </Card>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const toast = useToast();
  const { data: order, isLoading, isError, error, refetch, isFetching } = useOrder(id);
  useDocumentTitle(order ? order.trackingReference : 'Order');

  if (isLoading) return <div className="page"><LoadingBlock label="Loading order…" /></div>;

  if (isError) {
    return (
      <div className="page">
        <PageHeader title="Order" breadcrumb={[{ label: 'Orders', to: '/orders' }, { label: 'Order' }]} />
        {isNotFound(error) ? (
          <Card>
            <EmptyState icon={PackageX} title="Order not found" action={<Link to="/orders" className="btn btn--primary">Back to orders</Link>}>
              No order has the id <span className="mono">{id}</span>. It may have been deleted.
            </EmptyState>
          </Card>
        ) : (
          <ErrorState error={error} title="Could not load the order" onRetry={refetch} />
        )}
      </div>
    );
  }

  const copyRef = async () => {
    try {
      await navigator.clipboard.writeText(order.trackingReference);
      toast.info('Copied', order.trackingReference);
    } catch {
      toast.warning('Copy failed', 'Clipboard is not available in this browser.');
    }
  };

  return (
    <div className="page">
      <PageHeader
        breadcrumb={[{ label: 'Orders', to: '/orders' }, { label: order.trackingReference }]}
        title={
          <span className="title-with-badge">
            <span className="mono-title">{order.trackingReference}</span>
            <StatusBadge status={order.status} />
          </span>
        }
        subtitle={
          <span className="route route--lg">
            {order.senderCity} <ArrowRight size={16} aria-label="to" /> {order.recipientCity}
          </span>
        }
        actions={
          <>
            <button className="btn btn--ghost" onClick={copyRef}><ClipboardCopy size={16} /> Copy ref</button>
            <Link to={`/track/${encodeURIComponent(order.trackingReference)}`} className="btn btn--ghost" target="_blank" rel="noreferrer">
              <ExternalLink size={16} /> Public page
            </Link>
            <button className="btn btn--ghost" onClick={() => refetch()} disabled={isFetching}>
              {isFetching ? <Spinner size={15} /> : <RefreshCw size={16} />} Refresh
            </button>
          </>
        }
      />

      {location.state?.justCreated && order.status === 'PENDING' && (
        <div className="callout callout--success">
          <Sparkles size={18} />
          <div>
            <strong>Order created.</strong> The carrier quoted {formatPrice(order.shippingPrice)} for about{' '}
            {formatDays(order.estimatedDays)}. Confirm below to book it.
          </div>
        </div>
      )}

      <Card padded>
        <OrderLifecycle status={order.status} />
      </Card>

      <div className="detail-grid">
        <div className="detail-grid__main">
          {canConfirm(order) && <ConfirmBookingCard order={order} />}

          {canRecordPosition(order) && (
            <Card title="Record a position" icon={Navigation}>
              <PositionForm order={order} />
            </Card>
          )}

          <Card title="Tracking" icon={MapPinned}>
            {hasTracking(order) ? (
              <TrackingPanel orderId={order.id} live={isLive(order)} />
            ) : (
              <EmptyState icon={MapPinned} title="Tracking starts after confirmation">
                The first position is recorded at {order.senderCity} when the carrier is booked.
              </EmptyState>
            )}
          </Card>
        </div>

        <aside className="detail-grid__side">
          <Card title="Shipment" icon={Receipt}>
            <DefinitionList
              items={[
                { label: 'Sender', value: <><strong>{order.senderName}</strong><br /><span className="muted">{order.senderCity}</span></> },
                { label: 'Recipient', value: <><strong>{order.recipientName}</strong><br /><span className="muted">{order.recipientCity}</span></> },
                { label: 'Weight', value: formatWeight(order.weightKg) },
                { label: 'Shipping price', value: <strong>{formatPrice(order.shippingPrice)}</strong> },
                { label: 'Estimated delivery', value: formatDays(order.estimatedDays) },
              ]}
            />
            <p className="field__hint">Street addresses and declared value are stored but not returned by the API.</p>
          </Card>

          <Card title="Carrier" icon={Truck}>
            <DefinitionList
              items={[
                { label: 'Carrier ID', value: order.carrierId ? <span className="mono">{order.carrierId}</span> : <span className="muted">Not booked</span> },
                { label: 'Booking ID', value: order.carrierBookingId ? <span className="mono break">{order.carrierBookingId}</span> : <span className="muted">—</span> },
              ]}
            />
          </Card>

          <Card title="Record">
            <DefinitionList
              items={[
                { label: 'Order ID', value: <span className="mono break">{order.id}</span> },
                { label: 'Created', value: formatDateTime(order.createdAt) },
                { label: 'Updated', value: formatDateTime(order.updatedAt) },
              ]}
            />
          </Card>

          <AdminCard key={order.status} order={order} />
        </aside>
      </div>
    </div>
  );
}
