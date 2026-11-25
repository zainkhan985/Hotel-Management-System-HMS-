'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '../lib/api';
import StatusBadge from '../components/StatusBadge';
import {
  BedDouble,
  Users,
  CalendarCheck,
  Clock,
  Sparkles,
  Receipt,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  LogIn,
  LogOut,
  RefreshCw
} from 'lucide-react';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function loadDashboard() {
    try {
      setRefreshing(true);
      const res = await api.getDashboard();
      if (res.success) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin"></div>
          <p className="text-sm text-slate-400">Loading operations dashboard...</p>
        </div>
      </div>
    );
  }

  const summary = data?.summary || {};
  const arrivals = data?.arrivalsToday || [];
  const departures = data?.departuresToday || [];
  const overdue = data?.overdueDepartures || [];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-blue-950/60 via-slate-900 to-indigo-950/40 p-6 rounded-2xl border border-blue-900/40 shadow-xl">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Front Desk Operations</h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time hotel room status, arrivals, departures, and operational counters.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={loadDashboard}
            disabled={refreshing}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium px-3.5 py-2 rounded-xl border border-slate-700 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/reservations?action=new"
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-lg shadow-blue-600/20 transition"
          >
            <span>+ Book Room</span>
          </Link>
        </div>
      </div>

      {/* Overdue alert if any */}
      {overdue.length > 0 && (
        <div className="bg-rose-500/10 border border-rose-500/30 p-4 rounded-xl flex items-center justify-between gap-4 text-rose-300 text-sm">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0" />
            <div>
              <span className="font-semibold">{overdue.length} Overdue Departure(s) Detected: </span>
              <span>Guests are still in-house past their scheduled check-out date.</span>
            </div>
          </div>
          <Link
            href="/stays"
            className="text-xs bg-rose-500/20 hover:bg-rose-500/30 px-3 py-1.5 rounded-lg border border-rose-500/30 font-medium transition flex-shrink-0"
          >
            Review Stays &rarr;
          </Link>
        </div>
      )}

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {/* Rooms Available */}
        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Available</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <BedDouble className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">{summary.rooms_available || 0}</span>
            <span className="text-xs text-slate-500">/ {summary.total_rooms || 0} rooms</span>
          </div>
          <div className="mt-2 text-[11px] text-emerald-400 flex items-center gap-1 font-medium">
            Ready for check-in
          </div>
        </div>

        {/* Occupied */}
        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Occupied</span>
            <div className="w-8 h-8 rounded-lg bg-rose-500/15 text-rose-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">{summary.rooms_occupied || 0}</span>
            <span className="text-xs text-slate-400 font-medium">({summary.occupancy_rate || 0}%)</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 truncate">
            {summary.in_house_rooms || 0} in-house stay(s)
          </div>
        </div>

        {/* Cleaning */}
        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Cleaning</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">{summary.rooms_cleaning || 0}</span>
          </div>
          <div className="mt-2 text-[11px] text-amber-400 font-medium">
            {summary.open_cleaning_tasks || 0} task(s) active
          </div>
        </div>

        {/* Arrivals Today */}
        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Arrivals Today</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/15 text-blue-400 flex items-center justify-center">
              <LogIn className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">{summary.arrivals_today || 0}</span>
          </div>
          <div className="mt-2 text-[11px] text-blue-400 font-medium">
            Expected today
          </div>
        </div>

        {/* Unpaid Invoices */}
        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl shadow-sm col-span-2 md:col-span-4 lg:col-span-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Unpaid Invoices</span>
            <div className="w-8 h-8 rounded-lg bg-purple-500/15 text-purple-400 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">{summary.unpaid_invoices || 0}</span>
          </div>
          <div className="mt-2 text-[11px] text-purple-400 font-medium">
            Issued status
          </div>
        </div>
      </div>

      {/* Main Operational Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Arrivals Today */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <LogIn className="w-5 h-5 text-blue-400" />
              <h2 className="text-base font-semibold text-white">Today&apos;s Arrivals</h2>
              <span className="text-xs bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full font-mono">
                {arrivals.length}
              </span>
            </div>
            <Link href="/stays" className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1">
              Check-In Desk <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {arrivals.length === 0 ? (
            <div className="text-center py-10 text-slate-500 text-sm">
              <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-slate-600" />
              No pending arrivals scheduled for today.
            </div>
          ) : (
            <div className="space-y-3">
              {arrivals.map((arr) => (
                <div
                  key={arr.reservation_id}
                  className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between gap-3 hover:border-slate-600 transition"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white text-sm">{arr.guest_name}</span>
                      <span className="text-[11px] font-mono text-slate-400 bg-slate-900 px-1.5 py-0.5 rounded">
                        {arr.code}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-1 flex items-center gap-3">
                      <span>Phone: {arr.guest_phone}</span>
                      <span>Rooms: {arr.rooms || 'Assigned'}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={arr.status} />
                    <Link
                      href={`/stays?resId=${arr.reservation_id}`}
                      className="text-xs bg-blue-600 hover:bg-blue-500 text-white font-medium px-3 py-1.5 rounded-lg transition"
                    >
                      Check In
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Departures Today */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <LogOut className="w-5 h-5 text-amber-400" />
              <h2 className="text-base font-semibold text-white">Today&apos;s Departures</h2>
              <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-mono">
                {departures.length}
              </span>
            </div>
            <Link href="/stays" className="text-xs text-amber-400 hover:text-amber-300 font-medium flex items-center gap-1">
              Checkout Desk <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {departures.length === 0 ? (
            <div className="text-center py-10 text-slate-500 text-sm">
              <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-slate-600" />
              No guests scheduled to check out today.
            </div>
          ) : (
            <div className="space-y-3">
              {departures.map((dep) => (
                <div
                  key={dep.stay_id || dep.reservation_id}
                  className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between gap-3 hover:border-slate-600 transition"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white text-sm">{dep.guest_name}</span>
                      <span className="text-[11px] font-mono text-slate-400 bg-slate-900 px-1.5 py-0.5 rounded">
                        Room {dep.room_number}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      Reservation: {dep.code} &bull; Phone: {dep.guest_phone}
                    </div>
                  </div>
                  <Link
                    href={`/billing?resId=${dep.reservation_id}`}
                    className="text-xs bg-amber-600 hover:bg-amber-500 text-white font-medium px-3 py-1.5 rounded-lg transition"
                  >
                    Check Out &amp; Bill
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
