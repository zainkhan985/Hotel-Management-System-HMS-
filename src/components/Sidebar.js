'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '../lib/authContext';
import {
  LayoutDashboard,
  CalendarCheck,
  BedDouble,
  KeyRound,
  Users,
  Utensils,
  ReceiptText,
  Sparkles,
  BarChart3,
  ShieldCheck,
  Database
} from 'lucide-react';

const navItems = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard, roles: ['admin', 'manager', 'receptionist', 'accountant'] },
  { name: 'Reservations', href: '/reservations', icon: CalendarCheck, roles: ['admin', 'manager', 'receptionist'] },
  { name: 'Rooms & Floors', href: '/rooms', icon: BedDouble, roles: ['admin', 'manager', 'receptionist', 'housekeeping', 'housekeeper'] },
  { name: 'Check-In / Out', href: '/stays', icon: KeyRound, roles: ['admin', 'manager', 'receptionist'] },
  { name: 'Guests Directory', href: '/guests', icon: Users, roles: ['admin', 'manager', 'receptionist'] },
  { name: 'Room Services & POS', href: '/services', icon: Utensils, roles: ['admin', 'manager', 'receptionist'] },
  { name: 'Billing & Invoices', href: '/billing', icon: ReceiptText, roles: ['admin', 'manager', 'receptionist', 'accountant'] },
  { name: 'Housekeeping Board', href: '/housekeeping', icon: Sparkles, roles: ['admin', 'manager', 'receptionist', 'housekeeping', 'housekeeper'] },
  { name: 'Reports & Analytics', href: '/analytics', icon: BarChart3, roles: ['admin', 'manager', 'accountant'] },
  { name: 'Staff Management', href: '/staff', icon: ShieldCheck, roles: ['admin'] },
  { name: 'DB & Integrity Check', href: '/system', icon: Database, roles: ['admin'] }
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, loading } = useAuth();

  const currentRole = String(user?.role_name || user?.role || 'admin')
    .trim()
    .toLowerCase();

  const visibleNavItems = loading
    ? navItems
    : navItems.filter((item) => item.roles.includes(currentRole));

  return (
    <aside className="sidebar w-64 flex flex-col flex-shrink-0 min-h-screen no-print">
      {/* Brand Header */}
      <div className="h-18 py-4 flex items-center px-5 border-b border-white/10 gap-3">
        <div className="w-9 h-9 rounded-[10px] bg-white/10 flex items-center justify-center flex-shrink-0">
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5 text-[#8FBFB0]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 15c2.5 0 3.5-2 6-2s3.5 2 6 2 3.5-2 6-2" />
            <path d="M3 19c2.5 0 3.5-2 6-2s3.5 2 6 2 3.5-2 6-2" />
            <circle cx="12" cy="8" r="3.5" className="text-[#E07A5F]" stroke="currentColor" />
          </svg>
        </div>
        <div className="min-w-0">
          <span className="font-editorial text-[16px] tracking-tight text-white block leading-tight">
            Grand Horizon
          </span>
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#8FBFB0] font-semibold block mt-0.5">
            Sand &amp; Sea Resort
          </span>
        </div>
      </div>

      {/* Nav List */}
      <nav className="flex-1 py-5 px-3 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#E8F1F0]/55">
          Front Desk &amp; House
        </div>
        {visibleNavItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-[13px] transition-colors ${
                isActive
                  ? 'active font-semibold'
                  : 'text-[#E8F1F0]/80 hover:text-white hover:bg-white/[0.07]'
              }`}
            >
              <Icon
                className={`w-4 h-4 flex-shrink-0 ${
                  isActive ? 'text-[#8FBFB0]' : 'text-[#E8F1F0]/60'
                }`}
              />
              <span className="truncate">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-white/10 bg-black/10 text-xs text-[#E8F1F0]/75">
        <div className="flex items-center justify-between mb-1">
          <span className="font-medium text-[#E8F1F0]">Front Desk PMS</span>
          <span className="text-[#8FBFB0] font-mono text-[11px] font-medium">MySQL 8.0</span>
        </div>
        <p className="text-[11px] text-[#E8F1F0]/55 truncate">17 Relational Tables Connected</p>
      </div>
    </aside>
  );
}
