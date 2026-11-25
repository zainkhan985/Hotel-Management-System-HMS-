'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '../lib/authContext';
import { api } from '../lib/api';
import { Database, PlusCircle, User, Shield, ChevronDown } from 'lucide-react';

export default function Header() {
  const { user, quickSwitchRole } = useAuth();
  const [dbHealth, setDbHealth] = useState({ connected: false, mode: 'loading' });
  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [timeStr, setTimeStr] = useState('');

  useEffect(() => {
    // Fetch DB status
    async function checkHealth() {
      try {
        const res = await api.getSystemHealth();
        if (res.success && res.system) {
          setDbHealth(res.system.db_status || {});
        }
      } catch (err) {
        setDbHealth({ connected: false, mode: 'disconnected' });
      }
    }
    checkHealth();

    // Clock updater
    function updateClock() {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString('en-US', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="h-16 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 px-6 flex items-center justify-between sticky top-0 z-40">
      {/* Left: Time and DB indicator */}
      <div className="flex items-center gap-4">
        <div className="text-xs font-mono text-slate-400 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700/60 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></span>
          <span>PKT (UTC+5): {timeStr || '16:00:00'}</span>
        </div>

        <Link
          href="/system"
          className={`flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg border transition ${
            dbHealth.connected
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
              : 'bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20'
          }`}
          title="Click to view Database Health & System Info"
        >
          <Database className="w-3.5 h-3.5" />
          <span className="font-medium">
            {dbHealth.connected ? 'MySQL 8.0 Active' : 'Dev / Mock Mode'}
          </span>
        </Link>
      </div>

      {/* Right: Quick Action and Role Switcher */}
      <div className="flex items-center gap-4">
        <Link
          href="/reservations?action=new"
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3.5 py-2 rounded-xl shadow-lg shadow-blue-600/20 transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>New Reservation</span>
        </Link>

        {/* Role Quick Switcher */}
        <div className="relative">
          <button
            onClick={() => setShowRoleMenu(!showRoleMenu)}
            className="flex items-center gap-3 bg-slate-800/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 px-3 py-1.5 rounded-xl transition"
          >
            <div className="w-7 h-7 rounded-lg bg-blue-600/30 text-blue-400 flex items-center justify-center font-bold text-xs">
              {user?.full_name ? user.full_name[0] : 'U'}
            </div>
            <div className="text-left text-xs">
              <span className="font-semibold text-white block leading-tight">{user?.full_name || 'Staff User'}</span>
              <span className="text-[11px] text-blue-400 block leading-none">{user?.role_name || 'Role'}</span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {showRoleMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-slate-900 border border-slate-700/80 rounded-xl shadow-2xl py-2 z-50 text-xs">
              <div className="px-3 py-1.5 border-b border-slate-800 text-slate-400 font-medium">
                Test Role-Based Access:
              </div>
              {[
                { role: 'Admin', desc: 'Full System, Billing Overrides' },
                { role: 'Manager', desc: 'Operations & Discounts' },
                { role: 'Receptionist', desc: 'Front Desk & Check-In' },
                { role: 'Housekeeping', desc: 'Room Cleaning & Status' }
              ].map((r) => (
                <button
                  key={r.role}
                  onClick={async () => {
                    await quickSwitchRole(r.role);
                    setShowRoleMenu(false);
                  }}
                  className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-800/80 transition ${
                    user?.role_name === r.role ? 'text-blue-400 font-semibold bg-blue-500/10' : 'text-slate-300'
                  }`}
                >
                  <div>
                    <span className="block font-medium">{r.role}</span>
                    <span className="text-[10px] text-slate-500 block">{r.desc}</span>
                  </div>
                  {user?.role_name === r.role && <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
