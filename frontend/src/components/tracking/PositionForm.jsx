import { useEffect, useState } from 'react';
import { LocateFixed, Send, Truck, PackageCheck, AlertTriangle, MapPin, Calendar } from 'lucide-react';
import { useRecordPosition } from '../../hooks/useOrders';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { CITY_PRESETS, findCityPreset } from '../../utils/cities';
import { toPositionPayload, validatePosition } from '../../utils/validation';
import { describeError } from '../../utils/errorMessages';
import { statusLabel } from '../../utils/orderStatus';
import { Field, Spinner } from '../ui';

const DELAY_REASONS = [
  'Destinataire absent',
  'Retard trafic / météo',
  'Adresse incomplète ou inaccessible',
  'Colis reporté au prochain passage',
];

function coordsForCity(cityName) {
  const preset = findCityPreset(cityName);
  return preset
    ? { city: preset.name, latitude: String(preset.lat), longitude: String(preset.lng) }
    : { city: cityName || '', latitude: '', longitude: '' };
}

/**
 * Formulaire contextuel de suivi pour le livreur :
 * - In transit : sélection de la ville de passage (coordonnées GPS remplies automatiquement)
 * - Delivered  : destination pré-remplie automatiquement (ville du destinataire)
 * - Failed     : motif d'incident/retard + date de report suggérée + message client
 */
