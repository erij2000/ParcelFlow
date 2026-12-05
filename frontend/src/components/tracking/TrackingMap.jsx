import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Polyline, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import { formatDateTime } from '../../utils/format';
import { positionStatusLabel } from '../../utils/orderStatus';

function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 7);
    else map.fitBounds(points, { padding: [36, 36], maxZoom: 9 });
  }, [map, points]);
  return null;
}

/**
 * Route of a parcel from its tracking history (oldest first).
 * Tiles come from OpenStreetMap, so the map background needs internet access;
 * markers and the route still draw from backend data without it.
 */
export default function TrackingMap({ positions }) {
  const points = useMemo(() => positions.map((p) => [p.latitude, p.longitude]), [positions]);
  if (!positions.length) return null;
  const last = positions.length - 1;

  return (
    <div className="map">
      <MapContainer center={points[last]} zoom={6} scrollWheelZoom={false} className="map__canvas">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds points={points} />
        {points.length > 1 && (
          <Polyline positions={points} pathOptions={{ color: '#1d4ed8', weight: 3, dashArray: '6 6' }} />
        )}
        {positions.map((p, i) => (
          <CircleMarker
            key={`${p.timestamp}-${i}`}
            center={points[i]}
            radius={i === last ? 9 : 6}
            pathOptions={{
              color: i === last ? '#c2410c' : '#1d4ed8',
              fillColor: i === last ? '#f2994a' : '#ffffff',
              fillOpacity: 1,
              weight: 3,
            }}
          >
            <Tooltip direction="top" offset={[0, -6]}>
              <strong>{p.city}</strong> · {positionStatusLabel(p.status)}
              <br />
              {formatDateTime(p.timestamp)}
            </Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
