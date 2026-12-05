import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Clock3,
  Truck,
  PackageCheck,
  Euro,
  Weight,
  PackagePlus,
  ArrowRight,
  RefreshCw,
  Inbox,
} from 'lucide-react';
import { useOrders } from '../hooks/useOrders';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { EmptyState, ErrorState, PageHeader, Card, StatCard, Skeleton, Spinner } from '../components/ui';
import OrdersTable from '../components/orders/OrdersTable';
import { ORDER_STATUSES, STATUS_META, statusTone } from '../utils/orderStatus';
import { formatPrice, formatWeight, parseDate } from '../utils/format';

/** All figures are computed in the browser from GET /api/v1/orders (the backend has no stats endpoint). */
function useDashboardStats(orders) {
  return useMemo(() => {
    const list = orders || [];
    const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
    let revenue = 0;
    let weight = 0;
    const routes = new Map();
    list.forEach((o) => {
      byStatus[o.status] = (byStatus[o.status] || 0) + 1;
      if (o.status !== 'CANCELLED') revenue += Number(o.shippingPrice || 0);
      weight += Number(o.weightKg || 0);
      const key = `${o.senderCity} → ${o.recipientCity}`;
      routes.set(key, (routes.get(key) || 0) + 1);
    });
    const recent = [...list]
      .sort((a, b) => (parseDate(b.createdAt)?.getTime() || 0) - (parseDate(a.createdAt)?.getTime() || 0))
      .slice(0, 6);
    const topRoutes = [...routes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    return {
      total: list.length,
      byStatus,
      active: byStatus.ASSIGNED_TO_CARRIER + byStatus.IN_TRANSIT,
      revenue,
      weight,
      recent,
      topRoutes,
    };
  }, [orders]);
}

export default function DashboardPage() {
  useDocumentTitle('Dashboard');
  const { data, isLoading, isError, error, refetch, isFetching } = useOrders();
  const stats = useDashboardStats(data);

  const actions = (
    <>
      <button className="btn btn--ghost" onClick={() => refetch()} disabled={isFetching}>
        {isFetching ? <Spinner size={15} /> : <RefreshCw size={16} />} Refresh
      </button>
      <Link to="/orders/new" className="btn btn--primary">
        <PackagePlus size={16} /> New order
      </Link>
    </>
  );

  return (
    <div className="page">
      <PageHeader title="Dashboard" subtitle="Shipments, carrier bookings and deliveries at a glance." actions={actions} />

      {isError && <ErrorState error={error} title="Could not load orders" onRetry={refetch} />}

      <div className="stats-grid">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} height={104} />)
        ) : (
          <>
            <StatCard label="Total orders" value={stats.total} icon={Package} />
            <StatCard label="Awaiting confirmation" value={stats.byStatus.PENDING} icon={Clock3} tone="amber" />
            <StatCard label="On the road" value={stats.active} hint="Carrier assigned + in transit" icon={Truck} tone="violet" />
            <StatCard label="Delivered" value={stats.byStatus.DELIVERED} icon={PackageCheck} tone="green" />
            <StatCard label="Shipping revenue" value={formatPrice(stats.revenue)} hint="Excluding cancelled orders" icon={Euro} />
            <StatCard label="Weight handled" value={formatWeight(Math.round(stats.weight * 1000) / 1000)} icon={Weight} />
          </>
        )}
      </div>

      {!isLoading && !isError && stats.total === 0 ? (
        <Card>
          <EmptyState
            icon={Inbox}
            title="No orders yet"
            action={<Link to="/orders/new" className="btn btn--primary"><PackagePlus size={16} /> Create the first order</Link>}
          >
            Create an order to get a carrier quote and a tracking reference.
          </EmptyState>
        </Card>
      ) : (
        <div className="dash-grid">
          <Card
            title="Recent orders"
            className="dash-grid__wide"
            padded={false}
            actions={<Link to="/orders" className="link-arrow">All orders <ArrowRight size={15} /></Link>}
          >
            {isLoading ? (
              <div className="card__body"><Skeleton height={180} /></div>
            ) : (
              <OrdersTable orders={stats.recent} compact />
            )}
          </Card>

          <Card title="Status breakdown">
            {isLoading ? (
              <Skeleton height={180} />
            ) : (
              <>
                <div className="stack-bar" role="img" aria-label="Orders by status">
                  {ORDER_STATUSES.filter((s) => stats.byStatus[s] > 0).map((s) => (
                    <span
                      key={s}
                      className={`stack-bar__seg tone-bg--${statusTone(s)}`}
                      style={{ flexGrow: stats.byStatus[s] }}
                      title={`${STATUS_META[s].label}: ${stats.byStatus[s]}`}
                    />
                  ))}
                </div>
                <ul className="legend">
                  {ORDER_STATUSES.map((s) => (
                    <li key={s}>
                      <Link to={`/orders?status=${s}`} className="legend__row">
                        <span className={`legend__dot tone-bg--${statusTone(s)}`} aria-hidden="true" />
                        <span className="legend__label">{STATUS_META[s].label}</span>
                        <span className="legend__value">{stats.byStatus[s]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <Card title="Busiest routes">
            {isLoading ? (
              <Skeleton height={140} />
            ) : (
              <ul className="routes">
                {stats.topRoutes.map(([route, count]) => (
                  <li key={route} className="routes__row">
                    <span className="routes__name">{route}</span>
                    <span className="routes__bar">
                      <span style={{ width: `${(count / stats.topRoutes[0][1]) * 100}%` }} />
                    </span>
                    <span className="routes__count">{count}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
