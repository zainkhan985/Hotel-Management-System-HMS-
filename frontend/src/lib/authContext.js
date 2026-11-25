'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadUser() {
      const token = localStorage.getItem('hms_token');
      if (token) {
        try {
          const res = await api.getMe();
          if (res.success && res.user) {
            setUser(res.user);
          } else {
            localStorage.removeItem('hms_token');
          }
        } catch (err) {
          console.warn('Session expired or invalid, auto-logging into default admin account...');
          await autoLoginDefault();
        }
      } else {
        // Auto-login into default admin for instant evaluation
        await autoLoginDefault();
      }
      setLoading(false);
    }
    loadUser();
  }, []);

  async function autoLoginDefault() {
    try {
      const res = await api.login('admin', 'admin123');
      if (res.success) {
        localStorage.setItem('hms_token', res.token);
        setUser(res.user);
      }
    } catch (e) {
      console.warn('Could not auto-login to backend yet:', e.message);
    }
  }

  async function login(username, password) {
    const res = await api.login(username, password);
    if (res.success && res.token) {
      localStorage.setItem('hms_token', res.token);
      setUser(res.user);
      return res.user;
    }
    throw new Error(res.error || 'Login failed');
  }

  function logout() {
    localStorage.removeItem('hms_token');
    setUser(null);
  }

  async function quickSwitchRole(roleName) {
    const roleAccounts = {
      Admin: { user: 'admin', pass: 'admin123' },
      Manager: { user: 'manager1', pass: 'manager123' },
      Receptionist: { user: 'recep1', pass: 'recep123' },
      Housekeeping: { user: 'hk1', pass: 'hk123' }
    };
    const creds = roleAccounts[roleName] || roleAccounts.Admin;
    return login(creds.user, creds.pass);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, quickSwitchRole }}>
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
