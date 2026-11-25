'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import {
  CalendarCheck,
  Search,
  PlusCircle,
  Eye,
  CheckCircle,
  XCircle,
  AlertCircle,
  CreditCard,
  BedDouble,
  User,
  Filter
} from 'lucide-react';

export default function ReservationsPage() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  // Modals
  const [selectedRes, setSelectedRes] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  // Form State for new booking
  const [guests, setGuests] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [formGuestId, setFormGuestId] = useState('');
  const [formCheckIn, setFormCheckIn] = useState(new Date().toISOString().split('T')[0]);
  const [formCheckOut, setFormCheckOut] = useState(
    new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0]
  );
  const [formAdults, setFormAdults] = useState(2);
  const [formChildren, setFormChildren] = useState(0);
  const [formSource, setFormSource] = useState('walk_in');
  const [formSpecialRequests, setFormSpecialRequests] = useState('');
  const [formDeposit, setFormDeposit] = useState('');
  const [formDepositMethod, setFormDepositMethod] = useState('cash');

  // Available rooms search result
  const [availableRooms, setAvailableRooms] = useState([]);
  const [selectedRoomIds, setSelectedRoomIds] = useState([]);
  const [checkingAvailability, setCheckingAvailability] = useState(false);

  // New guest inline fields
  const [isNewGuest, setIsNewGuest] = useState(false);
  const [newGuestFirstName, setNewGuestFirstName] = useState('');
  const [newGuestLastName, setNewGuestLastName] = useState('');
  const [newGuestPhone, setNewGuestPhone] = useState('');
  const [newGuestEmail, setNewGuestEmail] = useState('');
  const [newGuestIdType, setNewGuestIdType] = useState('CNIC');
  const [newGuestIdNumber, setNewGuestIdNumber] = useState('');

  async function loadReservations() {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter) params.append('status', statusFilter);
      if (search) params.append('search', search);

      const res = await api.getReservations(params.toString());
      if (res.success) {
        setReservations(res.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function loadAuxData() {
    try {
      const [gRes, rtRes] = await Promise.all([
        api.getGuests(),
        api.getRoomTypes()
      ]);
      if (gRes.success) setGuests(gRes.data);
      if (rtRes.success) setRoomTypes(rtRes.data);
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => {
    loadReservations();
    loadAuxData();
  }, [statusFilter]);

  async function searchAvailableRooms() {
    if (!formCheckIn || !formCheckOut) return;
    try {
      setCheckingAvailability(true);
      const res = await api.checkAvailability(formCheckIn, formCheckOut);
      if (res.success && res.data) {
        setAvailableRooms(res.data.rooms || []);
      }
    } catch (err) {
      alert(err.message || 'Availability check failed');
    } finally {
      setCheckingAvailability(false);
    }
  }

  useEffect(() => {
    if (showCreateModal) {
      searchAvailableRooms();
    }
  }, [formCheckIn, formCheckOut, showCreateModal]);

  async function openDetail(id) {
    try {
      const res = await api.getReservation(id);
      if (res.success) {
        setSelectedRes(res.data);
        setShowDetailModal(true);
      }
    } catch (err) {
      alert('Could not fetch reservation details: ' + err.message);
    }
  }

  async function handleConfirm(id) {
    try {
      await api.confirmReservation(id);
      alert('Reservation confirmed successfully');
      loadReservations();
      if (selectedRes) openDetail(id);
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleCancelSubmit() {
    if (!selectedRes) return;
    try {
      await api.cancelReservation(selectedRes.reservation_id, cancelReason);
      alert('Reservation cancelled');
      setShowCancelModal(false);
      setShowDetailModal(false);
      loadReservations();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleCreateReservation(e) {
    e.preventDefault();

    if (selectedRoomIds.length === 0) {
      alert('Please select at least one room');
      return;
    }

    try {
      let guestIdToUse = formGuestId;

      // Create new guest if toggled
      if (isNewGuest) {
        if (!newGuestFirstName || !newGuestLastName || !newGuestPhone) {
          alert('First name, last name and phone are required for new guest');
          return;
        }
        const gRes = await api.createGuest({
          first_name: newGuestFirstName,
          last_name: newGuestLastName,
          phone: newGuestPhone,
          email: newGuestEmail,
          id_type: newGuestIdType,
          id_number: newGuestIdNumber
        });
        if (gRes.success) {
          guestIdToUse = gRes.data.guest_id;
        }
      }

      if (!guestIdToUse) {
        alert('Please choose or register a guest');
        return;
      }

      const payload = {
        guest_id: guestIdToUse,
        room_ids: selectedRoomIds,
        check_in_date: formCheckIn,
        check_out_date: formCheckOut,
        adults: Number(formAdults),
        children: Number(formChildren),
        source: formSource,
        special_requests: formSpecialRequests,
        deposit_amount: formDeposit ? Number(formDeposit) : 0,
        payment_method: formDepositMethod
      };

      const res = await api.createReservation(payload);
      if (res.success) {
        alert(`Reservation created successfully! Code: ${res.data.code}`);
        setShowCreateModal(false);
        setSelectedRoomIds([]);
        loadReservations();
      }
    } catch (err) {
      alert(err.message || 'Failed to create reservation');
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Reservations &amp; Bookings</h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage hotel bookings, room scheduling, and price snapshots.
          </p>
        </div>
        <button
          onClick={() => {
            setShowCreateModal(true);
            setSelectedRoomIds([]);
          }}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm px-4 py-2.5 rounded-xl shadow-lg shadow-blue-600/20 transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>New Reservation</span>
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
          {[
            { label: 'All Bookings', value: '' },
            { label: 'Confirmed', value: 'confirmed' },
            { label: 'Checked In', value: 'checked_in' },
            { label: 'Pending', value: 'pending' },
            { label: 'Checked Out', value: 'checked_out' },
            { label: 'Cancelled', value: 'cancelled' }
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                statusFilter === tab.value
                  ? 'bg-blue-600 text-white font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search guest, code (RES-)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadReservations()}
            className="w-full bg-slate-800/80 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-4">Code</th>
                <th className="py-3.5 px-4">Guest</th>
                <th className="py-3.5 px-4">Rooms</th>
                <th className="py-3.5 px-4">Stay Dates</th>
                <th className="py-3.5 px-4">Source</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Estimated Total</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500">
                    Loading reservations...
                  </td>
                </tr>
              ) : reservations.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500">
                    No reservations matching current filters.
                  </td>
                </tr>
              ) : (
                reservations.map((res) => (
                  <tr key={res.reservation_id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-blue-400">
                      {res.code}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white">{res.guest_name}</div>
                      <div className="text-[11px] text-slate-400">{res.guest_phone}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-medium text-slate-200">
                        {res.room_numbers ? `Room ${res.room_numbers}` : `${res.total_rooms} Room(s)`}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div>{res.check_in_date} &rarr; {res.check_out_date}</div>
                      <div className="text-[11px] text-slate-500">{res.nights} night(s)</div>
                    </td>
                    <td className="py-3.5 px-4 capitalize text-slate-400">
                      {res.source.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={res.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium text-white">
                      PKR {Number(res.estimated_room_total || 0).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => openDetail(res.reservation_id)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                        title="View Full Booking Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DETAIL MODAL */}
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title={selectedRes ? `Reservation ${selectedRes.code}` : 'Reservation Details'}
        maxWidth="max-w-3xl"
      >
        {selectedRes && (
          <div className="space-y-6 text-xs">
            {/* Top overview */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-950/60 p-4 rounded-xl border border-slate-800">
              <div>
                <span className="text-slate-500 block">Status</span>
                <div className="mt-1"><StatusBadge status={selectedRes.status} /></div>
              </div>
              <div>
                <span className="text-slate-500 block">Check-in Date</span>
                <span className="text-sm font-semibold text-white block mt-0.5">{selectedRes.check_in_date}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Check-out Date</span>
                <span className="text-sm font-semibold text-white block mt-0.5">{selectedRes.check_out_date}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Nights</span>
                <span className="text-sm font-semibold text-white block mt-0.5">{selectedRes.nights} Nights</span>
              </div>
            </div>

            {/* Guest info card */}
            <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white text-sm">Guest Information</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${selectedRes.id_complete ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
                  {selectedRes.id_complete ? '✓ ID Verified' : '! ID Incomplete (Required for Check-In)'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-slate-300">
                <div><span className="text-slate-500">Name:</span> {selectedRes.guest_name}</div>
                <div><span className="text-slate-500">Phone:</span> {selectedRes.phone}</div>
                <div><span className="text-slate-500">Email:</span> {selectedRes.email || 'N/A'}</div>
                <div><span className="text-slate-500">ID Type:</span> {selectedRes.id_type || 'None'}</div>
                <div><span className="text-slate-500">ID Number:</span> {selectedRes.id_number || 'None'}</div>
                <div><span className="text-slate-500">Created By:</span> {selectedRes.created_by_name || 'Online'}</div>
              </div>
            </div>

            {/* Rooms list */}
            <div>
              <h4 className="font-semibold text-white text-sm mb-2">Booked Rooms (Price Snapshots)</h4>
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden">
                {selectedRes.rooms?.map((rm) => (
                  <div key={rm.reservation_room_id} className="p-3 bg-slate-900 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-white text-sm">Room {rm.room_number}</span>
                      <span className="ml-2 text-slate-400">({rm.room_type}, Floor {rm.floor})</span>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-white">PKR {Number(rm.rate_per_night).toLocaleString()} / night</div>
                      <div className="text-[11px] text-slate-500">Snapshot Total: PKR {Number(rm.expected_cost).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Payments & Invoicing Balance */}
            <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 space-y-2">
              <h4 className="font-semibold text-white text-sm">Financial Summary</h4>
              <div className="flex items-center justify-between text-slate-300">
                <span>Total Net Payments Recorded:</span>
                <span className="font-mono text-emerald-400 font-bold">PKR {Number(selectedRes.net_paid || 0).toLocaleString()}</span>
              </div>
              {selectedRes.invoice ? (
                <div className="flex items-center justify-between text-slate-300 border-t border-slate-800 pt-2">
                  <span>Invoice Total ({selectedRes.invoice.invoice_no}):</span>
                  <span className="font-mono text-white font-bold">PKR {Number(selectedRes.invoice.total_amount).toLocaleString()}</span>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 italic">Invoice not yet generated (generated automatically at check-out).</p>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              {selectedRes.status === 'pending' && (
                <button
                  onClick={() => handleConfirm(selectedRes.reservation_id)}
                  className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl font-medium transition"
                >
                  Confirm Reservation
                </button>
              )}
              {['pending', 'confirmed'].includes(selectedRes.status) && (
                <button
                  onClick={() => setShowCancelModal(true)}
                  className="bg-rose-600/20 hover:bg-rose-600/30 text-rose-400 border border-rose-600/30 px-4 py-2 rounded-xl font-medium transition"
                >
                  Cancel Booking
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* CREATE BOOKING MODAL */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Room Reservation"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleCreateReservation} className="space-y-6 text-xs">
          {/* Guest selection */}
          <div className="bg-slate-800/40 p-4 rounded-xl border border-slate-700/60 space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-white text-sm">1. Guest Selection</label>
              <button
                type="button"
                onClick={() => setIsNewGuest(!isNewGuest)}
                className="text-xs text-blue-400 hover:underline"
              >
                {isNewGuest ? 'Select Existing Guest' : '+ Register New Guest'}
              </button>
            </div>

            {!isNewGuest ? (
              <select
                value={formGuestId}
                onChange={(e) => setFormGuestId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                required
              >
                <option value="">-- Choose Existing Guest --</option>
                {guests.map((g) => (
                  <option key={g.guest_id} value={g.guest_id}>
                    {g.first_name} {g.last_name} ({g.phone}) {g.id_complete ? '✓ ID' : '! Missing ID'}
                  </option>
                ))}
              </select>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-slate-400 block mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={newGuestFirstName}
                    onChange={(e) => setNewGuestFirstName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={newGuestLastName}
                    onChange={(e) => setNewGuestLastName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Phone Number *</label>
                  <input
                    type="text"
                    required
                    value={newGuestPhone}
                    onChange={(e) => setNewGuestPhone(e.target.value)}
                    placeholder="0300-1234567"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Email</label>
                  <input
                    type="email"
                    value={newGuestEmail}
                    onChange={(e) => setNewGuestEmail(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">ID Document Type</label>
                  <select
                    value={newGuestIdType}
                    onChange={(e) => setNewGuestIdType(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  >
                    <option value="CNIC">CNIC</option>
                    <option value="Passport">Passport</option>
                    <option value="License">Driving License</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">ID Document Number</label>
                  <input
                    type="text"
                    value={newGuestIdNumber}
                    onChange={(e) => setNewGuestIdNumber(e.target.value)}
                    placeholder="35202-xxxxxxx-x"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Dates & Party size */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Check-In Date</label>
              <input
                type="date"
                required
                value={formCheckIn}
                onChange={(e) => setFormCheckIn(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Check-Out Date</label>
              <input
                type="date"
                required
                value={formCheckOut}
                onChange={(e) => setFormCheckOut(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Adults</label>
              <input
                type="number"
                min="1"
                required
                value={formAdults}
                onChange={(e) => setFormAdults(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1 font-medium">Children</label>
              <input
                type="number"
                min="0"
                value={formChildren}
                onChange={(e) => setFormChildren(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          {/* Room Availability Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-white text-sm">
                2. Select Available Room(s)
              </label>
              <span className="text-slate-400 text-xs">
                {checkingAvailability ? 'Checking availability...' : `${availableRooms.length} available`}
              </span>
            </div>

            {availableRooms.length === 0 ? (
              <div className="p-6 bg-slate-950/60 rounded-xl border border-slate-800 text-center text-slate-500">
                No rooms available for the selected dates.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-48 overflow-y-auto p-1">
                {availableRooms.map((r) => {
                  const isSelected = selectedRoomIds.includes(r.room_id);
                  return (
                    <button
                      key={r.room_id}
                      type="button"
                      onClick={() => {
                        if (isSelected) {
                          setSelectedRoomIds(selectedRoomIds.filter((id) => id !== r.room_id));
                        } else {
                          setSelectedRoomIds([...selectedRoomIds, r.room_id]);
                        }
                      }}
                      className={`p-3 rounded-xl border text-left transition flex flex-col justify-between ${
                        isSelected
                          ? 'bg-blue-600/20 border-blue-500 text-white ring-1 ring-blue-500'
                          : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white text-sm">Room {r.room_number}</span>
                        <span className="text-[10px] text-slate-400">Floor {r.floor}</span>
                      </div>
                      <div className="mt-2 text-[11px] text-slate-400 truncate">{r.room_type}</div>
                      <div className="mt-1 font-mono text-xs text-blue-400 font-semibold">
                        PKR {Number(r.base_price).toLocaleString()}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Optional deposit and requests */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">Source</label>
              <select
                value={formSource}
                onChange={(e) => setFormSource(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                <option value="walk_in">Walk-In</option>
                <option value="phone">Phone Booking</option>
                <option value="online">Online</option>
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Deposit Amount (Optional)</label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 5000"
                value={formDeposit}
                onChange={(e) => setFormDeposit(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Payment Method</label>
              <select
                value={formDepositMethod}
                onChange={(e) => setFormDepositMethod(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="online">Online</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-slate-400 block mb-1">Special Requests</label>
            <textarea
              rows="2"
              value={formSpecialRequests}
              onChange={(e) => setFormSpecialRequests(e.target.value)}
              placeholder="e.g. Quiet room, late arrival, extra towels"
              className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white"
            />
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="px-4 py-2 rounded-xl text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-500 text-white px-5 py-2 rounded-xl font-semibold shadow-lg shadow-blue-600/20 transition"
            >
              Confirm &amp; Create Booking
            </button>
          </div>
        </form>
      </Modal>

      {/* CANCEL MODAL */}
      <Modal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        title="Cancel Reservation"
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-300">
            Please enter a reason for cancelling reservation <strong className="text-white">{selectedRes?.code}</strong>:
          </p>
          <textarea
            rows="3"
            required
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="e.g. Guest travel plans changed, family emergency"
            className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white text-xs"
          />
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setShowCancelModal(false)}
              className="px-4 py-2 text-slate-400 hover:text-white"
            >
              Close
            </button>
            <button
              onClick={handleCancelSubmit}
              className="bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 rounded-xl font-medium"
            >
              Confirm Cancellation
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
