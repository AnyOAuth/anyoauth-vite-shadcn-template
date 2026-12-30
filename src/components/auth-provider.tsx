import * as React from 'react';
import { logout } from '@anyoauth/client';

import { api, ApiError, setUnauthorizedHandler } from '@/lib/api';
import type { Profile, UserRecord } from '@/lib/types';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  status: AuthStatus;
  profile: Profile | null;
  user: UserRecord | null;
  loadError: string | null;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<AuthStatus>('loading');
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [user, setUser] = React.useState<UserRecord | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      const data = await api<{ profile: Profile; user: UserRecord | null }>('/api/me');
      setProfile(data.profile);
      setUser(data.user);
      setLoadError(null);
      setStatus('authenticated');
    } catch (error) {
      setProfile(null);
      setUser(null);
      if (error instanceof ApiError && error.status === 401) {
        setLoadError(null);
      } else if (error instanceof ApiError) {
        setLoadError(error.message);
      }
      setStatus('anonymous');
    }
  }, []);

  React.useEffect(() => {
    // Any 401 from any API call sends the app back to the sign-in screen.
    setUnauthorizedHandler(() => {
      setProfile(null);
      setUser(null);
      setStatus('anonymous');
    });
    void refresh();
    return () => setUnauthorizedHandler(null);
  }, [refresh]);

  const signOut = React.useCallback(async () => {
    try {
      await logout('/api/auth');
    } catch {
      // Even if the network call fails, drop the local session view; the cookie may be gone.
    }
    setProfile(null);
    setUser(null);
    setStatus('anonymous');
  }, []);

  const value = React.useMemo<AuthContextValue>(
    () => ({ status, profile, user, loadError, signOut, refresh }),
    [status, profile, user, loadError, signOut, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
