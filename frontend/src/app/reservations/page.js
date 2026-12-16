'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import {
  validateEmail,
  validateAlphaOnly,
  sanitizeAlphaInput,
  handleAlphaKeyDown,
  validateCountryPhone,
  validateCnic,
  sanitizeDigitsInput,
  handleDigitKeyDown,
  getHotelDateString as getLocalDateString,
} from '../../lib/validators';
import PhoneWithCountryCode from '../../components/PhoneWithCountryCode';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { useDialog } from '../../components/DialogProvider';
import { Search, PlusCircle, Eye } from 'lucide-react';

export default function ReservationsPage() {
  const { showToast, showAlert } = useDialog();
  const [todayStr, setTodayStr] = useState(() => getLocalDateString(0));

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => {
        if (d?.hotel_today) setTodayStr(d.hotel_today);
      })
      .catch(() => {});

    if (typeof window !== 'undefined') {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get('action') === 'new') {
        const freshToday = getLocalDateString(0);
        setFormCheckIn(freshToday);
        setFormCheckOut(getLocalDateString(2, freshToday));
        setDateError('');
        setShowCreateModal(true);
      }
    }
  }, []);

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
  const [formCheckIn, setFormCheckIn] = useState(() => getLocalDateString(0));
  const [formCheckOut, setFormCheckOut] = useState(() => getLocalDateString(2));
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
  const [newGuestCountryCode, setNewGuestCountryCode] = useState('');
  const [newGuestPhone, setNewGuestPhone] = useState('');
  const [newGuestEmail, setNewGuestEmail] = useState('');
  const [newGuestIdType, setNewGuestIdType] = useState('CNIC');
  const [newGuestIdNumber, setNewGuestIdNumber] = useState('');
  const [guestErrors, setGuestErrors] = useState({});

  function validateNewGuestFields() {
    const errors = {};

    const firstErr = validateAlphaOnly(newGuestFirstName, { required: true, minLength: 2, maxLength: 50 });
    if (firstErr) errors.firstName = firstErr;

    const lastErr = validateAlphaOnly(newGuestLastName, { required: true, minLength: 2, maxLength: 50 });
    if (lastErr) errors.lastName = lastErr;

    const phoneErr = validateCountryPhone(newGuestCountryCode, newGuestPhone, { required: true });
    if (phoneErr) errors.phone = phoneErr;

    if (newGuestEmail.trim()) {
      const emailErr = validateEmail(newGuestEmail);
      if (emailErr) {
        errors.email = emailErr;
      }
    }

    if (newGuestIdType === 'CNIC') {
      const cnicErr = validateCnic(newGuestIdNumber, { required: true });
      if (cnicErr) errors.idNumber = cnicErr;
    } else if (newGuestIdType === 'Passport') {
      if (!/^\d{6,12}$/.test(newGuestIdNumber.trim())) {
        errors.idNumber = 'Passport number must be 6 to 12 digits (numbers only).';
      }
    } else if (!/^[A-Za-z0-9-]{6,20}$/.test(newGuestIdNumber.trim())) {
      errors.idNumber = 'ID number must be 6 to 20 valid characters.';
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
      showToast({ message: err.message || 'Availability check failed', tone: 'error' });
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
      showToast({ message: 'Could not fetch reservation details: ' + err.message, tone: 'error' });
    }
  }

  async function handleConfirm(id) {
    try {
      await api.confirmReservation(id);
      showToast({ message: 'Reservation confirmed successfully', tone: 'success' });
      loadReservations();
      if (selectedRes) openDetail(id);
    } catch (err) {
      showToast({ message: err.message, tone: 'error' });
    }
  }

  async function handleCancelSubmit() {
    if (!selectedRes) return;
    try {
      await api.cancelReservation(selectedRes.reservation_id, cancelReason);
      showToast({ message: 'Reservation cancelled', tone: 'success' });
      setShowCancelModal(false);
      setShowDetailModal(false);
      loadReservations();
    } catch (err) {
      showToast({ message: err.message, tone: 'error' });
    }
  }

  async function handleCreateReservation(e) {
    e.preventDefault();

    const currentToday = getLocalDateString(0);
    const minCheckout = getLocalDateString(1, formCheckIn);

    if (!formCheckIn || formCheckIn < currentToday) {
      showToast({ message: 'Check-in date must be today or a future date.', tone: 'warning' });
      return;
    }

    if (!formCheckOut || formCheckOut < minCheckout) {
      showToast({ message: 'Check-out date must be at least one day after the check-in date.', tone: 'warning' });
      return;
    }

    if (selectedRoomIds.length === 0) {
      showToast({ message: 'Please select at least one room', tone: 'warning' });
      return;
    }

    const availableIds = new Set(availableRooms.map((r) => r.room_id));
    if (!selectedRoomIds.every((id) => availableIds.has(id))) {
      showToast({
        message: 'One or more selected rooms are no longer available for these dates. Please reselect.',
        tone: 'warning',
      });
      return;
    }

    const selectedRoomObjects = availableRooms.filter((r) => selectedRoomIds.includes(r.room_id));
    const [iy, im, id] = formCheckIn.split('-').map(Number);
    const [oy, om, od] = formCheckOut.split('-').map(Number);
    const stayNights = Math.max(1, Math.round((Date.UTC(oy, om - 1, od) - Date.UTC(iy, im - 1, id)) / 86400000));
    const maxDeposit = Math.round(
      selectedRoomObjects.reduce((sum, r) => sum + Number(r.base_price || 0), 0) * stayNights * 1.1 * 100
    ) / 100;
    const depVal = formDeposit ? Number(formDeposit) : 0;
    if (depVal < 0 || depVal > maxDeposit) {
      showToast({
        message: `Deposit amount (PKR ${depVal.toLocaleString()}) cannot exceed the estimated stay total with tax (PKR ${maxDeposit.toLocaleString()}).`,
        tone: 'warning',
      });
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
          first_name: newGuestFirstName,
          last_name: newGuestLastName,
          phone_country_code: newGuestCountryCode,
          phone: newGuestPhone,
          email: newGuestEmail.trim(),
          id_type: newGuestIdType,
          id_number: cleanIdNumber,
          reuse_existing: true
        });
        if (gRes.success) {
          guestIdToUse = gRes.data.guest_id;
        }
      }

      if (!guestIdToUse) {
        showToast({ message: 'Please choose or register a guest', tone: 'warning' });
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
        const emailNote =
          res.data.email_status === 'sent'
            ? '\nConfirmation email sent to guest.'
            : res.data.email_status === 'failed'
            ? `\nNote: Confirmation email failed (${res.data.email_error || 'mail error'}). You can resend it from Reservation Details.`
            : res.data.email_error
            ? `\nNote: ${res.data.email_error}`
            : '';
        await showAlert({
          title: 'Reservation Created',
          message: `Reservation created successfully!\nBooking Reference: ${res.data.public_code || res.data.code}${emailNote}`,
          tone: 'success',
        });
        setShowCreateModal(false);
        setSelectedRoomIds([]);
        setGuestErrors({});
        setDateError('');
        loadReservations();
      }
    } catch (err) {
      showToast({ message: err.message || 'Failed to create reservation', tone: 'error' });
    }
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#14213D]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#14213D] font-semibold block mb-1">
            Bookings Ledger
          </span>
          <h1 className="text-3xl text-[#14213D]">Reservations &amp; Bookings</h1>
          <p className="text-sm text-[#5C574F] mt-1">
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
                  ? 'bg-[#14213D] text-white font-semibold'
                  : 'bg-[#EEECE6] text-[#5C574F] hover:text-[#202322] hover:bg-[#EAE3D6]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#5C574F] absolute left-3.5 top-2.5" />
          <input
            type="text"
            placeholder="Search guest, code (RES-)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadReservations()}
            className="w-full input-coastal pl-9 pr-4 py-2 text-xs placeholder-[#5C574F]/70"
          />
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#202322]">
            <thead className="bg-[#EFEAE0] text-[#5C574F] font-semibold uppercase tracking-wider text-[11px]">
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
            <tbody className="divide-y divide-[#14213D]/10">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-[#5C574F]">
                    Loading reservations...
                  </td>
                </tr>
              ) : reservations.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-[#5C574F]">
                    No reservations matching current filters.
                  </td>
                </tr>
              ) : (
                reservations.map((res) => (
                  <tr key={res.reservation_id} className="hover:bg-[#EEECE6]/60 transition-colors">
                    <td className="py-3.5 px-5 font-mono font-bold text-[#14213D]">
                      {res.code}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#202322]">{res.guest_name}</div>
                      <div className="text-[11px] text-[#5C574F]">{res.guest_phone}</div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="font-medium text-[#14213D]">
                        {res.room_numbers ? `Room ${res.room_numbers}` : `${res.total_rooms} Room(s)`}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <div>{res.check_in_date} &rarr; {res.check_out_date}</div>
                      <div className="text-[11px] text-[#5C574F]">{res.nights} night(s)</div>
                    </td>
                    <td className="py-3.5 px-5 capitalize text-[#5C574F]">
                      {res.source.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-5">
                      <StatusBadge status={res.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold text-[#14213D]">
                      PKR {Number(res.estimated_room_total || 0).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <button
                        onClick={() => openDetail(res.reservation_id)}
                        className="p-2 rounded-full bg-[#EEECE6] hover:bg-[#C9C5BC]/25 text-[#14213D] transition"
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
                <span className="text-[#5C574F] block">Status</span>
                <div className="mt-1"><StatusBadge status={selectedRes.status} /></div>
              </div>
              <div>
                <span className="text-[#5C574F] block">Check-in Date</span>
                <span className="text-sm font-semibold text-[#14213D] block mt-0.5">{selectedRes.check_in_date}</span>
              </div>
              <div>
                <span className="text-[#5C574F] block">Check-out Date</span>
                <span className="text-sm font-semibold text-[#14213D] block mt-0.5">{selectedRes.check_out_date}</span>
              </div>
              <div>
                <span className="text-[#5C574F] block">Nights</span>
                <span className="text-sm font-semibold text-[#14213D] block mt-0.5">{selectedRes.nights} Nights</span>
              </div>
            </div>

            <div className="surface-subtle p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#14213D] text-sm">Guest Information</span>
                <div className="flex items-center gap-2">
                  {selectedRes.email && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const r = await api.resendReservationEmail(selectedRes.reservation_id);
                          const status = r.data?.status;
                          const tone = status === 'sent' ? 'success' : status === 'failed' ? 'error' : 'warning';
                          showToast({ message: r.message || 'Email dispatch attempted.', tone });
                          openDetail(selectedRes.reservation_id);
                        } catch (e) {
                          showToast({ message: e.message || 'Failed to resend confirmation email.', tone: 'error' });
                        }
                      }}
                      className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#14213D]/10 hover:bg-[#14213D]/20 text-[#14213D] transition"
                    >
                      {selectedRes.confirmation_email_status === 'sent'
                        ? 'Resend Confirmation Email'
                        : 'Send Confirmation Email'}
                    </button>
                  )}
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${selectedRes.id_complete ? 'bg-[#3F5E4D]/20 text-[#3F5E4D]' : 'bg-[#9A6B2F]/25 text-[#9A6B2F]'}`}>
                    {selectedRes.id_complete ? '✓ ID Verified' : '! ID Incomplete (Required for Check-In)'}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[#202322]">
                <div><span className="text-[#5C574F]">Name:</span> {selectedRes.guest_name}</div>
                <div><span className="text-[#5C574F]">Phone:</span> {selectedRes.phone}</div>
                <div><span className="text-[#5C574F]">Email:</span> {selectedRes.email || 'N/A'}</div>
                <div><span className="text-[#5C574F]">ID Type:</span> {selectedRes.id_type || 'None'}</div>
                <div><span className="text-[#5C574F]">ID Number:</span> {selectedRes.id_number || 'None'}</div>
                <div><span className="text-[#5C574F]">Created By:</span> {selectedRes.created_by_name || 'Online'}</div>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-[#14213D] text-sm mb-2">Booked Rooms (Price Snapshots)</h4>
              <div className="divide-y divide-[#14213D]/10 surface-subtle overflow-hidden">
                {selectedRes.rooms?.map((rm) => (
                  <div key={rm.reservation_room_id} className="p-3.5 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-[#14213D] text-sm">Room {rm.room_number}</span>
                      <span className="ml-2 text-[#5C574F]">({rm.room_type}, Floor {rm.floor})</span>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-[#14213D]">PKR {Number(rm.rate_per_night).toLocaleString()} / night</div>
                      <div className="text-[11px] text-[#5C574F]">Snapshot Total: PKR {Number(rm.expected_cost).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="surface-subtle p-4 space-y-2">
              <h4 className="font-semibold text-[#14213D] text-sm">Financial Summary</h4>
              <div className="flex items-center justify-between text-[#202322]">
                <span>Total Net Payments Recorded:</span>
                <span className="font-mono text-[#3F5E4D] font-bold">PKR {Number(selectedRes.net_paid || 0).toLocaleString()}</span>
              </div>
              {selectedRes.invoice ? (
                <div className="flex items-center justify-between text-[#202322] border-t border-[#14213D]/10 pt-2">
                  <span>Invoice Total ({selectedRes.invoice.invoice_no}):</span>
                  <span className="font-mono text-[#14213D] font-bold">PKR {Number(selectedRes.invoice.total_amount).toLocaleString()}</span>
                </div>
              ) : (
                <p className="text-[11px] text-[#5C574F] italic">Invoice not yet generated (generated automatically at check-out).</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#14213D]/10">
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
                  className="bg-[#8C3B2B]/18 hover:bg-[#8C3B2B]/28 text-[#8C3B2B] px-4 py-2 rounded-full font-semibold transition"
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
          <p className="text-[#5C574F]">
            Provide an optional reason for cancelling reservation{' '}
            <span className="font-mono font-semibold text-[#14213D]">{selectedRes?.code}</span>.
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
              className="px-4 py-2 rounded-full bg-[#EEECE6] text-[#5C574F] font-semibold"
            >
              Keep Booking
            </button>
            <button
              type="button"
              onClick={handleCancelSubmit}
              className="bg-[#8C3B2B] text-white px-4 py-2 rounded-full font-semibold"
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
              <label className="font-semibold text-[#14213D] text-sm">1. Guest Selection</label>
              <button
                type="button"
                onClick={() => {
                  setIsNewGuest(!isNewGuest);
                  setGuestErrors({});
                }}
                className="text-xs text-[#8C3B2B] font-semibold hover:underline"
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
                  <label className="text-[#5C574F] block mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={newGuestFirstName}
                    onKeyDown={handleAlphaKeyDown}
                    onChange={(e) => {
                      setNewGuestFirstName(sanitizeAlphaInput(e.target.value));
                      if (guestErrors.firstName) setGuestErrors({ ...guestErrors, firstName: '' });
                    }}
                    className="w-full input-coastal px-3 py-1.5"
                  />
                  {guestErrors.firstName && (
                    <p className="text-[#8C3B2B] text-[11px] mt-1">{guestErrors.firstName}</p>
                  )}
                </div>
                <div>
                  <label className="text-[#5C574F] block mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={newGuestLastName}
                    onKeyDown={handleAlphaKeyDown}
                    onChange={(e) => {
                      setNewGuestLastName(sanitizeAlphaInput(e.target.value));
                      if (guestErrors.lastName) setGuestErrors({ ...guestErrors, lastName: '' });
                    }}
                    className="w-full input-coastal px-3 py-1.5"
                  />
                  {guestErrors.lastName && (
                    <p className="text-[#8C3B2B] text-[11px] mt-1">{guestErrors.lastName}</p>
                  )}
                </div>
                <PhoneWithCountryCode
                  countryCode={newGuestCountryCode}
                  phone={newGuestPhone}
                  onChangeCountryCode={(val) => {
                    setNewGuestCountryCode(val);
                    if (guestErrors.phone) setGuestErrors({ ...guestErrors, phone: '' });
                  }}
                  onChangePhone={(val) => {
                    setNewGuestPhone(val);
                    if (guestErrors.phone) setGuestErrors({ ...guestErrors, phone: '' });
                  }}
                  required
                  error={guestErrors.phone}
                />
                <div>
                  <label className="text-[#5C574F] block mb-1">Email</label>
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
                    <p className="text-[#8C3B2B] text-[11px] mt-1">{guestErrors.email}</p>
                  )}
                </div>
                <div>
                  <label className="text-[#5C574F] block mb-1">ID Document Type</label>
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
                  <label className="text-[#5C574F] block mb-1">
                    ID Document Number *
                  </label>
                  <input
                    type="text"
                    required
                    inputMode={newGuestIdType === 'CNIC' || newGuestIdType === 'Passport' ? 'numeric' : 'text'}
                    maxLength={newGuestIdType === 'CNIC' ? 13 : newGuestIdType === 'Passport' ? 12 : 20}
                    value={newGuestIdNumber}
                    onKeyDown={newGuestIdType === 'CNIC' || newGuestIdType === 'Passport' ? (e) => handleDigitKeyDown(e) : undefined}
                    onChange={(e) => {
                      const val =
                        newGuestIdType === 'CNIC'
                          ? sanitizeDigitsInput(e.target.value, 13)
                          : newGuestIdType === 'Passport'
                          ? sanitizeDigitsInput(e.target.value, 12)
                          : e.target.value;
                      setNewGuestIdNumber(val);
                      if (guestErrors.idNumber) setGuestErrors({ ...guestErrors, idNumber: '' });
                    }}
                    placeholder={
                      newGuestIdType === 'CNIC'
                        ? '3520212345671 (13 digits)'
                        : newGuestIdType === 'Passport'
                        ? 'Digits only (6-12 digits)'
                        : 'Enter ID number'
                    }
                    className="w-full input-coastal px-3 py-1.5"
                  />
                  {guestErrors.idNumber && (
                    <p className="text-[#8C3B2B] text-[11px] mt-1">{guestErrors.idNumber}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[#5C574F] block mb-1 font-medium">Check-In Date</label>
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
              <label className="text-[#5C574F] block mb-1 font-medium">Check-Out Date</label>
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
              <label className="text-[#5C574F] block mb-1 font-medium">Adults</label>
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
              <label className="text-[#5C574F] block mb-1 font-medium">Children</label>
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
            <p className="text-[#8C3B2B] text-[11px] font-medium">{dateError}</p>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-[#14213D] text-sm">
                2. Select Available Room(s)
              </label>
              <span className="text-[#5C574F] text-xs font-mono">
                {checkingAvailability ? 'Checking availability...' : `${availableRooms.length} available`}
              </span>
            </div>

            {availableRooms.length === 0 ? (
              <div className="p-6 surface-subtle text-center text-[#5C574F]">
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
                          ? 'bg-[#C9C5BC]/30 ring-2 ring-[#14213D] text-[#14213D]'
                          : 'bg-[#EEECE6] hover:bg-[#EAE3D6] text-[#202322]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#14213D] text-sm">Room {r.room_number}</span>
                        <span className="text-[10px] text-[#5C574F]">Floor {r.floor}</span>
                      </div>
                      <div className="mt-2 text-[11px] text-[#5C574F] truncate">{r.room_type}</div>
                      <div className="mt-1 font-mono text-xs text-[#3F5E4D] font-semibold">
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
              <label className="text-[#5C574F] block mb-1">Source</label>
              <select
                value={formSource}
                onChange={(e) => setFormSource(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              >
                <option value="walk_in">Walk-In</option>
              </select>
            </div>
            <div>
              <label className="text-[#5C574F] block mb-1">Deposit Amount (Optional)</label>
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
              <label className="text-[#5C574F] block mb-1">Payment Method</label>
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
            <label className="text-[#5C574F] block mb-1">Special Requests</label>
            <textarea
              rows="2"
              value={formSpecialRequests}
              onChange={(e) => setFormSpecialRequests(e.target.value)}
              placeholder="Late check-in, extra pillow, quiet floor..."
              className="w-full input-coastal px-3 py-2"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#14213D]/10">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="px-4 py-2 rounded-full bg-[#EEECE6] hover:bg-[#EAE3D6] text-[#5C574F] font-semibold transition"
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