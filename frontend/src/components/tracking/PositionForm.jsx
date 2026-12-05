import { useState } from 'react';
import { LocateFixed, Send, Truck, PackageCheck } from 'lucide-react';
import { useRecordPosition } from '../../hooks/useOrders';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { CITY_PRESETS, findCityPreset } from '../../utils/cities';
import { toPositionPayload, validatePosition } from '../../utils/validation';
import { describeError } from '../../utils/errorMessages';
import { statusLabel } from '../../utils/orderStatus';
import { Field, Spinner } from '../ui';

const EMPTY = { preset: '', city: '', latitude: '', longitude: '', status: 'IN_TRANSIT', description: '' };

/**
 * Records a new parcel position: POST /api/v1/orders/{id}/tracking/positions.
 * The backend relays it to tracking-service (gRPC RecordPosition) and moves the
 * order to IN_TRANSIT or DELIVERED.
 */
export default function PositionForm({ order, onRecorded }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [locating, setLocating] = useState(false);
  const mutation = useRecordPosition();
  const toast = useToast();
  const confirm = useConfirm();

  const set = (field) => (e) => {
    const value = e.target.value;
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((er) => ({ ...er, [field]: undefined }));
  };

  const pickPreset = (e) => {
    const city = findCityPreset(e.target.value);
    if (!city) {
      setValues((v) => ({ ...v, preset: '' }));
      return;
    }
    setValues((v) => ({ ...v, preset: city.name, city: city.name, latitude: String(city.lat), longitude: String(city.lng) }));
    setErrors((er) => ({ ...er, city: undefined, latitude: undefined, longitude: undefined }));
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast.warning('Location unavailable', 'This browser does not provide geolocation.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setValues((v) => ({
          ...v,
          preset: '',
          latitude: pos.coords.latitude.toFixed(5),
          longitude: pos.coords.longitude.toFixed(5),
        }));
        setErrors((er) => ({ ...er, latitude: undefined, longitude: undefined }));
      },
      (err) => {
        setLocating(false);
        toast.warning('Could not get your location', err.message);
      },
      { timeout: 10000 },
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validatePosition(values);
    setErrors(found);
    if (Object.keys(found).length) return;

    if (values.status === 'DELIVERED') {
      const ok = await confirm({
        title: 'Mark as delivered?',
        message: (
          <p>
            Order <strong>{order.trackingReference}</strong> will move to <strong>Delivered</strong> and will accept no
            further positions.
          </p>
        ),
        confirmLabel: 'Mark delivered',
      });
      if (!ok) return;
    }

    try {
      const updated = await mutation.mutateAsync({ id: order.id, payload: toPositionPayload(values) });
      toast.success('Position recorded', `${values.city.trim()} · order is now ${statusLabel(updated.status)}.`);
      setValues((v) => ({ ...EMPTY, status: updated.status === 'DELIVERED' ? 'DELIVERED' : v.status }));
      onRecorded?.(updated);
    } catch (error) {
      if (error.fieldErrors && Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors);
      toast.error('Position not recorded', describeError(error));
    }
  };

  const id = `pos-${order.id}`;
  const busy = mutation.isPending;

  return (
    <form className="form position-form" onSubmit={submit} noValidate>
      <fieldset className="segmented" disabled={busy}>
        <legend className="field__label">New status</legend>
        <label className={`segmented__opt ${values.status === 'IN_TRANSIT' ? 'is-active' : ''}`}>
          <input type="radio" name={`${id}-status`} value="IN_TRANSIT" checked={values.status === 'IN_TRANSIT'} onChange={set('status')} />
          <Truck size={16} aria-hidden="true" /> In transit
        </label>
        <label className={`segmented__opt ${values.status === 'DELIVERED' ? 'is-active' : ''}`}>
          <input type="radio" name={`${id}-status`} value="DELIVERED" checked={values.status === 'DELIVERED'} onChange={set('status')} />
          <PackageCheck size={16} aria-hidden="true" /> Delivered
        </label>
      </fieldset>

      <div className="form-grid">
        <Field label="Quick pick" htmlFor={`${id}-preset`} hint="Fills city and coordinates">
          <select id={`${id}-preset`} className="input" value={values.preset} onChange={pickPreset} disabled={busy}>
            <option value="">Choose a city…</option>
            {CITY_PRESETS.map((c) => (
              <option key={c.name} value={c.name}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field label="City" htmlFor={`${id}-city`} error={errors.city} required>
          <input id={`${id}-city`} className="input" value={values.city} onChange={set('city')} disabled={busy} placeholder="e.g. Sousse" />
        </Field>
        <Field label="Latitude" htmlFor={`${id}-lat`} error={errors.latitude} required>
          <input id={`${id}-lat`} className="input mono" inputMode="decimal" value={values.latitude} onChange={set('latitude')} disabled={busy} placeholder="-90 to 90" />
        </Field>
        <Field label="Longitude" htmlFor={`${id}-lng`} error={errors.longitude} required>
          <input id={`${id}-lng`} className="input mono" inputMode="decimal" value={values.longitude} onChange={set('longitude')} disabled={busy} placeholder="-180 to 180" />
        </Field>
      </div>
      <Field label="Description" htmlFor={`${id}-desc`} hint="Optional, e.g. “Scanned at Sousse sorting centre”">
        <input id={`${id}-desc`} className="input" value={values.description} onChange={set('description')} disabled={busy} maxLength={500} />
      </Field>

      <div className="form-actions">
        <button type="button" className="btn btn--ghost" onClick={useMyLocation} disabled={busy || locating}>
          {locating ? <Spinner size={15} /> : <LocateFixed size={16} />} Use my location
        </button>
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? <Spinner size={15} /> : <Send size={16} />} Record position
        </button>
      </div>
    </form>
  );
}
