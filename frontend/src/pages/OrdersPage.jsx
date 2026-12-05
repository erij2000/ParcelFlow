import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PackagePlus, RefreshCw, Search, SearchX, Inbox } from 'lucide-react';
import { useOrders } from '../hooks/useOrders';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { Card, EmptyState, ErrorState, PageHeader, Skeleton, Spinner } from '../components/ui';
import OrdersTable from '../components/orders/OrdersTable';
import { ORDER_STATUSES, statusLabel } from '../utils/orderStatus';
import { parseDate } from '../utils/format';

const SORTS = {
  newest: { label: 'Newest first', fn: (a, b) => (parseDate(b.createdAt)?.getTime() || 0) - (parseDate(a.createdAt)?.getTime() || 0) },
  oldest: { label: 'Oldest first', fn: (a, b) => (parseDate(a.createdAt)?.getTime() || 0) - (parseDate(b.createdAt)?.getTime() || 0) },
  priceDesc: { label: 'Price: high to low', fn: (a, b) => Number(b.shippingPrice || 0) - Number(a.shippingPrice || 0) },
  weightDesc: { label: 'Weight: heaviest', fn: (a, b) => Number(b.weightKg || 0) - Number(a.weightKg || 0) },
};

/**
 * GET /api/v1/orders returns every order, unpaged and unsorted;
 * search, status filter and sorting are done here in the browser.
 */
export default function OrdersPage() {
  useDocumentTitle('Orders');
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const status = params.get('status') || 'ALL';
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'newest';

  const { data, isLoading, isError, error, refetch, isFetching } = useOrders();

  const update = (key, value, empty) => {
    const next = new URLSearchParams(params);
    if (!value || value === empty) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const counts = useMemo(() => {
    const c = { ALL: data?.length || 0 };
    (data || []).forEach((o) => {
      c[o.status] = (c[o.status] || 0) + 1;
    });
    return c;
  }, [data]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data || [])
      .filter((o) => status === 'ALL' || o.status === status)
      .filter((o) =>
        !needle
          ? true
          : [o.trackingReference, o.senderName, o.recipientName, o.senderCity, o.recipientCity, o.id]
              .filter(Boolean)
              .some((v) => String(v).toLowerCase().includes(needle)),
      )
      .sort(SORTS[sort].fn);
  }, [data, q, status, sort]);

  return (
    <div className="page">
      <PageHeader
        title="Orders"
        subtitle="Every delivery order stored by the order service."
        actions={
          <>
            <button className="btn btn--ghost" onClick={() => refetch()} disabled={isFetching}>
              {isFetching ? <Spinner size={15} /> : <RefreshCw size={16} />} Refresh
            </button>
            <Link to="/orders/new" className="btn btn--primary"><PackagePlus size={16} /> New order</Link>
          </>
        }
      />

      <div className="filters">
        <label className="search">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Search orders</span>
          <input
            type="search"
            className="search__input"
            placeholder="Search reference, name or city…"
            value={q}
            onChange={(e) => update('q', e.target.value, '')}
          />
        </label>
        <label className="select-inline">
          <span className="muted small">Sort</span>
          <select className="input input--sm" value={sort} onChange={(e) => update('sort', e.target.value, 'newest')}>
            {Object.entries(SORTS).map(([key, s]) => (
              <option key={key} value={key}>{s.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="chips" role="tablist" aria-label="Filter by status">
        {['ALL', ...ORDER_STATUSES].map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={status === s}
            className={`chip-btn ${status === s ? 'chip-btn--active' : ''}`}
            onClick={() => update('status', s, 'ALL')}
          >
            {s === 'ALL' ? 'All' : statusLabel(s)}
            <span className="chip-btn__count">{counts[s] || 0}</span>
          </button>
        ))}
      </div>

      {isError ? (
        <ErrorState error={error} title="Could not load orders" onRetry={refetch} />
      ) : (
        <Card padded={false}>
          {isLoading ? (
            <div className="card__body">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} height={40} style={{ marginBottom: 10 }} />)}
            </div>
          ) : !data?.length ? (
            <EmptyState
              icon={Inbox}
              title="No orders yet"
              action={<Link to="/orders/new" className="btn btn--primary"><PackagePlus size={16} /> New order</Link>}
            >
              Orders you create appear here.
            </EmptyState>
          ) : !filtered.length ? (
            <EmptyState icon={SearchX} title="No matching orders">
              Nothing matches these filters.{' '}
              <button className="link" onClick={() => setParams({}, { replace: true })}>Clear filters</button>
            </EmptyState>
          ) : (
            <>
              <OrdersTable orders={filtered} />
              <p className="table-foot muted small">
                Showing {filtered.length} of {data.length} orders
              </p>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
