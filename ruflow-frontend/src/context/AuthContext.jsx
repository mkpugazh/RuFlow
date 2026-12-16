import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { setGatewayOperator } from '../utils/apiClient';

const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    setGatewayOperator(user);
  }, [user]);

  const login = useCallback((profile) => {
    const normalizedEmail = String(profile?.email || '').trim().toLowerCase();
    const fallbackName = normalizedEmail
      ? normalizedEmail
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (ch) => ch.toUpperCase())
      : 'RuFlow Operator';

    const resolvedProfile = {
      id:
        profile?.id ||
        `usr_${normalizedEmail.replace(/[^a-z0-9]/g, '_') || Date.now()}`,
      name: String(profile?.name || '').trim() || fallbackName,
      email: normalizedEmail,
      role: profile?.role || 'OPERATOR',
      accountId: profile?.accountId || null,
      accountNumber: profile?.accountNumber || null,
    };

    setGatewayOperator(resolvedProfile);
    setUser(resolvedProfile);
  }, []);

  const logout = useCallback(() => {
    setGatewayOperator(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user && user.email),
      login,
      logout,
    }),
    [user, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}