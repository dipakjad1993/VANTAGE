import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { ROLE_KEY, ROLE_VIEWS, type RoleKey } from '../config/app';

type RoleContextValue = {
  role: RoleKey;
  setRole: (role: RoleKey) => void;
  allowed: string[];
  canAccess: (path: string) => boolean;
};

const RoleContext = createContext<RoleContextValue | undefined>(undefined);

function initialRole(): RoleKey {
  try {
    const raw = window.localStorage.getItem(ROLE_KEY) as RoleKey | null;
    return raw && raw in ROLE_VIEWS ? raw : 'all';
  } catch {
    return 'all';
  }
}

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<RoleKey>(initialRole);

  const setRole = useCallback((next: RoleKey) => {
    setRoleState(next);
    try {
      window.localStorage.setItem(ROLE_KEY, next);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const allowed = ROLE_VIEWS[role].paths;
  const canAccess = useCallback(
    (path: string) => allowed.length === 0 || allowed.some((p) => path === p || path.startsWith(`${p}/`)),
    [allowed],
  );

  const value = useMemo<RoleContextValue>(() => ({ role, setRole, allowed, canAccess }), [role, setRole, allowed, canAccess]);

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used within RoleProvider');
  return ctx;
}
