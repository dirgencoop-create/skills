import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';

export interface Me {
  user: { id: string; email: string; name: string } | null;
  hasAccess?: boolean;
  hasProfile?: boolean;
}

interface AuthCtx {
  me: Me | null; // null = cargando
  refresh: () => Promise<Me>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const refresh = useCallback(async () => {
    try {
      const m = await api.get<Me>('/auth/me');
      setMe(m);
      return m;
    } catch {
      const m = { user: null };
      setMe(m);
      return m;
    }
  }, []);
  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => undefined);
    setMe({ user: null });
  }, []);

  useEffect(() => {
    refresh();
    const onNoAccess = () => setMe((m) => (m ? { ...m, hasAccess: false } : m));
    const onUnauth = () => setMe({ user: null });
    window.addEventListener('mu:no-access', onNoAccess);
    window.addEventListener('mu:unauthorized', onUnauth);
    return () => {
      window.removeEventListener('mu:no-access', onNoAccess);
      window.removeEventListener('mu:unauthorized', onUnauth);
    };
  }, [refresh]);

  return <Ctx.Provider value={{ me, refresh, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

export function useConfig() {
  const [cfg, setCfg] = useState<{ checkoutUrl: string | null; priceLabel: string } | null>(null);
  useEffect(() => { api.get<{ checkoutUrl: string | null; priceLabel: string }>('/config').then(setCfg).catch(() => setCfg({ checkoutUrl: null, priceLabel: 'USD 9,90' })); }, []);
  return cfg;
}
