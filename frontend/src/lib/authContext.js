'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { logout } from '../app/actions/auth';

const AuthContext = createContext(null);
const DEFAULT_IDLE_MINUTES = 30;

export function AuthProvider({ initialUser = null, children }) {
  const [user, setUser] = useState(initialUser);

  useEffect(() => {
    setUser(initialUser || null);
  }, [initialUser]);

  useEffect(() => {
    if (!user?.staff_id) return;

    const parsedMinutes = Number(process.env.NEXT_PUBLIC_IDLE_TIMEOUT_MINUTES || DEFAULT_IDLE_MINUTES);
    const idleTimeoutMs = Math.max(1, Number.isFinite(parsedMinutes) ? parsedMinutes : DEFAULT_IDLE_MINUTES) * 60 * 1000;

    let idleTimer = null;
    let expiryTimer = null;
    let loggingOut = false;

    async function triggerAutoLogout() {
      if (loggingOut) return;
      loggingOut = true;
      setUser(null);
      try {
        await logout();
      } catch {
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      }
    }

    function resetIdleTimer() {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(triggerAutoLogout, idleTimeoutMs);
    }

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    let lastReset = 0;
    function onActivity() {
      const now = Date.now();
      if (now - lastReset < 10000) return;
      lastReset = now;
      resetIdleTimer();
    }

    resetIdleTimer();
    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));

    if (user.exp) {
      const msUntilExp = user.exp * 1000 - Date.now();
      if (msUntilExp <= 0) {
        triggerAutoLogout();
      } else {
        expiryTimer = setTimeout(triggerAutoLogout, msUntilExp);
      }
    }

    return () => {
      if (idleTimer) clearTimeout(idleTimer);
      if (expiryTimer) clearTimeout(expiryTimer);
      events.forEach((ev) => window.removeEventListener(ev, onActivity));
    };
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, loading: false }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
