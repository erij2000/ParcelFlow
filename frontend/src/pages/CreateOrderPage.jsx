import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Send, UserRound, MapPinned, Package, AlertOctagon } from 'lucide-react';
import { useCreateOrder } from '../hooks/useOrders';
import { useToast } from '../context/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { Field, PageHeader, Spinner } from '../components/ui';
import { toCreateOrderPayload, validateOrder, MAX_WEIGHT_KG } from '../utils/validation';
import { describeError } from '../utils/errorMessages';
import { isKnownCity } from '../utils/cities';
import { AVAILABLE_DRIVERS } from '../utils/drivers';
import { formatPrice } from '../utils/format';

const EMPTY = {
  senderName: '',
  senderAddress: '',
  senderCity: '',
  recipientName: '',
  recipientAddress: '',
  recipientCity: '',
  recipientPhone: '',
  driverUsername: AVAILABLE_DRIVERS[0].username,
  weightKg: '',
  declaredValue: '',
};

/**
 * POST /api/v1/orders. The order service first asks the carrier for a price
 * (SOAP GetPrice, STANDARD service); if the carrier refuses (422) or is down (503)
 * nothing is saved. On success the order is PENDING with its price and reference.
 */
export default function CreateOrderPage() {
  useDocumentTitle('New order');
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const create = useCreateOrder();
  const toast = useToast();
  const navigate = useNavigate();

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setServerError(null);
    const found = validateOrder(values);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(Object.keys(found)[0])?.focus();
      return;
    }
    try {
      const order = await create.mutateAsync(toCreateOrderPayload(values));
      toast.success(
        `Order ${order.trackingReference} created`,
        `Carrier quote: ${formatPrice(order.shippingPrice)}, about ${order.estimatedDays} day(s).`,
      );
      navigate(`/orders/${order.id}`, { state: { justCreated: true } });
    } catch (error) {
      if (error.fieldErrors && Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors);
      setServerError(error);
    }
  };

  const busy = create.isPending;
  const input = (field, props = {}) => (
    <input
      id={field}
      className="input"
      value={values[field]}
      onChange={set(field)}
      disabled={busy}
      aria-invalid={Boolean(errors[field])}
      aria-describedby={errors[field] ? `${field}-error` : undefined}
      {...props}
    />
  );
  const cityHint = (city) =>
    city.trim() && !isKnownCity(city)
      ? 'Not in the tracking city list: the first map position will be 0, 0.'
      : undefined;

  return (
    <div className="page page--narrow">
      <PageHeader
        title="New delivery order"
        subtitle="The carrier prices the shipment as soon as you submit."
        breadcrumb={[{ label: 'Orders', to: '/orders' }, { label: 'New order' }]}
      />

      {serverError && (
        <div className="callout callout--danger" role="alert">
          <AlertOctagon size={18} />
          <div>
            <strong>Order not created.</strong> {describeError(serverError)}
            {serverError.faultCode && <span className="muted"> (code {serverError.faultCode})</span>}
          </div>
        </div>
      )}

      <form className="form" onSubmit={submit} noValidate>
        <div className="form-columns">
          <section className="card">
            <div className="card__header"><h2 className="card__title"><UserRound size={18} /> Expéditeur (Départ)</h2></div>
            <div className="card__body form-stack">
              <Field label="Full name" htmlFor="senderName" error={errors.senderName} required>
                {input('senderName', { autoComplete: 'name', maxLength: 100, placeholder: 'Ahmed Ben Ali' })}
              </Field>
              <Field label="Address" htmlFor="senderAddress" error={errors.senderAddress} required>
                {input('senderAddress', { autoComplete: 'street-address', placeholder: '12 Rue de la Paix' })}
              </Field>
              <Field label="City" htmlFor="senderCity" error={errors.senderCity} hint={cityHint(values.senderCity)} required>
                {input('senderCity', { list: 'city-list', placeholder: 'Tunis' })}
              </Field>
            </div>
          </section>

          <section className="card">
            <div className="card__header"><h2 className="card__title"><MapPinned size={18} /> Destinataire (Arrivée)</h2></div>
            <div className="card__body form-stack">
              <Field label="Full name" htmlFor="recipientName" error={errors.recipientName} required>
                {input('recipientName', { maxLength: 100, placeholder: 'Sara Mansour' })}
              </Field>
              <Field label="Address" htmlFor="recipientAddress" error={errors.recipientAddress} required>
                {input('recipientAddress', { placeholder: '5 Avenue Habib Bourguiba' })}
              </Field>
              <Field label="City" htmlFor="recipientCity" error={errors.recipientCity} required>
                {input('recipientCity', { list: 'city-list', placeholder: 'Sfax' })}
              </Field>
              <Field label="Téléphone du destinataire" htmlFor="recipientPhone" error={errors.recipientPhone} required>
                {input('recipientPhone', { type: 'tel', placeholder: '+216 22 345 678' })}
              </Field>
            </div>
          </section>
        </div>

        <section className="card">
          <div className="card__header"><h2 className="card__title"><Package size={18} /> Colis &amp; Livreur assigné</h2></div>
          <div className="card__body">
            <div className="form-grid">
              <Field label="Weight (kg)" htmlFor="weightKg" error={errors.weightKg} hint={`Up to ${MAX_WEIGHT_KG} kg`} required>
                {input('weightKg', { type: 'number', step: '0.001', min: '0', inputMode: 'decimal', placeholder: '2.5' })}
              </Field>
              <Field label="Declared value (EUR)" htmlFor="declaredValue" error={errors.declaredValue} hint="Optional">
                {input('declaredValue', { type: 'number', step: '0.01', min: '0', inputMode: 'decimal', placeholder: '150.00' })}
              </Field>
              <Field label="Livreur assigné" htmlFor="driverUsername" error={errors.driverUsername} required>
                <select
                  id="driverUsername"
                  className="input"
                  value={values.driverUsername}
                  onChange={set('driverUsername')}
                  disabled={busy}
                >
                  {AVAILABLE_DRIVERS.map((d) => (
                    <option key={d.username} value={d.username}>{d.label}</option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
        </section>

        <datalist id="city-list">
          {['Tunis', 'Sousse', 'Sfax', 'Monastir', 'Nabeul', 'Bizerte', 'Marseille', 'Paris', 'Lyon', 'Toulouse', 'Nice', 'Berlin', 'Madrid', 'Amsterdam', 'London'].map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>

        <div className="form-actions form-actions--sticky">
          <Link to="/orders" className="btn btn--ghost">Cancel</Link>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? <Spinner size={15} label="Getting carrier quote…" /> : <><Send size={16} /> Create order &amp; get quote</>}
          </button>
        </div>
      </form>
    </div>
  );
}
