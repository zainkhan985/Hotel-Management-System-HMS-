'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '../lib/api';
import StatusBadge from '../components/StatusBadge';
import {
  ArrowUpRight,
  AlertTriangle,
  RefreshCw,
  LogIn,
  LogOut,
  Sparkles,
  Utensils,
  ReceiptText,
  KeyRound,
  Ban,
  CheckCircle2
} from 'lucide-react';

function CoastalCalmIllustration() {
  return (
    <svg
      viewBox="0 0 64 44"
      className="w-14 h-10 mx-auto mb-3 text-[#C9C5BC]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="32" cy="15" r="5" className="text-[#9A6B2F]" stroke="currentColor" />
      <path d="M12 28c4 0 6-3 10-3s6 3 10 3 6-3 10-3 6 3 10 3" />
      <path d="M16 35c4 0 5-2.5 8-2.5s5 2.5 8 2.5 5-2.5 8-2.5 5 2.5 8 2.5" className="text-[#14213D]/40" stroke="currentColor" />
    </svg>
  );
}

const ticketTheme = {
  available: {
    box: 'bg-[#3F5E4D]/[0.14] hover:bg-[#3F5E4D]/[0.20]',
    pill: 'bg-[#3F5E4D]/25 text-[#3F5E4D]',
    dot: 'bg-[#3F5E4D]',
    statusLabel: 'Clean · Free'
  },
  occupied: {
    box: 'bg-[#8C3B2B]/[0.14] hover:bg-[#8C3B2B]/[0.20]',
    pill: 'bg-[#8C3B2B]/25 text-[#8C3B2B]',
    dot: 'bg-[#8C3B2B]',
    statusLabel: 'Occupied'
  },
  cleaning: {
    box: 'bg-[#9A6B2F]/[0.20] hover:bg-[#9A6B2F]/[0.28]',
    pill: 'bg-[#9A6B2F]/35 text-[#9A6B2F]',
    dot: 'bg-[#9A6B2F]',
    statusLabel: 'Cleaning'
  },
  maintenance: {
    box: 'bg-[#5C574F]/[0.14] hover:bg-[#5C574F]/[0.20]',
    pill: 'bg-[#5C574F]/22 text-[#202322]',
    dot: 'bg-[#5C574F]',
    statusLabel: 'Maintenance'
  }
};

function getShiftLabel() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Morning Shift';
  if (hr < 18) return 'Afternoon Shift';
  return 'Evening Shift';
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [inHouse, setInHouse] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [serviceQueue, setServiceQueue] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [queueTab, setQueueTab] = useState('arrivals');
  const [alertTab, setAlertTab] = useState('overdue');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function loadDashboard() {
    try {
      setRefreshing(true);
      const [dashRes, roomsRes, stayRes, taskRes, svcRes, invRes] = await Promise.allSettled([
        api.getDashboard(),
        api.getRooms(),
        api.getInHouseStays(),
        api.getHousekeepingTasks(),
        api.getServiceQueue(),
        api.getInvoices()
      ]);

      if (dashRes.status === 'fulfilled' && dashRes.value?.success) {
        const dashData = dashRes.value.data;
        setData(dashData);

        if ((dashData?.overdueDepartures || []).length > 0) {
          setAlertTab('overdue');
        } else if ((dashData?.unpaidInvoicesList || []).length > 0) {
          setAlertTab('unpaid');
        } else if ((dashData?.cancelledOrNoShow || []).length > 0) {
          setAlertTab('cancelled');
        }
      }
      if (roomsRes.status === 'fulfilled' && roomsRes.value?.success) {
        const uniqueRooms = Array.from(
          new Map((roomsRes.value.data || []).map((r) => [r.room_id, r])).values()
        );
        setRooms(uniqueRooms);
      }
      if (stayRes.status === 'fulfilled' && stayRes.value?.success) {
        setInHouse(stayRes.value.data || []);
      }
      if (taskRes.status === 'fulfilled' && taskRes.value?.success) {
        setTasks(taskRes.value.data || []);
      }
      if (svcRes.status === 'fulfilled' && svcRes.value?.success) {
        setServiceQueue(svcRes.value.data || []);
      }
      if (invRes.status === 'fulfilled' && invRes.value?.success) {
        setInvoices(invRes.value.data || []);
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
          <div className="w-8 h-8 border-2 border-[#C9C5BC]/40 border-t-[#14213D] rounded-full animate-spin"></div>
          <p className="text-sm text-[#5C574F]">Loading coastal floor rack &amp; shift log...</p>
        </div>
      </div>
    );
  }

  const summary = data?.summary || {};
  const arrivals = data?.arrivalsToday || [];
  const departures = data?.departuresToday || [];
  const overdue = data?.overdueDepartures || [];
  const unpaidInvoicesList = data?.unpaidInvoicesList || [];
  const cancelledOrNoShow = data?.cancelledOrNoShow || [];

  const totalAlerts = overdue.length + unpaidInvoicesList.length + cancelledOrNoShow.length;

  const totalRooms = Number(summary.total_rooms || rooms.length || 0);
  const availableRooms = Number(summary.rooms_available || 0);
  const occupiedRooms = Number(summary.rooms_occupied || 0);
  const cleaningRooms = Number(summary.rooms_cleaning || 0);
  const maintenanceRooms = Number(summary.rooms_maintenance || 0);
  const occupancyRate = Number(summary.occupancy_rate || 0);

  const occPct = totalRooms > 0 ? (occupiedRooms / totalRooms) * 100 : 0;
  const cleanPct = totalRooms > 0 ? (cleaningRooms / totalRooms) * 100 : 0;
  const maintPct = totalRooms > 0 ? (maintenanceRooms / totalRooms) * 100 : 0;
  const availPct = totalRooms > 0 ? (availableRooms / totalRooms) * 100 : 0;

  const stayByRoom = new Map();
  inHouse.forEach((s) => {
    if (s.room_number) stayByRoom.set(String(s.room_number), s);
  });

  const taskByRoom = new Map();
  tasks.forEach((t) => {
    if (t.status !== 'done' && t.room_number) {
      taskByRoom.set(String(t.room_number), t);
    }
  });

  const floorMap = {};
  rooms.forEach((room) => {
    const f = room.floor || '1';
    if (!floorMap[f]) floorMap[f] = [];
    floorMap[f].push(room);
  });
  const sortedFloors = Object.keys(floorMap).sort((a, b) => Number(a) - Number(b));

  const feedEvents = [];
  inHouse.slice(0, 4).forEach((s) => {
    feedEvents.push({
      id: `stay-${s.stay_id}`,
      icon: KeyRound,
      dot: 'bg-[#8C3B2B]',
      title: `Room ${s.room_number} occupied by ${s.guest_name}`,
      meta: `${s.res_code} · Dep ${s.check_out_date}`,
      time: s.actual_check_in ? String(s.actual_check_in).slice(0, 16) : 'In-House',
      href: '/stays'
    });
  });

  serviceQueue.slice(0, 4).forEach((o) => {
    feedEvents.push({
      id: `svc-${o.order_id}`,
      icon: Utensils,
      dot: 'bg-[#C9C5BC]',
      title: `${o.service_name} (×${o.quantity}) — Room ${o.room_number}`,
      meta: `PKR ${Number(o.line_total || 0).toLocaleString()} · ${o.status}`,
      time: o.ordered_at ? String(o.ordered_at).slice(0, 16) : 'Recent',
      href: '/services'
    });
  });

  tasks.slice(0, 4).forEach((t) => {
    feedEvents.push({
      id: `hk-${t.task_id}`,
      icon: Sparkles,
      dot: t.status === 'done' ? 'bg-[#3F5E4D]' : 'bg-[#9A6B2F]',
      title:
        t.status === 'done'
          ? `Room ${t.room_number} cleaned & released`
          : `Room ${t.room_number} housekeeping (${t.status.replace('_', ' ')})`,
      meta: t.assigned_to_name ? `Staff: ${t.assigned_to_name}` : 'Unassigned',
      time: t.completed_at
        ? String(t.completed_at).slice(0, 16)
        : t.minutes_waiting !== undefined
        ? `${t.minutes_waiting}m waiting`
        : 'Active',
      href: '/housekeeping'
    });
  });

  invoices
    .filter((inv) => inv.status === 'issued')
    .slice(0, 3)
    .forEach((inv) => {
      feedEvents.push({
        id: `inv-${inv.invoice_id}`,
        icon: ReceiptText,
        dot: 'bg-[#9A6B2F]',
        title: `Open folio ${inv.invoice_no} — ${inv.guest_name}`,
        meta: `Due: PKR ${Number(inv.balance_due || 0).toLocaleString()}`,
        time: inv.issue_date || 'Issued',
        href: '/billing'
      });
    });

  return (
    <div className="space-y-8">
      {/* Page Header & Shift Handoff Strip */}
      <div className="card p-6 lg:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#14213D] font-semibold mb-1.5">
              <span className="w-2 h-2 rounded-full bg-[#C9C5BC]"></span>
              {getShiftLabel()} &bull; Floor Rack &amp; Desk
            </span>
            <h1 className="text-3xl lg:text-4xl text-[#14213D]">
              Coastal House Overview
            </h1>
            <p className="text-sm text-[#5C574F] mt-1.5">
              Live floor-by-floor room tickets, housekeeping status, and operational alerts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={loadDashboard}
              disabled={refreshing}
              className="btn-secondary flex items-center gap-2 text-xs font-semibold px-4 py-2.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#14213D] ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh Rack</span>
            </button>
            <Link
              href="/reservations?action=new"
              className="btn-primary flex items-center gap-2 text-xs font-semibold px-5 py-2.5 shadow-[0_4px_14px_rgba(224,122,95,0.35)]"
            >
              <span>+ Book Room</span>
            </Link>
          </div>
        </div>

        {/* Hero Occupancy Strip + Key Counters */}
        <div className="mt-7 pt-6 border-t border-[#14213D]/10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 w-full sm:w-auto">
                <div>
                  <span className="text-xs font-medium text-[#5C574F] block">Available</span>
                  <span className="stat-number text-2xl sm:text-3xl text-[#3F5E4D] tabular-nums">
                    {availableRooms}
                  </span>
                  <span className="text-xs text-[#5C574F] ml-1">/ {totalRooms}</span>
                </div>
                <div>
                  <span className="text-xs font-medium text-[#5C574F] block">Occupied</span>
                  <span className="stat-number text-2xl sm:text-3xl text-[#8C3B2B] tabular-nums">
                    {occupiedRooms}
                  </span>
                  <span className="text-xs text-[#5C574F] ml-1">({occupancyRate}%)</span>
                </div>
                <div>
                  <span className="text-xs font-medium text-[#5C574F] block">Cleaning</span>
                  <span className="stat-number text-2xl sm:text-3xl text-[#9A6B2F] tabular-nums">
                    {cleaningRooms}
                  </span>
                </div>
                <div>
                  <span className="text-xs font-medium text-[#5C574F] block">Maintenance</span>
                  <span className="stat-number text-2xl sm:text-3xl text-[#202322] tabular-nums">
                    {maintenanceRooms}
                  </span>
                </div>
              </div>
              <span className="text-xs font-mono text-[#14213D] bg-[#EEECE6] px-3 py-1 rounded-full self-start sm:self-auto whitespace-nowrap">
                {summary.in_house_rooms || 0} in-house stay(s)
              </span>
            </div>

            <div className="h-2.5 w-full bg-[#EBE4D8] rounded-full overflow-hidden flex">
              {occPct > 0 && (
                <div
                  className="bg-[#8C3B2B] h-full transition-all duration-300"
                  style={{ width: `${occPct}%` }}
                />
              )}
              {cleanPct > 0 && (
                <div
                  className="bg-[#9A6B2F] h-full transition-all duration-300"
                  style={{ width: `${cleanPct}%` }}
                />
              )}
              {maintPct > 0 && (
                <div
                  className="bg-[#5C574F] h-full transition-all duration-300"
                  style={{ width: `${maintPct}%` }}
                />
              )}
              {availPct > 0 && (
                <div
                  className="bg-[#3F5E4D] h-full transition-all duration-300"
                  style={{ width: `${availPct}%` }}
                />
              )}
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              href="/stays"
              className="surface-subtle p-3.5 hover:bg-[#EAE3D6] transition-colors"
            >
              <span className="text-[11px] font-medium text-[#5C574F] block">Arrivals Today</span>
              <span className="stat-number text-2xl text-[#14213D] mt-1 block tabular-nums">
                {summary.arrivals_today || 0}
              </span>
            </Link>
            <Link
              href="/housekeeping"
              className="surface-subtle p-3.5 hover:bg-[#EAE3D6] transition-colors"
            >
              <span className="text-[11px] font-medium text-[#5C574F] block">Cleaning Tasks</span>
              <span className="stat-number text-2xl text-[#14213D] mt-1 block tabular-nums">
                {summary.open_cleaning_tasks || 0}
              </span>
            </Link>
            <Link
              href="/billing"
              className="surface-subtle p-3.5 hover:bg-[#EAE3D6] transition-colors"
            >
              <span className="text-[11px] font-medium text-[#5C574F] block">Unpaid Folios</span>
              <span className="stat-number text-2xl text-[#14213D] mt-1 block tabular-nums">
                {summary.unpaid_invoices || 0}
              </span>
            </Link>
          </div>
        </div>
      </div>

      {/* Operational Alerts Strip & Actionable Lists */}
      <div className="card p-5 lg:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {totalAlerts > 0 ? (
              <AlertTriangle className="w-5 h-5 text-[#8C3B2B] flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-[#3F5E4D] flex-shrink-0" />
            )}
            <div>
              <h2 className="text-xl text-[#14213D]">Operational Alerts</h2>
              <p className="text-xs text-[#5C574F]">
                {totalAlerts > 0
                  ? 'Overdue check-outs, unpaid guest folios, and recent cancellations or no-shows.'
                  : 'All clear — no overdue check-outs, unpaid invoices, or cancellations.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAlertTab('overdue')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 transition ${
                alertTab === 'overdue'
                  ? 'bg-[#14213D] text-white'
                  : 'bg-[#8C3B2B]/15 text-[#8C3B2B] hover:bg-[#8C3B2B]/25'
              }`}
            >
              <span>Overdue Check-Outs</span>
              <span className={`font-mono px-1.5 py-0.5 rounded-full text-[10px] ${alertTab === 'overdue' ? 'bg-white/20 text-white' : 'bg-[#F7F4EE] text-[#8C3B2B]'}`}>
                {overdue.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAlertTab('unpaid')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 transition ${
                alertTab === 'unpaid'
                  ? 'bg-[#14213D] text-white'
                  : 'bg-[#9A6B2F]/22 text-[#9A6B2F] hover:bg-[#9A6B2F]/32'
              }`}
            >
              <span>Unpaid Invoices</span>
              <span className={`font-mono px-1.5 py-0.5 rounded-full text-[10px] ${alertTab === 'unpaid' ? 'bg-white/20 text-white' : 'bg-[#F7F4EE] text-[#9A6B2F]'}`}>
                {unpaidInvoicesList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAlertTab('cancelled')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 transition ${
                alertTab === 'cancelled'
                  ? 'bg-[#14213D] text-white'
                  : 'bg-[#C9C5BC]/25 text-[#14213D] hover:bg-[#C9C5BC]/35'
              }`}
            >
              <span>Cancellations / No-Shows</span>
              <span className={`font-mono px-1.5 py-0.5 rounded-full text-[10px] ${alertTab === 'cancelled' ? 'bg-white/20 text-white' : 'bg-[#F7F4EE] text-[#14213D]'}`}>
                {cancelledOrNoShow.length}
              </span>
            </button>
          </div>
        </div>

        {/* Active Alert Tab Body */}
        {alertTab === 'overdue' && (
          overdue.length === 0 ? (
            <div className="surface-subtle px-4 py-3 text-xs text-[#3F5E4D]">
              No overdue check-outs right now. All in-house stays are within their scheduled dates.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {overdue.map((item) => (
                <div
                  key={item.stay_id}
                  className="p-3.5 rounded-[12px] bg-[#8C3B2B]/[0.12] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-xs text-[#14213D]">
                        Room {item.room_number}
                      </span>
                      <span className="font-semibold text-xs text-[#202322] truncate">
                        {item.guest_name}
                      </span>
                      <span className="text-[10px] font-mono bg-[#8C3B2B]/25 text-[#8C3B2B] px-2 py-0.5 rounded-full font-semibold">
                        {item.days_overdue}d overdue
                      </span>
                    </div>
                    <div className="text-[11px] text-[#5C574F] mt-1">
                      {item.code} &bull; Due out: {item.check_out_date} &bull; {item.guest_phone}
                    </div>
                  </div>
                  <Link
                    href="/stays"
                    className="btn-primary text-[11px] font-semibold px-3.5 py-1.5 flex-shrink-0"
                  >
                    Check Out
                  </Link>
                </div>
              ))}
            </div>
          )
        )}

        {alertTab === 'unpaid' && (
          unpaidInvoicesList.length === 0 ? (
            <div className="surface-subtle px-4 py-3 text-xs text-[#3F5E4D]">
              No unpaid issued invoices. All finalized folios have been settled.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {unpaidInvoicesList.map((inv) => (
                <div
                  key={inv.invoice_id}
                  className="p-3.5 rounded-[12px] bg-[#9A6B2F]/[0.18] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-xs text-[#14213D]">
                        {inv.invoice_no}
                      </span>
                      <span className="font-semibold text-xs text-[#202322] truncate">
                        {inv.guest_name}
                      </span>
                      <span className="text-[10px] font-mono bg-[#9A6B2F]/35 text-[#9A6B2F] px-2 py-0.5 rounded-full font-semibold">
                        Due PKR {Number(inv.balance_due || 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#5C574F] mt-1">
                      {inv.res_code} &bull; Issued: {String(inv.issue_date).slice(0, 10)} &bull; {inv.guest_phone}
                    </div>
                  </div>
                  <Link
                    href={`/billing?invoiceId=${inv.invoice_id}`}
                    className="btn-primary text-[11px] font-semibold px-3.5 py-1.5 flex-shrink-0"
                  >
                    Settle
                  </Link>
                </div>
              ))}
            </div>
          )
        )}

        {alertTab === 'cancelled' && (
          cancelledOrNoShow.length === 0 ? (
            <div className="surface-subtle px-4 py-3 text-xs text-[#3F5E4D]">
              No cancelled or no-show reservations recorded.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {cancelledOrNoShow.map((res) => (
                <div
                  key={res.reservation_id}
                  className="p-3.5 rounded-[12px] surface-subtle flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-xs text-[#14213D]">
                        {res.code}
                      </span>
                      <span className="font-semibold text-xs text-[#202322] truncate">
                        {res.guest_name}
                      </span>
                      <StatusBadge status={res.status} />
                    </div>
                    <div className="text-[11px] text-[#5C574F] mt-1 truncate">
                      {res.rooms ? `Room ${res.rooms}` : 'Unassigned'} &bull; {res.check_in_date}
                      {res.cancel_reason ? ` · "${res.cancel_reason}"` : ''}
                    </div>
                  </div>
                  <Link
                    href={res.guest_id ? `/guests?guestId=${res.guest_id}` : '/guests'}
                    className="btn-secondary text-[11px] font-semibold px-3 py-1.5 flex-shrink-0 inline-flex items-center gap-1"
                  >
                    <Ban className="w-3 h-3 text-[#8C3B2B]" />
                    <span>View</span>
                  </Link>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {/* Option D Main Workspace: Floor-by-Floor Room Rack (Left) + Shift Feed & Queue (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT / CENTER: Floor-by-Floor Room Rack */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div>
              <h2 className="text-2xl text-[#14213D]">Floor-by-Floor Room Rack</h2>
              <p className="text-xs text-[#5C574F] mt-0.5">
                Physical layout of all {rooms.length} rooms with guest, housekeeping, and rate details.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#5C574F]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#3F5E4D]"></span> Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#8C3B2B]"></span> Occupied
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#9A6B2F]"></span> Cleaning
              </span>
            </div>
          </div>

          {sortedFloors.length === 0 ? (
            <div className="card p-12 text-center text-sm text-[#5C574F]">
              No rooms configured yet. Add rooms from the Rooms &amp; Floors page.
            </div>
          ) : (
            sortedFloors.map((floorNum) => {
              const floorRooms = floorMap[floorNum];
              const freeCount = floorRooms.filter((r) => r.status === 'available').length;
              const occCount = floorRooms.filter((r) => r.status === 'occupied').length;
              const cleanCount = floorRooms.filter((r) => r.status === 'cleaning').length;

              return (
                <section key={floorNum} className="card p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#14213D]/10">
                    <div className="flex items-center gap-3">
                      <h3 className="font-editorial text-xl text-[#14213D]">
                        Floor {floorNum}
                      </h3>
                      <span className="text-xs font-mono text-[#5C574F] bg-[#EEECE6] px-2.5 py-0.5 rounded-full">
                        {floorRooms.length === 1 ? '1 Room' : `${floorRooms.length} Rooms`}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-medium text-[#5C574F]">
                      <span className="text-[#3F5E4D]">{freeCount} Free</span>
                      <span>&bull;</span>
                      <span className="text-[#8C3B2B]">{occCount} Occupied</span>
                      <span>&bull;</span>
                      <span className="text-[#9A6B2F]">{cleanCount} Cleaning</span>
                    </div>
                  </div>

                  {/* Room Tickets Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {floorRooms.map((room) => {
                      const theme = ticketTheme[room.status] || ticketTheme.maintenance;
                      const stay = stayByRoom.get(String(room.room_number));
                      const hkTask = taskByRoom.get(String(room.room_number));

                      return (
                        <Link
                          key={room.room_id}
                          href={room.status === 'occupied' ? '/stays' : room.status === 'cleaning' ? '/housekeeping' : '/rooms'}
                          className={`rounded-[12px] p-4 transition-all flex flex-col justify-between min-h-[144px] ${theme.box}`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="font-mono text-xl font-bold text-[#14213D] block leading-none">
                                  {room.room_number}
                                </span>
                                <span className="text-xs text-[#5C574F] mt-1 block">
                                  {room.room_type}
                                </span>
                              </div>
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${theme.pill}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${theme.dot}`}></span>
                                {theme.statusLabel}
                              </span>
                            </div>

                            <div className="mt-3.5 text-xs">
                              {room.status === 'occupied' && (room.current_guest || stay?.guest_name) ? (
                                <div className="space-y-0.5">
                                  <span className="font-semibold text-[#202322] block truncate">
                                    {room.current_guest || stay?.guest_name}
                                  </span>
                                  <span className="text-[11px] text-[#5C574F] block">
                                    Checkout: {room.expected_check_out || stay?.check_out_date || 'N/A'}
                                  </span>
                                </div>
                              ) : room.status === 'cleaning' ? (
                                <div className="space-y-0.5">
                                  <span className="font-medium text-[#9A6B2F] block">
                                    {hkTask?.assigned_to_name
                                      ? `Assigned: ${hkTask.assigned_to_name}`
                                      : 'Awaiting housekeeper'}
                                  </span>
                                  <span className="text-[11px] text-[#5C574F] block truncate">
                                    {hkTask?.notes || 'Turnover cleaning'}
                                  </span>
                                </div>
                              ) : (
                                <div className="space-y-0.5">
                                  <span className="font-medium text-[#3F5E4D] block">
                                    Ready for arrival
                                  </span>
                                  <span className="text-[11px] text-[#5C574F] block">
                                    {room.bed_type} &bull; {room.max_adults} Adults
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-[#14213D]/10 flex items-center justify-between text-[11px]">
                            <span className="font-mono font-semibold text-[#14213D]">
                              PKR {Number(room.base_price || 0).toLocaleString()}/nt
                            </span>
                            {stay?.service_orders_count > 0 ? (
                              <span className="text-[#8C3B2B] font-medium">
                                {stay.service_orders_count} POS order(s)
                              </span>
                            ) : (
                              <span className="text-[#5C574F] inline-flex items-center gap-0.5">
                                Open <ArrowUpRight className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>

        {/* RIGHT RAIL: Today's Shift Queue + Live Shift Activity Feed */}
        <div className="lg:col-span-4 space-y-6">
          <div className="card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl text-[#14213D]">Today&apos;s Desk Queue</h2>
              <Link
                href="/stays"
                className="text-xs font-semibold text-[#8C3B2B] hover:text-[#742D20] inline-flex items-center gap-1"
              >
                Desk <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="flex items-center gap-2 bg-[#EEECE6] p-1 rounded-full">
              <button
                type="button"
                onClick={() => setQueueTab('arrivals')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-full text-xs font-semibold transition ${
                  queueTab === 'arrivals'
                    ? 'bg-[#14213D] text-white'
                    : 'text-[#5C574F] hover:text-[#202322]'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Arrivals ({arrivals.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setQueueTab('departures')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-full text-xs font-semibold transition ${
                  queueTab === 'departures'
                    ? 'bg-[#14213D] text-white'
                    : 'text-[#5C574F] hover:text-[#202322]'
                }`}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Departures ({departures.length})</span>
              </button>
            </div>

            {queueTab === 'arrivals' ? (
              arrivals.length === 0 ? (
                <div className="text-center py-8 px-3">
                  <CoastalCalmIllustration />
                  <p className="font-editorial text-base text-[#14213D]">
                    A quiet tide. No arrivals expected.
                  </p>
                  <p className="text-xs text-[#5C574F] mt-1">
                    Walk-in guests can be booked anytime via New Reservation.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {arrivals.map((arr) => (
                    <div
                      key={arr.reservation_id}
                      className="surface-subtle p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-[#202322] truncate">
                            {arr.guest_name}
                          </span>
                          <span className="text-[10px] font-mono text-[#14213D] bg-[#F7F4EE] px-2 py-0.5 rounded-full">
                            {arr.code}
                          </span>
                        </div>
                        <div className="text-xs text-[#5C574F] mt-1 flex items-center gap-2">
                          <span>Rm {arr.rooms || 'Assigned'}</span>
                          <span>&bull;</span>
                          <StatusBadge status={arr.status} />
                        </div>
                      </div>
                      <Link
                        href={`/stays?resId=${arr.reservation_id}`}
                        className="btn-primary text-xs font-semibold px-3.5 py-1.5 flex-shrink-0"
                      >
                        Check In
                      </Link>
                    </div>
                  ))}
                </div>
              )
            ) : departures.length === 0 ? (
              <div className="text-center py-8 px-3">
                <CoastalCalmIllustration />
                <p className="font-editorial text-base text-[#14213D]">
                  All settled for today. No departures due.
                </p>
                <p className="text-xs text-[#5C574F] mt-1">
                  Rooms scheduled for checkout today will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {departures.map((dep) => (
                  <div
                    key={dep.stay_id || dep.reservation_id}
                    className="surface-subtle p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-[#202322] truncate">
                          {dep.guest_name}
                        </span>
                        <span className="text-[10px] font-mono text-[#14213D] bg-[#F7F4EE] px-2 py-0.5 rounded-full">
                          Rm {dep.room_number}
                        </span>
                      </div>
                      <div className="text-xs text-[#5C574F] mt-1">
                        {dep.code} &bull; {dep.guest_phone}
                      </div>
                    </div>
                    <Link
                      href={`/billing?resId=${dep.reservation_id}`}
                      className="btn-primary text-xs font-semibold px-3.5 py-1.5 flex-shrink-0"
                    >
                      Settle
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#14213D]/10">
              <div>
                <h2 className="text-xl text-[#14213D]">Front Desk Shift Log</h2>
                <p className="text-xs text-[#5C574F] mt-0.5">
                  Live stays, POS orders, housekeeping &amp; open folios
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#14213D] bg-[#C9C5BC]/25 px-2.5 py-0.5 rounded-full font-semibold">
                {feedEvents.length} events
              </span>
            </div>

            {feedEvents.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#5C574F]">
                Quiet shift — no active events logged yet.
              </div>
            ) : (
              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {feedEvents.map((ev) => {
                  const Icon = ev.icon;
                  return (
                    <Link
                      key={ev.id}
                      href={ev.href}
                      className="flex items-start gap-3 p-3 rounded-[10px] hover:bg-[#EEECE6] transition-colors"
                    >
                      <div className="mt-0.5 w-8 h-8 rounded-full bg-[#EEECE6] flex items-center justify-center flex-shrink-0 relative">
                        <Icon className="w-3.5 h-3.5 text-[#14213D]" />
                        <span className={`w-2 h-2 rounded-full ${ev.dot} absolute -top-0.5 -right-0.5`}></span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#202322] leading-snug">
                          {ev.title}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-[#5C574F]">
                          <span className="truncate">{ev.meta}</span>
                          <span className="font-mono text-[10px] flex-shrink-0">{ev.time}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
