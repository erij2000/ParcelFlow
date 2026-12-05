import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  PackagePlus,
  Truck,
  Search,
  Menu,
  X,
  ExternalLink,
} from 'lucide-react';
import { useGatewayHealth } from '../hooks/useGatewayHealth';
import Logo from '../components/Logo';
import { LoadingBlock } from '../components/ui';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/orders', label: 'Orders', icon: Package, end: true },
  { to: '/orders/new', label: 'New order', icon: PackagePlus },
  { to: '/driver', label: 'Driver console', icon: Truck },
];

function GatewayStatus() {
  const { data, isError, isLoading } = useGatewayHealth();
  const up = !isError && data?.status === 'UP';
  const label = isLoading ? 'Checking gateway…' : up ? 'Gateway online' : 'Gateway unreachable';
  return (
    <span
      className={`conn ${isLoading ? 'conn--pending' : up ? 'conn--up' : 'conn--down'}`}
      title="Status of the API Gateway (GET /actuator/health on port 8080)"
    >
      <span className="conn__dot" aria-hidden="true" />
      <span className="conn__label">{label}</span>
    </span>
  );
}

export default function AppLayout() {
  // The menu is "open" only for the page it was opened on, so navigating closes it.
  const location = useLocation();
  const [openOn, setOpenOn] = useState(null);
  const open = openOn === location.pathname;
  const setOpen = (value) => setOpenOn(value ? location.pathname : null);

  return (
    <div className={`shell ${open ? 'shell--nav-open' : ''}`}>
      <a href="#main" className="skip-link">Skip to content</a>
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sidebar__brand">
          <Link to="/" className="brand">
            <Logo />
            <span className="brand__name">ParcelFlow</span>
          </Link>
          <button className="icon-btn sidebar__close" onClick={() => setOpen(false)} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>

        <p className="sidebar__section">Operations</p>
        <nav className="sidebar__nav">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <p className="sidebar__section">Customers</p>
        <nav className="sidebar__nav">
          <NavLink to="/track" className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}>
            <Search size={18} aria-hidden="true" />
            <span>Public tracking</span>
            <ExternalLink size={14} className="nav-link__extra" aria-hidden="true" />
          </NavLink>
        </nav>

        <div className="sidebar__footer">
          <p>REST · SOAP · gRPC</p>
          <p className="muted">via API Gateway :8080</p>
        </div>
      </aside>

      <div className="sidebar-scrim" onClick={() => setOpen(false)} aria-hidden="true" />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn topbar__menu" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
          <Link to="/" className="brand topbar__brand">
            <Logo size={26} />
            <span className="brand__name brand__name--dark">ParcelFlow</span>
          </Link>
          <div className="topbar__spacer" />
          <GatewayStatus />
          <Link to="/orders/new" className="btn btn--primary btn--sm topbar__cta">
            <PackagePlus size={16} /> <span>New order</span>
          </Link>
        </header>
        <main id="main" className="content" tabIndex={-1}>
          <Suspense fallback={<LoadingBlock />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
