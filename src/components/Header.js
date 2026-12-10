'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useFormStatus } from 'react-dom';
import { useAuth } from '../lib/authContext';
import { api } from '../lib/api';
import { logout } from '../app/actions/auth';
import { Database, PlusCircle, ChevronDown, LogOut, Shield, Loader2 } from 'lucide-react';

function LogoutSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full text-left px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-[#8F3B26] hover:bg-[#E07A5F]/15 transition-colors disabled:opacity-60"
    >
      {pending ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E07A5F]" />
      ) : (
        <LogOut className="w-3.5 h-3.5 text-[#E07A5F]" />
      )}
      <span>{pending ? 'Signing out...' : 'Sign Out'}</span>
    </button>
  );
}

export default function Header() {
  const { user } = useAuth();
  const [dbHealth, setDbHealth] = useState({ connected: false, mode: 'loading' });
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [timeStr, setTimeStr] = useState('');
  const menuRef = useRef(null);

  const displayName = user?.name || user?.full_name || 'Staff User';
  const displayRole = user?.role || user?.role_name || 'Staff';
  const displayEmail = user?.email || '';
  const currentRole = String(displayRole).trim().toLowerCase();
  const canCreateBooking = ['admin', 'manager', 'receptionist'].includes(currentRole);

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'U';

  useEffect(() => {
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

    function updateClock() {
      const now = new Date();
      setTimeStr(
        now.toLocaleTimeString('en-US', {
          hour12: true,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        })
      );
    }
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowUserMenu(false);
      }
    }
    if (showUserMenu) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showUserMenu]);

  return (
    <header className="h-16 bg-[#FBF8F3] px-6 lg:px-9 flex items-center justify-between sticky top-0 z-40 shadow-[0_2px_10px_rgba(31,78,95,0.05)] no-print">
      {/* Left: Time and DB indicator */}
      <div className="flex items-center gap-3">
        <div className="text-xs font-mono text-[#1F4E5F] bg-[#F4EFE6] px-3.5 py-1.5 rounded-full flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#8FBFB0]"></span>
          <span>PKT {timeStr || '16:00:00'}</span>
        </div>

        <Link
          href="/system"
          className={`flex items-center gap-1.5 text-xs font-mono px-3.5 py-1.5 rounded-full font-medium transition-colors ${
            dbHealth.connected
              ? 'bg-[#5FA392]/18 text-[#1E4D42] hover:bg-[#5FA392]/25'
              : 'bg-[#E9B949]/25 text-[#73530B] hover:bg-[#E9B949]/35'
          }`}
          title="View Database Health & System Info"
        >
          <Database className="w-3.5 h-3.5" />
          <span>{dbHealth.connected ? 'MySQL Connected' : 'Dev / Mock Mode'}</span>
        </Link>
      </div>

      {/* Right: Quick Action and Verified User Profile Menu */}
      <div className="flex items-center gap-3">
        {canCreateBooking && (
          <Link
            href="/reservations?action=new"
            className="btn-primary flex items-center gap-2 text-xs font-semibold px-4 py-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span>New Reservation</span>
          </Link>
        )}

        {/* User Profile Pill */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setShowUserMenu((prev) => !prev)}
            className="flex items-center gap-2.5 bg-[#F4EFE6] hover:bg-[#EAE3D6] text-[#22313A] px-3 py-1.5 rounded-full transition-colors"
          >
            <div className="w-7 h-7 rounded-full bg-[#1F4E5F] text-[#E8F1F0] flex items-center justify-center font-semibold text-xs">
              {initials}
            </div>
            <div className="text-left text-xs pr-1">
              <span className="font-semibold text-[#22313A] block leading-tight">
                {displayName}
              </span>
              <span className="text-[11px] text-[#6F7C82] block leading-none mt-0.5">
                {displayRole}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#6F7C82]" />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-60 card py-2 z-50 text-xs overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#1F4E5F]/10 space-y-1">
                <div className="font-semibold text-[#1F4E5F] text-sm leading-tight">
                  {displayName}
                </div>
                {displayEmail && (
                  <div className="text-[11px] text-[#6F7C82] font-mono truncate">
                    {displayEmail}
                  </div>
                )}
                <div className="pt-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#8FBFB0]/25 text-[#1F4E5F]">
                    <Shield className="w-3 h-3" />
                    {displayRole}
                  </span>
                </div>
              </div>

              <div className="pt-1">
                <form action={logout}>
                  <LogoutSubmitButton />
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
