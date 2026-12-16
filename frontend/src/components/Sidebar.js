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
  Database,
  X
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

export default function Sidebar({ isOpen = false, onClose }) {
  const pathname = usePathname();
  const { user, loading } = useAuth();

  const currentRole = String(user?.role_name || user?.role || 'admin')
    .trim()
    .toLowerCase();

  const visibleNavItems = loading
    ? navItems
    : navItems.filter((item) => item.roles.includes(currentRole));

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden no-print"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`sidebar w-64 flex flex-col flex-shrink-0 min-h-screen no-print fixed inset-y-0 left-0 z-50 transform transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-18 py-4 flex items-center justify-between px-5 border-b border-[#383D3A] gap-3">
          <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-[4px] bg-[#383D3A] border border-[#C9C5BC]/30 flex items-center justify-center flex-shrink-0">
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5 text-[#C9C5BC]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3L4 8v11h16V8l-8-5z" />
            <path d="M9 19v-6h6v6" className="text-[#9A7B4F]" stroke="currentColor" />
          </svg>
        </div>
        <div className="min-w-0">
          <span className="font-editorial text-[14px] tracking-[0.12em] uppercase text-[#EEECE6] block leading-tight">
            AURELMONT HOUSE
          </span>
            <span className="text-[10px] uppercase tracking-[0.14em] text-[#C9C5BC] font-medium block mt-0.5">
              Domaine d&apos;Aurelmont
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav List */}
      <nav className="flex-1 py-5 px-3 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#EEECE6]/55">
          Front Desk &amp; House
        </div>
        {visibleNavItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => onClose && onClose()}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-[13px] transition-colors ${
                isActive
                  ? 'active font-semibold'
                  : 'text-[#EEECE6]/80 hover:text-white hover:bg-white/[0.07]'
              }`}
            >
              <Icon
                className={`w-4 h-4 flex-shrink-0 ${
                  isActive ? 'text-[#C9C5BC]' : 'text-[#EEECE6]/60'
                }`}
              />
              <span className="truncate">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-[#383D3A] bg-black/15 text-xs text-[#EEECE6]/75">
        <div className="flex items-center justify-between mb-1">
          <span className="font-medium text-[#EEECE6]">Estate Operations</span>
          <span className="text-[#C9C5BC] font-mono text-[11px] font-medium">MySQL 8.0</span>
        </div>
        <p className="text-[11px] text-[#EEECE6]/55 truncate">Aurelmont House PMS</p>
      </div>
    </aside>
    </>
  );
}
