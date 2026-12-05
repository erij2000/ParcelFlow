import { Link } from 'react-router-dom';
import { AlertOctagon, RefreshCw, WifiOff } from 'lucide-react';
import { statusLabel, statusTone } from '../../utils/orderStatus';
import { describeError } from '../../utils/errorMessages';

export function StatusBadge({ status, size = 'md' }) {
  return (
    <span className={`badge badge--${statusTone(status)} badge--${size}`}>
      <span className="badge__dot" aria-hidden="true" />
      {statusLabel(status)}
    </span>
  );
}

export function Spinner({ size = 18, label }) {
  return (
    <span className="spinner-wrap" role="status">
      <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />
      {label ? <span>{label}</span> : <span className="sr-only">Loading</span>}
    </span>
  );
}

export function LoadingBlock({ label = 'Loading…' }) {
  return (
    <div className="loading-block">
      <Spinner size={26} label={label} />
    </div>
  );
}

export function Skeleton({ height = 16, width = '100%', style }) {
  return <span className="skeleton" style={{ height, width, ...style }} aria-hidden="true" />;
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="empty-state">
      {Icon && (
        <div className="empty-state__icon">
          <Icon size={26} aria-hidden="true" />
        </div>
      )}
      <h3 className="empty-state__title">{title}</h3>
      {children && <p className="empty-state__text">{children}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, title = 'Could not load data', onRetry }) {
  const Icon = error?.isNetworkError ? WifiOff : AlertOctagon;
  return (
    <div className="error-state" role="alert">
      <Icon size={22} aria-hidden="true" />
      <div>
        <p className="error-state__title">{title}</p>
        <p className="error-state__text">{describeError(error)}</p>
        {error?.status ? <p className="error-state__meta">HTTP {error.status}{error.title ? ` · ${error.title}` : ''}</p> : null}
      </div>
      {onRetry && (
        <button className="btn btn--ghost btn--sm" onClick={onRetry}>
          <RefreshCw size={15} /> Retry
        </button>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, breadcrumb }) {
  return (
    <header className="page-header">
      <div>
        {breadcrumb && (
          <nav className="breadcrumb" aria-label="Breadcrumb">
            {breadcrumb.map((b, i) => (
              <span key={b.label}>
                {b.to ? <Link to={b.to}>{b.label}</Link> : <span aria-current="page">{b.label}</span>}
                {i < breadcrumb.length - 1 && <span className="breadcrumb__sep">/</span>}
              </span>
            ))}
          </nav>
        )}
        <h1 className="page-header__title">{title}</h1>
        {subtitle && <p className="page-header__subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  );
}

export function Card({ title, icon: Icon, actions, children, className = '', padded = true }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="card__header">
          <h2 className="card__title">
            {Icon && <Icon size={18} aria-hidden="true" />}
            {title}
          </h2>
          {actions && <div className="card__actions">{actions}</div>}
        </div>
      )}
      <div className={padded ? 'card__body' : ''}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, hint, icon: Icon, tone = 'default' }) {
  return (
    <div className={`stat stat--${tone}`}>
      <div className="stat__top">
        <span className="stat__label">{label}</span>
        {Icon && (
          <span className="stat__icon">
            <Icon size={18} aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="stat__value">{value}</div>
      {hint && <div className="stat__hint">{hint}</div>}
    </div>
  );
}

export function Field({ label, htmlFor, error, hint, required, children }) {
  return (
    <div className={`field ${error ? 'field--error' : ''}`}>
      <label className="field__label" htmlFor={htmlFor}>
        {label}
        {required && <span className="field__req" aria-hidden="true">*</span>}
      </label>
      {children}
      {error ? (
        <p className="field__error" id={`${htmlFor}-error`}>{error}</p>
      ) : (
        hint && <p className="field__hint">{hint}</p>
      )}
    </div>
  );
}

export function DefinitionList({ items }) {
  return (
    <dl className="deflist">
      {items.map((item) => (
        <div className="deflist__row" key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
