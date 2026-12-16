'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useFormStatus } from 'react-dom';
import { useAuth } from '../lib/authContext';
import { api } from '../lib/api';
import { logout } from '../app/actions/auth';
import { Database, PlusCircle, ChevronDown, LogOut, Shield, Loader2, Menu } from 'lucide-react';

function LogoutSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full text-left px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-[#8C3B2B] hover:bg-[#8C3B2B]/15 transition-colors disabled:opacity-60"
    >
      {pending ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8C3B2B]" />
      ) : (
        <LogOut className="w-3.5 h-3.5 text-[#8C3B2B]" />
      )}
      <span>{pending ? 'Signing out...' : 'Sign Out'}</span>
    </button>
  );
}

export default function Header({ onMenuClick }) {
  const { user } = useAuth();
  const [dbHealth, setDbHealth] = useState({ connected: false, mode: 'loading' });
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [timeStr, setTimeStr] = useState('');
  const menuRef = useRef(null);

  const displayName = user?.name || user?.full_name || 'Staff User';
  const displayRole = user?.role || user?.role_name || 'Staff';
  const displayEmail = user?.email || '';
  const currentRole = String(displayRole).trim().toLowerCase();
  const isAdmin = currentRole === 'admin';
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
    if (isAdmin) {
      checkHealth();
    }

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
    <header className="h-16 bg-[#F7F4EE] border-b border-[#D6CEC0] px-4 sm:px-6 lg:px-9 flex items-center justify-between sticky top-0 z-30 no-print">
      {/* Left: Mobile Menu + Time and DB indicator */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] text-[#202322] hover:bg-[#E6DFD1] transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden sm:flex text-xs font-mono text-[#202322] bg-[#EFEAE0] border border-[#D6CEC0] px-3.5 py-1.5 rounded-[4px] items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#3F5E4D]"></span>
          <span>PKT {timeStr || '16:00:00'}</span>
        </div>

        {isAdmin && (
          <Link
            href="/system"
            className={`flex items-center gap-1.5 text-[11px] sm:text-xs font-mono px-2.5 sm:px-3.5 py-1.5 rounded-[4px] border font-medium transition-colors ${
              dbHealth.connected
                ? 'bg-[#3F5E4D]/12 border-[#3F5E4D]/30 text-[#3F5E4D] hover:bg-[#3F5E4D]/20'
                : 'bg-[#9A6B2F]/15 border-[#9A6B2F]/30 text-[#9A6B2F] hover:bg-[#9A6B2F]/25'
            }`}
            title="View Database Health & System Info"
          >
            <Database className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="hidden md:inline">{dbHealth.connected ? 'MySQL Connected' : 'Dev / Mock Mode'}</span>
            <span className="md:hidden">{dbHealth.connected ? 'MySQL' : 'Mock'}</span>
          </Link>
        )}
      </div>

      {/* Right: Quick Action and Verified User Profile Menu */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {canCreateBooking && (
          <Link
            href="/reservations?action=new"
            className="btn-primary flex items-center gap-1.5 sm:gap-2 text-xs font-semibold px-2.5 sm:px-4 py-2"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">New Reservation</span>
            <span className="sm:hidden">Book</span>
          </Link>
        )}

        {/* User Profile Pill */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setShowUserMenu((prev) => !prev)}
            className="flex items-center gap-2 bg-[#EFEAE0] hover:bg-[#E6DFD1] border border-[#D6CEC0] text-[#202322] px-2 sm:px-3 py-1.5 rounded-[4px] transition-colors"
            aria-label="User menu"
          >
            <div className="w-7 h-7 rounded-[4px] bg-[#14213D] text-[#F7F4EE] flex items-center justify-center font-semibold text-xs shrink-0">
              {initials}
            </div>
            <div className="hidden sm:block text-left text-xs pr-1">
              <span className="font-semibold text-[#202322] block leading-tight">
                {displayName}
              </span>
              <span className="text-[11px] text-[#5C574F] block leading-none mt-0.5">
                {displayRole}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#5C574F] shrink-0" />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-60 card py-2 z-50 text-xs overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#14213D]/10 space-y-1">
                <div className="font-semibold text-[#14213D] text-sm leading-tight">
                  {displayName}
                </div>
                {displayEmail && (
                  <div className="text-[11px] text-[#5C574F] font-mono truncate">
                    {displayEmail}
                  </div>
                )}
                <div className="pt-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#C9C5BC]/25 text-[#14213D]">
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
