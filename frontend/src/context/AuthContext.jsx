import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services/authApi';

const STORAGE_KEY = 'parcelflow_auth';

function readStoredAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.token ? parsed : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(readStoredAuth);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setAuth(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => logout();
    window.addEventListener('parcelflow:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('parcelflow:unauthorized', handleUnauthorized);
  }, [logout]);

  const login = useCallback(async ({ username, password, role }) => {
    const data = await authApi.login({ username, password, role });
    const session = {
      token: data.token,
      username: data.username,
      role: data.role,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    setAuth(session);
    return session;
  }, []);

  const value = useMemo(() => {
    const role = auth?.role || null;
    return {
      user: auth ? { username: auth.username, role: auth.role } : null,
      token: auth?.token || null,
      isAuthenticated: Boolean(auth?.token),
      isClient: role === 'CLIENT',
      isDriver: role === 'LIVREUR',
      isAdmin: role === 'ADMIN',
      login,
      logout,
    };
  }, [auth, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