export default function PositionForm({ order, onRecorded }) {
  const [status, setStatus] = useState('IN_TRANSIT');
  const [city, setCity] = useState(() => coordsForCity(order.senderCity).city);
  const [latitude, setLatitude] = useState(() => coordsForCity(order.senderCity).latitude);
  const [longitude, setLongitude] = useState(() => coordsForCity(order.senderCity).longitude);
  const [description, setDescription] = useState('');
  const [delayReason, setDelayReason] = useState(DELAY_REASONS[0]);
  const [suggestedDate, setSuggestedDate] = useState('');
  const [errors, setErrors] = useState({});
  const [locating, setLocating] = useState(false);

  const mutation = useRecordPosition();
  const toast = useToast();
  const confirm = useConfirm();

  // Met à jour automatiquement la ville et les coordonnées GPS selon l'action choisie
  useEffect(() => {
    if (status === 'DELIVERED') {
      const dest = coordsForCity(order.recipientCity);
      setCity(dest.city);
      setLatitude(dest.latitude);
      setLongitude(dest.longitude);
      setDescription(`Colis livré à ${order.recipientName} (${order.recipientCity})`);
    } else if (status === 'IN_TRANSIT') {
      const start = coordsForCity(order.senderCity);
      setCity(start.city);
      setLatitude(start.latitude);
      setLongitude(start.longitude);
      setDescription('');
    } else if (status === 'FAILED') {
      const fallback = coordsForCity(city || order.senderCity);
      setCity(fallback.city);
      setLatitude(fallback.latitude);
      setLongitude(fallback.longitude);
      setDescription('');
    }
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, order.id]);

  const handleCitySelect = (e) => {
    const selectedName = e.target.value;
    const preset = findCityPreset(selectedName);
    if (preset) {
      setCity(preset.name);
      setLatitude(String(preset.lat));
      setLongitude(String(preset.lng));
      setErrors({});
    } else {
      setCity(selectedName);
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast.warning('Localisation indisponible', 'Votre navigateur ne fournit pas la géolocalisation.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setLatitude(pos.coords.latitude.toFixed(5));
        setLongitude(pos.coords.longitude.toFixed(5));
        if (!city) setCity(order.senderCity);
        setErrors({});
        toast.info('Position GPS détectée', `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
      },
      (err) => {
        setLocating(false);
        toast.warning('Impossible d’obtenir votre position', err.message);
      },
      { timeout: 10000 },
    );
  };

  const buildFinalDescription = () => {
    if (status !== 'FAILED') return description.trim();
    const parts = [delayReason];
    if (suggestedDate) parts.push(`Nouvelle date proposée : ${suggestedDate}`);
    if (description.trim()) parts.push(description.trim());
    return parts.join(' — ');
  };

  const submit = async (e) => {
    e.preventDefault();
    const values = { city, latitude, longitude, status, description: buildFinalDescription() };
    const found = validatePosition(values);
    setErrors(found);
    if (Object.keys(found).length) {
      toast.warning('Position incomplète', 'Choisissez une ville connue ou utilisez votre position GPS.');
      return;
    }

    if (status === 'DELIVERED') {
      const ok = await confirm({
        title: 'Confirmer la livraison ?',
        message: (
          <p>
            Le colis <strong>{order.trackingReference}</strong> sera marqué comme <strong>Livré</strong> à{' '}
            <strong>{city}</strong> ({order.recipientName}).
          </p>
        ),
        confirmLabel: 'Confirmer la livraison',
      });
      if (!ok) return;
    }

    if (status === 'FAILED') {
      const ok = await confirm({
        title: 'Signaler un retard / échec ?',
        tone: 'danger',
        message: (
          <p>
            Un avis sera envoyé pour le colis <strong>{order.trackingReference}</strong> :{' '}
            <em>{buildFinalDescription()}</em>
          </p>
        ),
        confirmLabel: 'Envoyer le signalement',
      });
      if (!ok) return;
    }

    try {
      const updated = await mutation.mutateAsync({ id: order.id, payload: toPositionPayload(values) });
      toast.success('Suivi mis à jour', `${city} · ${statusLabel(updated.status)}`);
      onRecorded?.(updated);
    } catch (error) {
      toast.error('Mise à jour refusée', describeError(error));
    }
  };

  const id = `pos-${order.id}`;
  const busy = mutation.isPending;

  return (
    <form className="form position-form" onSubmit={submit} noValidate>
      <fieldset className="segmented" disabled={busy}>
        <legend className="field__label">Action du livreur</legend>
        <label className={`segmented__opt ${status === 'IN_TRANSIT' ? 'is-active' : ''}`}>
          <input type="radio" name={`${id}-status`} value="IN_TRANSIT" checked={status === 'IN_TRANSIT'} onChange={() => setStatus('IN_TRANSIT')} />
          <Truck size={16} aria-hidden="true" /> In transit
        </label>
        <label className={`segmented__opt ${status === 'DELIVERED' ? 'is-active' : ''}`}>
          <input type="radio" name={`${id}-status`} value="DELIVERED" checked={status === 'DELIVERED'} onChange={() => setStatus('DELIVERED')} />
          <PackageCheck size={16} aria-hidden="true" /> Delivered
        </label>
        <label className={`segmented__opt ${status === 'FAILED' ? 'is-active' : ''}`}>
          <input type="radio" name={`${id}-status`} value="FAILED" checked={status === 'FAILED'} onChange={() => setStatus('FAILED')} />
          <AlertTriangle size={16} aria-hidden="true" /> Failed / Delay
        </label>
      </fieldset>

      {status === 'DELIVERED' ? (
        <div className="callout callout--success callout--flush">
          <PackageCheck size={18} />
          <div>
            <strong>Destination finale : {order.recipientCity}</strong> (destinataire : {order.recipientName})
            {latitude && longitude && (
              <div className="muted small">
                <MapPin size={12} style={{ verticalAlign: 'text-bottom' }} /> Coordonnées automatiques : {latitude}, {longitude}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="form-grid">
          <Field label={status === 'FAILED' ? 'Ville de l’incident' : 'Ville actuelle'} htmlFor={`${id}-city`} error={errors.city} required>
            <select id={`${id}-city`} className="input" value={findCityPreset(city)?.name || ''} onChange={handleCitySelect} disabled={busy}>
              <option value="">Choisir une ville…</option>
              {CITY_PRESETS.map((c) => (
                <option key={c.name} value={c.name}>{c.name}</option>
              ))}
            </select>
          </Field>
          <div className="field">
            <span className="field__label">Position GPS</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn--ghost btn--sm" onClick={useMyLocation} disabled={busy || locating}>
                {locating ? <Spinner size={14} /> : <LocateFixed size={15} />} Utiliser mon GPS
              </button>
              {latitude && longitude && (
                <span className="badge mono small">
                  <MapPin size={12} /> {Number(latitude).toFixed(4)}, {Number(longitude).toFixed(4)}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {status === 'FAILED' && (
        <div className="form-grid">
          <Field label="Motif du retard / échec" htmlFor={`${id}-reason`} required>
            <select id={`${id}-reason`} className="input" value={delayReason} onChange={(e) => setDelayReason(e.target.value)} disabled={busy}>
              {DELAY_REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </Field>
          <Field label="Nouvelle date proposée au client" htmlFor={`${id}-date`} hint="Optionnel">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Calendar size={15} className="muted" />
              <input
                id={`${id}-date`}
                type="date"
                className="input"
                value={suggestedDate}
                onChange={(e) => setSuggestedDate(e.target.value)}
                disabled={busy}
              />
            </div>
          </Field>
        </div>
      )}

      <Field
        label={status === 'FAILED' ? 'Message au client' : 'Note de suivi'}
        htmlFor={`${id}-desc`}
        hint={status === 'FAILED' ? 'Précisez la situation pour informer le client' : 'Optionnel'}
      >
        <input
          id={`${id}-desc`}
          className="input"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={busy}
          maxLength={400}
          placeholder={
            status === 'DELIVERED'
              ? `Remis à ${order.recipientName}`
              : status === 'FAILED'
                ? 'Ex: Client injoignable par téléphone, passage demain matin'
                : `En route vers ${order.recipientCity}`
          }
        />
      </Field>

      <div className="form-actions">
        <button type="submit" className={status === 'FAILED' ? 'btn btn--danger-ghost' : 'btn btn--primary'} disabled={busy}>
          {busy ? <Spinner size={15} /> : <Send size={16} />}
          {status === 'DELIVERED'
            ? 'Confirmer la livraison'
            : status === 'FAILED'
              ? 'Signaler au client'
              : 'Mettre à jour le trajet'}
        </button>
      </div>
    </form>
  );
}
