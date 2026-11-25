'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import {
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Clock,
  User,
  BedDouble,
  FileCheck,
  Receipt,
  Utensils,
  ArrowRight
} from 'lucide-react';

export default function StaysPage() {
  const [inHouse, setInHouse] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('in_house'); // 'in_house' | 'check_in'

  // Confirmed reservations waiting for check-in
  const [confirmedReservations, setConfirmedReservations] = useState([]);

  // Check-in modal or inline guest ID completion
  const [selectedResForCheckIn, setSelectedResForCheckIn] = useState(null);
  const [idType, setIdType] = useState('CNIC');
  const [idNumber, setIdNumber] = useState('');

  async function loadData() {
    try {
      setLoading(true);
      const [ihRes, resRes] = await Promise.all([
        api.getInHouseStays(),
        api.getReservations('status=confirmed')
      ]);

      if (ihRes.success) setInHouse(ihRes.data);
      if (resRes.success) setConfirmedReservations(resRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCheckIn(resObj) {
    if (!resObj.id_complete) {
      setSelectedResForCheckIn(resObj);
      return;
    }

    try {
      await api.checkIn(resObj.reservation_id);
      alert(`Check-in successful for reservation ${resObj.code}! Room status set to Occupied.`);
      loadData();
    } catch (err) {
      alert(err.message || 'Check-in failed');
    }
  }

  async function handleSaveIdAndCheckIn(e) {
    e.preventDefault();
    if (!selectedResForCheckIn) return;
    try {
      // Update guest ID
      await api.updateGuest(selectedResForCheckIn.guest_id, {
        id_type: idType,
        id_number: idNumber
      });
      // Then check in
      await api.checkIn(selectedResForCheckIn.reservation_id);
      alert(`Guest ID recorded and reservation ${selectedResForCheckIn.code} checked in!`);
      setSelectedResForCheckIn(null);
      loadData();
    } catch (err) {
      alert(err.message || 'Check-in failed');
    }
  }

  async function handleCheckOut(reservationId, stayId) {
    if (!confirm('Are you sure you want to process check-out? Room will be set to Cleaning and housekeeping will be notified.')) {
      return;
    }
    try {
      await api.checkOut(reservationId, stayId ? [stayId] : null);
      alert('Check-out completed! Room marked for cleaning. Redirecting to billing...');
      window.location.href = `/billing?resId=${reservationId}`;
    } catch (err) {
      alert(err.message || 'Check-out failed');
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Check-In &amp; Check-Out Desk</h1>
          <p className="text-sm text-slate-400 mt-1">
            Enforce ID validation, room readiness checks, active stays, and post-checkout housekeeping handoff.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('in_house')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'in_house'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
              : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <BedDouble className="w-4 h-4" />
          <span>Currently In-House ({inHouse.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('check_in')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'check_in'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
              : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>Arrivals Ready for Check-In ({confirmedReservations.length})</span>
        </button>
      </div>

      {/* TAB 1: IN-HOUSE STAYS */}
      {activeTab === 'in_house' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3.5 px-4">Room</th>
                  <th className="py-3.5 px-4">Guest Name</th>
                  <th className="py-3.5 px-4">Checked In At</th>
                  <th className="py-3.5 px-4">Scheduled Departure</th>
                  <th className="py-3.5 px-4">Room Orders</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-slate-500">
                      Loading in-house stays...
                    </td>
                  </tr>
                ) : inHouse.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-slate-500">
                      No guests currently in-house.
                    </td>
                  </tr>
                ) : (
                  inHouse.map((stay) => {
                    const isOverdue = stay.days_overdue > 0;
                    return (
                      <tr key={stay.stay_id} className="hover:bg-slate-800/40 transition">
                        <td className="py-3.5 px-4">
                          <span className="text-base font-extrabold text-white font-mono block">
                            Room {stay.room_number}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {stay.room_type} (Floor {stay.floor})
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white">{stay.guest_name}</div>
                          <div className="text-[11px] text-slate-400">{stay.guest_phone}</div>
                          <div className="text-[10px] text-blue-400 font-mono mt-0.5">{stay.res_code}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-300">
                          {stay.actual_check_in}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white">{stay.check_out_date}</div>
                          {isOverdue && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full mt-1">
                              <AlertTriangle className="w-3 h-3" />
                              {stay.days_overdue} day(s) overdue!
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <Link
                            href="/services"
                            className="inline-flex items-center gap-1 text-slate-400 hover:text-blue-400 transition"
                          >
                            <Utensils className="w-3.5 h-3.5" />
                            <span>{stay.service_orders_count || 0} order(s)</span>
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <Link
                              href={`/services?stayId=${stay.stay_id}`}
                              className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1.5 rounded-lg transition"
                            >
                              + Order
                            </Link>
                            <button
                              onClick={() => handleCheckOut(stay.reservation_id, stay.stay_id)}
                              className="text-xs bg-amber-600 hover:bg-amber-500 text-white font-semibold px-3 py-1.5 rounded-lg transition"
                            >
                              Check Out
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: ARRIVALS FOR CHECK-IN */}
      {activeTab === 'check_in' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="p-4 bg-slate-950/40 border-b border-slate-800 text-xs text-slate-400 flex items-center justify-between">
            <span>Confirmed reservations ready for check-in today:</span>
            <span className="text-[11px] text-slate-500">
              Note: ID Type and Number must be verified prior to key release (Query 5.1).
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3.5 px-4">Code</th>
                  <th className="py-3.5 px-4">Guest</th>
                  <th className="py-3.5 px-4">Rooms</th>
                  <th className="py-3.5 px-4">Arrival Date</th>
                  <th className="py-3.5 px-4">ID Status</th>
                  <th className="py-3.5 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {confirmedReservations.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-slate-500">
                      No confirmed bookings waiting for check-in.
                    </td>
                  </tr>
                ) : (
                  confirmedReservations.map((res) => (
                    <tr key={res.reservation_id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-blue-400">
                        {res.code}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white">{res.guest_name}</div>
                        <div className="text-[11px] text-slate-400">{res.guest_phone}</div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-200">
                        Room {res.room_numbers || 'Assigned'}
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        {res.check_in_date}
                      </td>
                      <td className="py-3.5 px-4">
                        {res.id_complete ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3.5 h-3.5" /> ID Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full">
                            <AlertTriangle className="w-3.5 h-3.5" /> Missing ID
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => handleCheckIn(res)}
                          className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-3.5 py-1.5 rounded-lg shadow-sm transition"
                        >
                          Check In Now
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ID VERIFICATION POPUP MODAL */}
      <Modal
        isOpen={Boolean(selectedResForCheckIn)}
        onClose={() => setSelectedResForCheckIn(null)}
        title="Guest ID Verification Required"
        maxWidth="max-w-md"
      >
        {selectedResForCheckIn && (
          <form onSubmit={handleSaveIdAndCheckIn} className="space-y-4 text-xs">
            <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl text-amber-300 text-xs">
              <strong className="block mb-1 font-semibold">Enforced Security Check:</strong>
              Per hotel policy and database constraints, guest identification document must be recorded before check-in.
            </div>

            <div>
              <span className="text-slate-400 block mb-1">Guest</span>
              <div className="p-2 bg-slate-950 rounded-lg text-white font-medium">
                {selectedResForCheckIn.guest_name} ({selectedResForCheckIn.guest_phone})
              </div>
            </div>

            <div>
              <label className="text-slate-400 block mb-1 font-medium">ID Document Type *</label>
              <select
                value={idType}
                onChange={(e) => setIdType(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                <option value="CNIC">CNIC (National ID)</option>
                <option value="Passport">Passport</option>
                <option value="License">Driving License</option>
                <option value="Other">Other Official ID</option>
              </select>
            </div>

            <div>
              <label className="text-slate-400 block mb-1 font-medium">ID Document Number *</label>
              <input
                type="text"
                required
                placeholder="e.g. 35202-1234567-1 or Passport No."
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedResForCheckIn(null)}
                className="px-4 py-2 text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl font-semibold transition"
              >
                Save ID &amp; Complete Check-In
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
