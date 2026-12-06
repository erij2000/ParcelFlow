import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, LogIn, Package, Search, ShieldCheck, Truck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { describeError } from '../utils/errorMessages';
import { AVAILABLE_DRIVERS } from '../utils/drivers';
import Logo from '../components/Logo';
import { Card, Spinner } from '../components/ui';

const DEMO_ACTORS = [
  { label: 'Client · Ahmed', username: 'client.ahmed', password: 'password123', role: 'CLIENT', icon: User },
  { label: 'Client · Hela', username: 'client.hela', password: 'password123', role: 'CLIENT', icon: User },
  { label: 'Livreur · Karim', username: AVAILABLE_DRIVERS[0].username, password: 'password123', role: 'LIVREUR', icon: Truck },
  { label: 'Livreur · Mohamed', username: AVAILABLE_DRIVERS[1].username, password: 'password123', role: 'LIVREUR', icon: Truck },
  { label: 'Administrateur (Lecture seule)', username: 'erij.admin', password: 'password123', role: 'ADMIN', icon: ShieldCheck },
];

export default function LoginPage() {
  useDocumentTitle('Sign in');
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [username, setUsername] = useState('client.ahmed');
  const [password, setPassword] = useState('password123');
  const [role, setRole] = useState('CLIENT');
  const [pending, setPending] = useState(false);

  const submit = async (creds) => {
    setPending(true);
    try {
      const session = await login(creds);
      toast.success('Connecté', `${session.username} (${session.role})`);
      const target = session.role === 'LIVREUR' && from === '/' ? '/driver' : from;
      navigate(target, { replace: true });
    } catch (error) {
      toast.error('Échec de connexion', describeError(error));
    } finally {
      setPending(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submit({ username: username.trim(), password, role });
  };

  return (
    <div className="public-shell">
      <header className="public-topbar">
        <Link to="/track" className="brand">
          <Logo />
          <span className="brand__name brand__name--dark">ParcelFlow</span>
        </Link>
        <Link to="/track" className="btn btn--ghost btn--sm">
          <Search size={15} /> Public tracking
        </Link>
      </header>

      <main className="page" style={{ maxWidth: 480, margin: '1.5rem auto', width: '100%' }}>
        <Card title="Connexion à ParcelFlow" icon={Lock}>
          <form onSubmit={handleFormSubmit} style={{ display: 'grid', gap: '1rem' }}>
            <div className="field">
              <label className="field__label" htmlFor="login-username">Nom d&apos;utilisateur</label>
              <input
                id="login-username"
                className="input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
              />
            </div>

            <div className="field">
              <label className="field__label" htmlFor="login-password">Mot de passe</label>
              <input
                id="login-password"
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <div className="field">
              <label className="field__label" htmlFor="login-role">Profil</label>
              <select id="login-role" className="input" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="CLIENT">Client — Envoyer et suivre mes colis</option>
                <option value="LIVREUR">Livreur — Gérer mes livraisons</option>
                <option value="ADMIN">Administrateur — Supervision (lecture seule)</option>
              </select>
            </div>

            <button className="btn btn--primary btn--block" type="submit" disabled={pending}>
              {pending ? <Spinner size={16} label="Connexion…" /> : <><LogIn size={16} /> Se connecter</>}
            </button>
          </form>

          <hr className="divider" />
          <p className="field__label" style={{ marginBottom: '0.5rem' }}>Accès rapide par profil :</p>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            {DEMO_ACTORS.map((actor) => {
              const Icon = actor.icon;
              return (
                <button
                  key={actor.username}
                  type="button"
                  className="btn btn--secondary btn--sm"
                  disabled={pending}
                  onClick={() => submit(actor)}
                  style={{ justifyContent: 'flex-start', gap: '0.5rem' }}
                >
                  <Icon size={15} /> <span>{actor.label}</span>
                </button>
              );
            })}
          </div>
        </Card>

        <p
          className="muted small"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', marginTop: '1rem' }}
        >
          <Package size={15} aria-hidden="true" />
          <span>
            Le suivi public par référence reste accessible sans connexion via <Link to="/track">/track</Link>.
          </span>
        </p>
      </main>
    </div>
  );
}
