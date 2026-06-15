import { createContext, useContext, useMemo, useState } from 'react';

const AuthContext = createContext(null);

const USER_STORAGE_KEY = 'shetrust_user';
const AUTH_TOKEN_KEY = 'shetrust_auth_token';

function readStoredUser() {
  if (typeof localStorage === 'undefined') {
    return null;
  }

  const storedUser = localStorage.getItem(USER_STORAGE_KEY);
  if (!storedUser) {
    return null;
  }

  try {
    return normalizeUser(JSON.parse(storedUser));
  } catch {
    return null;
  }
}

function normalizeUser(user) {
  if (!user) {
    return null;
  }

  return {
    ...user,
    pseudonym: user.pseudonym || null,
    reputationLevel: user.reputationLevel || 'new_contributor',
    reputationScore: Number.isFinite(Number(user.reputationScore))
      ? Number(user.reputationScore)
      : 0,
    contributionCount: Number.isFinite(Number(user.contributionCount))
      ? Number(user.contributionCount)
      : 0
  };
}

function writeStoredUser(user) {
  if (typeof localStorage === 'undefined') {
    return;
  }

  if (!user) {
    localStorage.removeItem(USER_STORAGE_KEY);
    return;
  }

  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(() => readStoredUser());

  function setUser(nextUser) {
    const normalizedUser = normalizeUser(nextUser);
    setUserState(normalizedUser);
    writeStoredUser(normalizedUser);
  }

  function logout() {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }

    setUser(null);
  }

  const value = useMemo(
    () => ({
      user,
      setUser,
      logout,
      isAuthenticated: Boolean(user)
    }),
    [user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return context;
}

export default AuthContext;
