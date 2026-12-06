import { MapPinOff, RefreshCw, Radio, Crosshair } from 'lucide-react';
import { useLastPosition, useTrackingHistory } from '../../hooks/useOrders';
import { isNotFound } from '../../utils/errorMessages';
import { config } from '../../config/env';
import { formatCoords, formatRelative } from '../../utils/format';
import { positionStatusLabel } from '../../utils/orderStatus';
import { EmptyState, ErrorState, Skeleton, Spinner } from '../ui';
import TrackingMap from './TrackingMap';
import TrackingTimeline from './TrackingTimeline';

/**
 * Live tracking for one order: last position (GET /{id}/tracking) and full
 * history (GET /{id}/tracking/history). The backend's gRPC stream cannot be
 * used from a browser, so data is refreshed by polling while the parcel moves.
 */
export default function TrackingPanel({ orderId, live, destinationCity, showLastPosition = true }) {
  const history = useTrackingHistory(orderId, { live });
  const last = useLastPosition(orderId, { live, enabled: showLastPosition });

  const refreshing = history.isFetching || last.isFetching;
  const refresh = () => {
    history.refetch();
    if (showLastPosition) last.refetch();
  };

  const header = (
    <div className="tracking__toolbar">
      {live ? (
        <span className="live-pill" title={`Refreshes every ${Math.round(config.trackingPollMs / 1000)} s`}>
          <Radio size={14} aria-hidden="true" /> Live · every {Math.round(config.trackingPollMs / 1000)} s
        </span>
      ) : (
        <span className="muted small">Tracking is not updating for this status.</span>
      )}
      <button className="btn btn--ghost btn--sm" onClick={refresh} disabled={refreshing}>
        {refreshing ? <Spinner size={14} /> : <RefreshCw size={15} />} Refresh
      </button>
    </div>
  );

  if (history.isLoading) {
    return (
      <div className="tracking">
        {header}
        <Skeleton height={260} />
        <Skeleton height={64} style={{ marginTop: 12 }} />
      </div>
    );
  }

  if (history.isError) {
    if (isNotFound(history.error)) {
      return (
        <div className="tracking">
          {header}
          <EmptyState icon={MapPinOff} title="No tracking data yet">
            The tracking service has no position for this parcel. The first position is recorded when the order is
            confirmed; if the tracking service was down at that moment, record a position to start tracking.
          </EmptyState>
        </div>
      );
    }
    return (
      <div className="tracking">
        {header}
        <ErrorState error={history.error} title="Could not load tracking" onRetry={refresh} />
      </div>
    );
  }

  const positions = history.data || [];
  const lastPos = last.data;

  return (
    <div className="tracking">
      {header}
      {showLastPosition && lastPos && (
        <div className="last-pos">
          <span className="last-pos__icon"><Crosshair size={18} aria-hidden="true" /></span>
          <div>
            <p className="last-pos__label">Last known position</p>
            <p className="last-pos__city">
              {lastPos.city} <span className="muted">· {positionStatusLabel(lastPos.status)}</span>
            </p>
            <p className="last-pos__meta mono">
              {formatCoords(lastPos.latitude, lastPos.longitude)} · {formatRelative(lastPos.timestamp)}
            </p>
          </div>
        </div>
      )}
      {showLastPosition && last.isError && !isNotFound(last.error) && (
        <ErrorState error={last.error} title="Could not load the last position" onRetry={() => last.refetch()} />
      )}
      <TrackingMap positions={positions} destinationCity={destinationCity} />
      <h3 className="subheading">History <span className="count">{positions.length}</span></h3>
      <TrackingTimeline positions={positions} />
    </div>
  );
}
