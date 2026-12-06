import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Polyline, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import { formatDateTime } from '../../utils/format';
import { positionStatusLabel } from '../../utils/orderStatus';
import { findCityPreset } from '../../utils/cities';

function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 8);
    else map.fitBounds(points, { padding: [40, 40], maxZoom: 10 });
  }, [map, points]);
  return null;
}

/**
 * Route of a parcel from its tracking history (oldest first),
 * plus the planned destination marker (e.g. Monastir) when not yet delivered.
 */
export default function TrackingMap({ positions, destinationCity }) {
  const points = useMemo(() => positions.map((p) => [p.latitude, p.longitude]), [positions]);
  const destPreset = useMemo(() => findCityPreset(destinationCity), [destinationCity]);

  const lastPos = positions[positions.length - 1];
  const alreadyDelivered = lastPos?.status === 'DELIVERED';
  const destPoint = destPreset && !alreadyDelivered ? [destPreset.lat, destPreset.lng] : null;

  const allBoundsPoints = useMemo(() => {
    if (!destPoint) return points;
    return [...points, destPoint];
  }, [points, destPoint]);

  if (!positions.length) return null;
  const last = positions.length - 1;

  return (
    <div className="map">
      <MapContainer center={points[last]} zoom={7} scrollWheelZoom={false} className="map__canvas">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds points={allBoundsPoints} />

        {/* Parcours déjà effectué */}
        {points.length > 1 && (
          <Polyline positions={points} pathOptions={{ color: '#1d4ed8', weight: 3 }} />
        )}

        {/* Itinéraire prévu vers la destination finale */}
        {destPoint && points.length >= 1 && (
          <Polyline
            positions={[points[last], destPoint]}
            pathOptions={{ color: '#94a3b8', weight: 2, dashArray: '6 8' }}
          />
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

        {/* Marqueur de destination prévue */}
        {destPoint && (
          <CircleMarker
            center={destPoint}
            radius={7}
            pathOptions={{
              color: '#059669',
              fillColor: '#d1fae5',
              fillOpacity: 1,
              weight: 3,
            }}
          >
            <Tooltip direction="top" offset={[0, -6]}>
              <strong>Destination : {destPreset.name}</strong>
            </Tooltip>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}
