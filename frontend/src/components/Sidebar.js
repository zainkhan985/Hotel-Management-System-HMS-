'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
  Hotel
} from 'lucide-react';

const navItems = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Reservations', href: '/reservations', icon: CalendarCheck },
  { name: 'Rooms & Floors', href: '/rooms', icon: BedDouble },
  { name: 'Check-In / Out', href: '/stays', icon: KeyRound },
  { name: 'Guests Directory', href: '/guests', icon: Users },
  { name: 'Room Services & POS', href: '/services', icon: Utensils },
  { name: 'Billing & Invoices', href: '/billing', icon: ReceiptText },
  { name: 'Housekeeping Board', href: '/housekeeping', icon: Sparkles },
  { name: 'Reports & Analytics', href: '/analytics', icon: BarChart3 },
  { name: 'Staff Management', href: '/staff', icon: ShieldCheck },
  { name: 'DB & Integrity Check', href: '/system', icon: Database }
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-slate-900/95 border-r border-slate-800 flex flex-col flex-shrink-0 min-h-screen text-slate-300">
      {/* Brand Header */}
      <div className="h-16 flex items-center px-6 border-b border-slate-800 gap-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
          <Hotel className="w-5 h-5" />
        </div>
        <div>
          <span className="text-base font-bold tracking-tight text-white block">Grand Horizon</span>
          <span className="text-[11px] text-blue-400 font-medium tracking-wider uppercase block">Hotel System</span>
        </div>
      </div>

      {/* Nav List */}
      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Operational Modules
        </div>
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25 font-semibold'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-slate-800/80 bg-slate-950/40 text-xs text-slate-500">
        <div className="flex items-center justify-between mb-1">
          <span className="font-medium text-slate-400">HMS Engine</span>
          <span className="text-emerald-400 font-mono text-[11px]">v1.0 (MySQL 8)</span>
        </div>
        <p className="text-[11px] text-slate-500 truncate">17 Relational Tables Active</p>
      </div>
    </aside>
  );
}
