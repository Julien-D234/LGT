import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import type { Permission, User } from '@ticketing/shared';
import { apiFetch } from '../api/client';

interface AuthContextValue {
  dbUser: User | null;
  permissions: Permission[];
  loading: boolean;
  error: string | null;
  hasPermission: (...perms: Permission[]) => boolean;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }): JSX.Element {
  const { isAuthenticated, isLoading, getAccessTokenSilently } = useAuth0();
  const [dbUser, setDbUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    if (!isAuthenticated) {
      setDbUser(null);
      setPermissions([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const token = await getAccessTokenSilently();
      const data = await apiFetch<{ user: User; permissions: Permission[] }>('/auth/me', undefined, token);
      setDbUser(data.user);
      setPermissions(data.permissions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
      setDbUser(null);
      setPermissions([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, getAccessTokenSilently]);

  useEffect(() => {
    if (!isLoading) void refresh();
  }, [isLoading, refresh]);

  const value = useMemo<AuthContextValue>(
    () => ({
      dbUser,
      permissions,
      loading: isLoading || loading,
      error,
      hasPermission: (...perms: Permission[]) => perms.some((p) => permissions.includes(p)),
      refresh,
    }),
    [dbUser, permissions, isLoading, loading, error, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
