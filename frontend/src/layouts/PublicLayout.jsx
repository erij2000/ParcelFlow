import { Suspense } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { LoadingBlock } from '../components/ui';
import { LayoutDashboard } from 'lucide-react';
import Logo from '../components/Logo';

/** Customer-facing shell for the public tracking pages (no operations menu). */
export default function PublicLayout() {
  return (
    <div className="public-shell">
      <header className="public-topbar">
        <Link to="/track" className="brand">
          <Logo size={28} />
          <span className="brand__name brand__name--dark">ParcelFlow</span>
          <span className="public-topbar__tag">Tracking</span>
        </Link>
        <Link to="/" className="btn btn--ghost btn--sm">
          <LayoutDashboard size={16} /> <span>Operations console</span>
        </Link>
      </header>
      <main id="main" className="public-content">
        <Suspense fallback={<LoadingBlock />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="public-footer">ParcelFlow · parcel delivery tracking</footer>
    </div>
  );
}
