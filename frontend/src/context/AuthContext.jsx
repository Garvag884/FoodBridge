import { createContext, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from '../api/client.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  const logout = () => { tokenStore.clear(); setUser(null); };

  /** path: 'login' | 'register' | 'demo' */
  const authenticate = async (path, body) => {
    const session = await api(`/auth/${path}`, { method: 'POST', body });
    tokenStore.set(session.token);
    setUser(session.user);
  };

  useEffect(() => {
    window.addEventListener('session-expired', logout);
    if (tokenStore.get()) {
      api('/auth/me').then((d) => setUser(d.user)).catch(() => {}).finally(() => setLoading(false));
    }
    return () => window.removeEventListener('session-expired', logout);
  }, []);

  return <AuthContext.Provider value={{ user, loading, authenticate, logout }}>{children}</AuthContext.Provider>;
}
