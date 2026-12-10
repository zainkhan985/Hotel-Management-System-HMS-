'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { Search, PlusCircle, Eye } from 'lucide-react';

function getLocalDateString(offsetDays = 0, baseDateStr = '') {
  const d = baseDateStr ? new Date(`${baseDateStr}T00:00:00`) : new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString('en-CA'); // Local YYYY-MM-DD
}

export default function ReservationsPage() {
  const todayStr = getLocalDateString(0);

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
  const [formCheckIn, setFormCheckIn] = useState(getLocalDateString(0));
  const [formCheckOut, setFormCheckOut] = useState(getLocalDateString(2));
  const [dateError, setDateError] = useState('');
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
  const [guestErrors, setGuestErrors] = useState({});

  function validateNewGuestFields() {
    const errors = {};
    const nameRegex = /^[A-Za-z\s'-]{2,50}$/;
    const phoneRegex = /^03\d{9}$/;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

    if (!nameRegex.test(newGuestFirstName.trim())) {
      errors.firstName = 'First name must contain only letters (at least 2 characters).';
    }

    if (!nameRegex.test(newGuestLastName.trim())) {
      errors.lastName = 'Last name must contain only letters (at least 2 characters).';
    }

    if (!phoneRegex.test(newGuestPhone.trim())) {
      errors.phone = 'Phone number must be 11 digits starting with 03 (e.g., 03001234567).';
    }

    if (newGuestEmail.trim() && !emailRegex.test(newGuestEmail.trim())) {
      errors.email = 'Enter a valid email address with a domain (e.g., name@gmail.com).';
    }

    if (newGuestIdType === 'CNIC') {
      const cleanCnic = newGuestIdNumber.replace(/-/g, '').trim();
      if (!/^\d{13}$/.test(cleanCnic)) {
        errors.idNumber = 'CNIC must be exactly 13 digits.';
      }
    }

    setGuestErrors(errors);
    return Object.keys(errors).length === 0;
  }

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

  useEffect(() => {
    if (!formCheckIn) return;

    const currentToday = getLocalDateString(0);
    if (formCheckIn < currentToday) {
      setFormCheckIn(currentToday);
      return;
    }

    const minCheckout = getLocalDateString(1, formCheckIn);
    if (!formCheckOut || formCheckOut < minCheckout) {
      setFormCheckOut(getLocalDateString(2, formCheckIn));
    }

    setSelectedRoomIds([]);
  }, [formCheckIn]);

  async function searchAvailableRooms() {
    if (!formCheckIn || !formCheckOut) return;

    const currentToday = getLocalDateString(0);
    const minCheckout = getLocalDateString(1, formCheckIn);

    if (formCheckIn < currentToday) {
      setDateError('Check-in date must be today or a future date.');
      setAvailableRooms([]);
      return;
    }

    if (formCheckOut < minCheckout) {
      setDateError('Check-out date must be at least one day after check-in.');
      setAvailableRooms([]);
      return;
    }

    try {
      setDateError('');
      setCheckingAvailability(true);
      const res = await api.checkAvailability(formCheckIn, formCheckOut);
      if (res.success && res.data) {
        const rooms = res.data.rooms || [];
        setAvailableRooms(rooms);
        const validIds = new Set(rooms.map((r) => r.room_id));
        setSelectedRoomIds((prev) => prev.filter((id) => validIds.has(id)));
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

    const currentToday = getLocalDateString(0);
    const minCheckout = getLocalDateString(1, formCheckIn);

    if (!formCheckIn || formCheckIn < currentToday) {
      alert('Check-in date must be today or a future date.');
      return;
    }

    if (!formCheckOut || formCheckOut < minCheckout) {
      alert('Check-out date must be at least one day after the check-in date.');
      return;
    }

    if (selectedRoomIds.length === 0) {
      alert('Please select at least one room');
      return;
    }

    const availableIds = new Set(availableRooms.map((r) => r.room_id));
    if (!selectedRoomIds.every((id) => availableIds.has(id))) {
      alert('One or more selected rooms are no longer available for these dates. Please reselect.');
      return;
    }

    if (isNewGuest && !validateNewGuestFields()) {
      return;
    }

    try {
      let guestIdToUse = formGuestId;

      if (isNewGuest) {
        const cleanIdNumber =
          newGuestIdType === 'CNIC'
            ? newGuestIdNumber.replace(/-/g, '').trim()
            : newGuestIdNumber.trim();

        const gRes = await api.createGuest({
          first_name: newGuestFirstName.trim(),
          last_name: newGuestLastName.trim(),
          phone: newGuestPhone.trim(),
          email: newGuestEmail.trim(),
          id_type: newGuestIdType,
          id_number: cleanIdNumber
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
        setGuestErrors({});
        setDateError('');
        loadReservations();
      }
    } catch (err) {
      alert(err.message || 'Failed to create reservation');
    }
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#1F4E5F]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#1F4E5F] font-semibold block mb-1">
            Bookings Ledger
          </span>
          <h1 className="text-3xl text-[#1F4E5F]">Reservations &amp; Bookings</h1>
          <p className="text-sm text-[#6F7C82] mt-1">
            Manage hotel bookings, room scheduling, and rate snapshots.
          </p>
        </div>
        <button
          onClick={() => {
            const freshToday = getLocalDateString(0);
            setFormCheckIn(freshToday);
            setFormCheckOut(getLocalDateString(2, freshToday));
            setDateError('');
            setShowCreateModal(true);
            setSelectedRoomIds([]);
            setGuestErrors({});
          }}
          className="btn-primary flex items-center gap-2 font-semibold text-xs px-5 py-2.5"
        >
          <PlusCircle className="w-4 h-4" />
          <span>New Reservation</span>
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="card p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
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
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
                statusFilter === tab.value
                  ? 'bg-[#1F4E5F] text-white font-semibold'
                  : 'bg-[#F4EFE6] text-[#6F7C82] hover:text-[#22313A] hover:bg-[#EAE3D6]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#6F7C82] absolute left-3.5 top-2.5" />
          <input
            type="text"
            placeholder="Search guest, code (RES-)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadReservations()}
            className="w-full input-coastal pl-9 pr-4 py-2 text-xs placeholder-[#6F7C82]/70"
          />
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#22313A]">
            <thead className="bg-[#EFE9DE] text-[#6F7C82] font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-5">Code</th>
                <th className="py-3.5 px-5">Guest</th>
                <th className="py-3.5 px-5">Rooms</th>
                <th className="py-3.5 px-5">Stay Dates</th>
                <th className="py-3.5 px-5">Source</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5 text-right">Estimated Total</th>
                <th className="py-3.5 px-5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F4E5F]/10">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-[#6F7C82]">
                    Loading reservations...
                  </td>
                </tr>
              ) : reservations.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-[#6F7C82]">
                    No reservations matching current filters.
                  </td>
                </tr>
              ) : (
                reservations.map((res) => (
                  <tr key={res.reservation_id} className="hover:bg-[#F4EFE6]/60 transition-colors">
                    <td className="py-3.5 px-5 font-mono font-bold text-[#1F4E5F]">
                      {res.code}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#22313A]">{res.guest_name}</div>
                      <div className="text-[11px] text-[#6F7C82]">{res.guest_phone}</div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="font-medium text-[#1F4E5F]">
                        {res.room_numbers ? `Room ${res.room_numbers}` : `${res.total_rooms} Room(s)`}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <div>{res.check_in_date} &rarr; {res.check_out_date}</div>
                      <div className="text-[11px] text-[#6F7C82]">{res.nights} night(s)</div>
                    </td>
                    <td className="py-3.5 px-5 capitalize text-[#6F7C82]">
                      {res.source.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-5">
                      <StatusBadge status={res.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold text-[#1F4E5F]">
                      PKR {Number(res.estimated_room_total || 0).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <button
                        onClick={() => openDetail(res.reservation_id)}
                        className="p-2 rounded-full bg-[#F4EFE6] hover:bg-[#8FBFB0]/25 text-[#1F4E5F] transition"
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
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 surface-subtle p-4">
              <div>
                <span className="text-[#6F7C82] block">Status</span>
                <div className="mt-1"><StatusBadge status={selectedRes.status} /></div>
              </div>
              <div>
                <span className="text-[#6F7C82] block">Check-in Date</span>
                <span className="text-sm font-semibold text-[#1F4E5F] block mt-0.5">{selectedRes.check_in_date}</span>
              </div>
              <div>
                <span className="text-[#6F7C82] block">Check-out Date</span>
                <span className="text-sm font-semibold text-[#1F4E5F] block mt-0.5">{selectedRes.check_out_date}</span>
              </div>
              <div>
                <span className="text-[#6F7C82] block">Nights</span>
                <span className="text-sm font-semibold text-[#1F4E5F] block mt-0.5">{selectedRes.nights} Nights</span>
              </div>
            </div>

            <div className="surface-subtle p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#1F4E5F] text-sm">Guest Information</span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${selectedRes.id_complete ? 'bg-[#5FA392]/20 text-[#1E4D42]' : 'bg-[#E9B949]/25 text-[#73530B]'}`}>
                  {selectedRes.id_complete ? '✓ ID Verified' : '! ID Incomplete (Required for Check-In)'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[#22313A]">
                <div><span className="text-[#6F7C82]">Name:</span> {selectedRes.guest_name}</div>
                <div><span className="text-[#6F7C82]">Phone:</span> {selectedRes.phone}</div>
                <div><span className="text-[#6F7C82]">Email:</span> {selectedRes.email || 'N/A'}</div>
                <div><span className="text-[#6F7C82]">ID Type:</span> {selectedRes.id_type || 'None'}</div>
                <div><span className="text-[#6F7C82]">ID Number:</span> {selectedRes.id_number || 'None'}</div>
                <div><span className="text-[#6F7C82]">Created By:</span> {selectedRes.created_by_name || 'Online'}</div>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-[#1F4E5F] text-sm mb-2">Booked Rooms (Price Snapshots)</h4>
              <div className="divide-y divide-[#1F4E5F]/10 surface-subtle overflow-hidden">
                {selectedRes.rooms?.map((rm) => (
                  <div key={rm.reservation_room_id} className="p-3.5 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-[#1F4E5F] text-sm">Room {rm.room_number}</span>
                      <span className="ml-2 text-[#6F7C82]">({rm.room_type}, Floor {rm.floor})</span>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-[#1F4E5F]">PKR {Number(rm.rate_per_night).toLocaleString()} / night</div>
                      <div className="text-[11px] text-[#6F7C82]">Snapshot Total: PKR {Number(rm.expected_cost).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="surface-subtle p-4 space-y-2">
              <h4 className="font-semibold text-[#1F4E5F] text-sm">Financial Summary</h4>
              <div className="flex items-center justify-between text-[#22313A]">
                <span>Total Net Payments Recorded:</span>
                <span className="font-mono text-[#1E4D42] font-bold">PKR {Number(selectedRes.net_paid || 0).toLocaleString()}</span>
              </div>
              {selectedRes.invoice ? (
                <div className="flex items-center justify-between text-[#22313A] border-t border-[#1F4E5F]/10 pt-2">
                  <span>Invoice Total ({selectedRes.invoice.invoice_no}):</span>
                  <span className="font-mono text-[#1F4E5F] font-bold">PKR {Number(selectedRes.invoice.total_amount).toLocaleString()}</span>
                </div>
              ) : (
                <p className="text-[11px] text-[#6F7C82] italic">Invoice not yet generated (generated automatically at check-out).</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1F4E5F]/10">
              {selectedRes.status === 'pending' && (
                <button
                  onClick={() => handleConfirm(selectedRes.reservation_id)}
                  className="btn-primary px-5 py-2 font-semibold"
                >
                  Confirm Reservation
                </button>
              )}
              {['pending', 'confirmed'].includes(selectedRes.status) && (
                <button
                  onClick={() => setShowCancelModal(true)}
                  className="bg-[#E07A5F]/18 hover:bg-[#E07A5F]/28 text-[#8F3B26] px-4 py-2 rounded-full font-semibold transition"
                >
                  Cancel Booking
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* CANCEL REASON MODAL */}
      <Modal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        title="Cancel Reservation"
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs">
          <p className="text-[#6F7C82]">
            Provide an optional reason for cancelling reservation{' '}
            <span className="font-mono font-semibold text-[#1F4E5F]">{selectedRes?.code}</span>.
          </p>
          <textarea
            rows="3"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Guest requested cancellation..."
            className="w-full input-coastal px-3 py-2"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCancelModal(false)}
              className="px-4 py-2 rounded-full bg-[#F4EFE6] text-[#6F7C82] font-semibold"
            >
              Keep Booking
            </button>
            <button
              type="button"
              onClick={handleCancelSubmit}
              className="bg-[#E07A5F] text-white px-4 py-2 rounded-full font-semibold"
            >
              Confirm Cancellation
            </button>
          </div>
        </div>
      </Modal>

      {/* CREATE BOOKING MODAL */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Room Reservation"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleCreateReservation} className="space-y-5 text-xs">
          <div className="surface-subtle p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-[#1F4E5F] text-sm">1. Guest Selection</label>
              <button
                type="button"
                onClick={() => {
                  setIsNewGuest(!isNewGuest);
                  setGuestErrors({});
                }}
                className="text-xs text-[#E07A5F] font-semibold hover:underline"
              >
                {isNewGuest ? 'Select Existing Guest' : '+ Register New Guest'}
              </button>
            </div>

            {!isNewGuest ? (
              <select
                value={formGuestId}
                onChange={(e) => setFormGuestId(e.target.value)}
                className="w-full input-coastal px-3 py-2"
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
                  <label className="text-[#6F7C82] block mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={newGuestFirstName}
                    onChange={(e) => {
                      setNewGuestFirstName(e.target.value.replace(/[^A-Za-z\s'-]/g, ''));
                      if (guestErrors.firstName) setGuestErrors({ ...guestErrors, firstName: '' });
                    }}
                    className="w-full input-coastal px-3 py-1.5"
                  />
                  {guestErrors.firstName && (
                    <p className="text-[#8F3B26] text-[11px] mt-1">{guestErrors.firstName}</p>
                  )}
                </div>
                <div>
                  <label className="text-[#6F7C82] block mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={newGuestLastName}
                    onChange={(e) => {
                      setNewGuestLastName(e.target.value.replace(/[^A-Za-z\s'-]/g, ''));
                      if (guestErrors.lastName) setGuestErrors({ ...guestErrors, lastName: '' });
                    }}
                    className="w-full input-coastal px-3 py-1.5"
                  />
                  {guestErrors.lastName && (
                    <p className="text-[#8F3B26] text-[11px] mt-1">{guestErrors.lastName}</p>
                  )}
                </div>
                <div>
                  <label className="text-[#6F7C82] block mb-1">Phone Number *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={11}
                    required
                    value={newGuestPhone}
                    onChange={(e) => {
                      setNewGuestPhone(e.target.value.replace(/\D/g, '').slice(0, 11));
                      if (guestErrors.phone) setGuestErrors({ ...guestErrors, phone: '' });
                    }}
                    placeholder="03001234567"
                    className="w-full input-coastal px-3 py-1.5"
                  />
                  {guestErrors.phone && (
                    <p className="text-[#8F3B26] text-[11px] mt-1">{guestErrors.phone}</p>
                  )}
                </div>
                <div>
                  <label className="text-[#6F7C82] block mb-1">Email</label>
                  <input
                    type="email"
                    value={newGuestEmail}
                    onChange={(e) => {
                      setNewGuestEmail(e.target.value);
                      if (guestErrors.email) setGuestErrors({ ...guestErrors, email: '' });
                    }}
                    placeholder="name@gmail.com"
                    className="w-full input-coastal px-3 py-1.5"
                  />
                  {guestErrors.email && (
                    <p className="text-[#8F3B26] text-[11px] mt-1">{guestErrors.email}</p>
                  )}
                </div>
                <div>
                  <label className="text-[#6F7C82] block mb-1">ID Document Type</label>
                  <select
                    value={newGuestIdType}
                    onChange={(e) => {
                      setNewGuestIdType(e.target.value);
                      setNewGuestIdNumber('');
                      if (guestErrors.idNumber) setGuestErrors({ ...guestErrors, idNumber: '' });
                    }}
                    className="w-full input-coastal px-3 py-1.5"
                  >
                    <option value="CNIC">CNIC</option>
                    <option value="Passport">Passport</option>
                    <option value="License">Driving License</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-[#6F7C82] block mb-1">
                    ID Document Number {newGuestIdType === 'CNIC' ? '*' : ''}
                  </label>
                  <input
                    type="text"
                    required={newGuestIdType === 'CNIC'}
                    maxLength={newGuestIdType === 'CNIC' ? 13 : 20}
                    value={newGuestIdNumber}
                    onChange={(e) => {
                      const val =
                        newGuestIdType === 'CNIC'
                          ? e.target.value.replace(/\D/g, '').slice(0, 13)
                          : e.target.value;
                      setNewGuestIdNumber(val);
                      if (guestErrors.idNumber) setGuestErrors({ ...guestErrors, idNumber: '' });
                    }}
                    placeholder={newGuestIdType === 'CNIC' ? '3520212345671 (13 digits)' : 'Enter ID number'}
                    className="w-full input-coastal px-3 py-1.5"
                  />
                  {guestErrors.idNumber && (
                    <p className="text-[#8F3B26] text-[11px] mt-1">{guestErrors.idNumber}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Check-In Date</label>
              <input
                type="date"
                required
                min={todayStr}
                value={formCheckIn}
                onChange={(e) => {
                  const currentToday = getLocalDateString(0);
                  const nextVal = e.target.value;
                  setFormCheckIn(nextVal && nextVal < currentToday ? currentToday : nextVal);
                  setDateError('');
                }}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Check-Out Date</label>
              <input
                type="date"
                required
                min={formCheckIn ? getLocalDateString(1, formCheckIn) : getLocalDateString(1)}
                value={formCheckOut}
                onChange={(e) => {
                  setFormCheckOut(e.target.value);
                  setDateError('');
                }}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Adults</label>
              <input
                type="number"
                min="1"
                required
                value={formAdults}
                onChange={(e) => setFormAdults(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Children</label>
              <input
                type="number"
                min="0"
                value={formChildren}
                onChange={(e) => setFormChildren(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
          </div>

          {dateError && (
            <p className="text-[#8F3B26] text-[11px] font-medium">{dateError}</p>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-[#1F4E5F] text-sm">
                2. Select Available Room(s)
              </label>
              <span className="text-[#6F7C82] text-xs font-mono">
                {checkingAvailability ? 'Checking availability...' : `${availableRooms.length} available`}
              </span>
            </div>

            {availableRooms.length === 0 ? (
              <div className="p-6 surface-subtle text-center text-[#6F7C82]">
                {dateError || 'No rooms available for the selected dates.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-48 overflow-y-auto p-1">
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
                      className={`p-3 rounded-[10px] text-left transition flex flex-col justify-between ${
                        isSelected
                          ? 'bg-[#8FBFB0]/30 ring-2 ring-[#1F4E5F] text-[#1F4E5F]'
                          : 'bg-[#F4EFE6] hover:bg-[#EAE3D6] text-[#22313A]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#1F4E5F] text-sm">Room {r.room_number}</span>
                        <span className="text-[10px] text-[#6F7C82]">Floor {r.floor}</span>
                      </div>
                      <div className="mt-2 text-[11px] text-[#6F7C82] truncate">{r.room_type}</div>
                      <div className="mt-1 font-mono text-xs text-[#1E4D42] font-semibold">
                        PKR {Number(r.base_price).toLocaleString()}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[#6F7C82] block mb-1">Source</label>
              <select
                value={formSource}
                onChange={(e) => setFormSource(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              >
                <option value="walk_in">Walk-In</option>
                <option value="phone">Phone Booking</option>
                <option value="online">Online</option>
              </select>
            </div>
            <div>
              <label className="text-[#6F7C82] block mb-1">Deposit Amount (Optional)</label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 5000"
                value={formDeposit}
                onChange={(e) => setFormDeposit(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
            <div>
              <label className="text-[#6F7C82] block mb-1">Payment Method</label>
              <select
                value={formDepositMethod}
                onChange={(e) => setFormDepositMethod(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              >
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="online">Online</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[#6F7C82] block mb-1">Special Requests</label>
            <textarea
              rows="2"
              value={formSpecialRequests}
              onChange={(e) => setFormSpecialRequests(e.target.value)}
              placeholder="Late check-in, extra pillow, quiet floor..."
              className="w-full input-coastal px-3 py-2"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1F4E5F]/10">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="px-4 py-2 rounded-full bg-[#F4EFE6] hover:bg-[#EAE3D6] text-[#6F7C82] font-semibold transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary px-6 py-2 font-semibold"
            >
              Create Reservation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}