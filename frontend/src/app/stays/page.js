'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '../../lib/api';
import Modal from '../../components/Modal';
import { useDialog } from '../../components/DialogProvider';
import {
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  BedDouble,
  Utensils,
  Star,
  PlusCircle
} from 'lucide-react';

export default function StaysPage() {
  const { showToast, showAlert } = useDialog();
  const [inHouse, setInHouse] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('in_house');

  const [confirmedReservations, setConfirmedReservations] = useState([]);

  const [selectedResForCheckIn, setSelectedResForCheckIn] = useState(null);
  const [idType, setIdType] = useState('CNIC');
  const [idNumber, setIdNumber] = useState('');

  // Check-out confirmation modal state
  const [selectedStayForCheckOut, setSelectedStayForCheckOut] = useState(null);
  const [waiveLateFee, setWaiveLateFee] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);

  // Guest feedback modal state
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [completedStays, setCompletedStays] = useState([]);
  const [feedbackStayId, setFeedbackStayId] = useState('');
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComments, setFeedbackComments] = useState('');

  async function loadData() {
    try {
      setLoading(true);
      const [ihRes, resRes, coRes] = await Promise.all([
        api.getInHouseStays(),
        api.getReservations('status=confirmed'),
        api.getReservations('status=checked_out')
      ]);

      if (ihRes.success) setInHouse(ihRes.data);
      if (resRes.success) setConfirmedReservations(resRes.data);
      if (coRes.success) setCompletedStays(coRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitFeedback(e) {
    e.preventDefault();
    if (!feedbackStayId) return;
    try {
      await api.submitFeedback({
        stay_id: Number(feedbackStayId),
        rating: Number(feedbackRating),
        comments: feedbackComments
      });
      showToast({ message: 'Guest feedback recorded! Thank you.', tone: 'success' });
      setShowFeedbackModal(false);
      setFeedbackStayId('');
      setFeedbackRating(5);
      setFeedbackComments('');
    } catch (err) {
      showToast({ message: err.message || 'Failed to submit feedback', tone: 'error' });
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
      showToast({
        message: `Check-in successful for reservation ${resObj.code}! Room status set to Occupied.`,
        tone: 'success',
      });
      loadData();
    } catch (err) {
      showToast({ message: err.message || 'Check-in failed', tone: 'error' });
    }
  }

  async function handleSaveIdAndCheckIn(e) {
    e.preventDefault();
    if (!selectedResForCheckIn) return;
    try {
      await api.updateGuest(selectedResForCheckIn.guest_id, {
        id_type: idType,
        id_number: idNumber
      });
      await api.checkIn(selectedResForCheckIn.reservation_id);
      showToast({
        message: `Guest ID recorded and reservation ${selectedResForCheckIn.code} checked in!`,
        tone: 'success',
      });
      setSelectedResForCheckIn(null);
      loadData();
    } catch (err) {
      showToast({ message: err.message || 'Check-in failed', tone: 'error' });
    }
  }

  function openCheckOutModal(stay) {
    setSelectedStayForCheckOut(stay);
    setWaiveLateFee(false);
  }

  async function confirmCheckOut() {
    if (!selectedStayForCheckOut) return;
    const { reservation_id, stay_id, days_overdue } = selectedStayForCheckOut;
    const isOverdue = Number(days_overdue || 0) > 0;

    try {
      setCheckingOut(true);
      const res = await api.checkOut(
        reservation_id,
        stay_id ? [stay_id] : null,
        isOverdue && waiveLateFee
      );
      const hkInfo = (res.housekeeping_assignments || [])
        .map((h) =>
          h.assigned_to_name
            ? `Room ${h.room_number} assigned to ${h.assigned_to_name}`
            : `Room ${h.room_number} added to housekeeping queue`
        )
        .join('; ');

      setSelectedStayForCheckOut(null);

      if (res.invoice_id) {
        await showAlert({
          title: 'Check-Out Completed',
          message: `${res.message || 'Check-out completed!'}${hkInfo ? `\nHousekeeping: ${hkInfo}` : ''}\nOpening ${res.invoice_no || 'billing'}...`,
          tone: 'success',
        });
        window.location.href = `/billing?invoiceId=${encodeURIComponent(String(res.invoice_id))}`;
      } else {
        await showAlert({
          title: 'Room Checked Out',
          message: `${res.message || 'Room checked out.'}${hkInfo ? `\nHousekeeping: ${hkInfo}` : ''}\nInvoice will be generated once the final room on this reservation checks out.`,
          tone: 'success',
        });
        loadData();
      }
    } catch (err) {
      showToast({ message: err.message || 'Check-out failed', tone: 'error' });
    } finally {
      setCheckingOut(false);
    }
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#14213D]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#14213D] font-semibold block mb-1">
            Guest Reception
          </span>
          <h1 className="text-3xl text-[#14213D]">Check-In &amp; Check-Out Desk</h1>
          <p className="text-sm text-[#5C574F] mt-1">
            Enforce ID validation, room readiness checks, active stays, and post-checkout housekeeping handoff.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowFeedbackModal(true)}
            className="btn-primary flex items-center gap-2 text-xs font-semibold px-4 py-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record Guest Feedback</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await api.processOverdueStays();
                const d = res.data || {};
                showToast({
                  message: `Overdue check completed: ${d.finedCount || 0} fine(s) recorded, ${d.autoCheckedOutCount || 0} stay(s) auto-checked out.`,
                  tone: 'success',
                });
                loadData();
              } catch (err) {
                showToast({ message: err.message || 'Overdue check failed', tone: 'error' });
              }
            }}
            className="btn-secondary text-xs font-semibold px-4 py-2"
          >
            Process Overdue Checkouts
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setActiveTab('in_house')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold transition ${
            activeTab === 'in_house'
              ? 'bg-[#14213D] text-white'
              : 'bg-[#F7F4EE] text-[#5C574F] hover:text-[#202322] shadow-[0_2px_8px_rgba(31,78,95,0.06)]'
          }`}
        >
          <BedDouble className="w-4 h-4" />
          <span>Currently In-House ({inHouse.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('check_in')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold transition ${
            activeTab === 'check_in'
              ? 'bg-[#14213D] text-white'
              : 'bg-[#F7F4EE] text-[#5C574F] hover:text-[#202322] shadow-[0_2px_8px_rgba(31,78,95,0.06)]'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>Arrivals Ready for Check-In ({confirmedReservations.length})</span>
        </button>
      </div>

      {/* TAB 1: IN-HOUSE STAYS */}
      {activeTab === 'in_house' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#202322]">
              <thead className="bg-[#EFEAE0] text-[#5C574F] font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3.5 px-5">Room</th>
                  <th className="py-3.5 px-5">Guest Name</th>
                  <th className="py-3.5 px-5">Checked In At</th>
                  <th className="py-3.5 px-5">Scheduled Departure</th>
                  <th className="py-3.5 px-5">Room Orders</th>
                  <th className="py-3.5 px-5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#14213D]/10">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-[#5C574F]">
                      Loading in-house stays...
                    </td>
                  </tr>
                ) : inHouse.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-[#5C574F]">
                      All rooms are currently vacant. No guests in-house.
                    </td>
                  </tr>
                ) : (
                  inHouse.map((stay) => {
                    const overdueDays = Number(stay.days_overdue || 0);
                    const isOverdue = overdueDays > 0;
                    const lateFee = Number(
                      stay.estimated_late_fee ?? overdueDays * Number(stay.rate_per_night || 0)
                    );

                    return (
                      <tr
                        key={stay.stay_id}
                        className={`transition-colors ${
                          isOverdue ? 'bg-[#8C3B2B]/6 hover:bg-[#8C3B2B]/12' : 'hover:bg-[#EEECE6]/60'
                        }`}
                      >
                        <td className="py-3.5 px-5">
                          <span className="text-base font-bold text-[#14213D] font-mono block">
                            Room {stay.room_number}
                          </span>
                          <span className="text-[11px] text-[#5C574F]">
                            {stay.room_type} (Floor {stay.floor})
                          </span>
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="font-semibold text-[#202322]">{stay.guest_name}</div>
                          <div className="text-[11px] text-[#5C574F]">{stay.guest_phone}</div>
                          <div className="text-[10px] text-[#14213D] font-mono mt-0.5">{stay.res_code}</div>
                        </td>
                        <td className="py-3.5 px-5 font-mono text-[#5C574F]">
                          {stay.actual_check_in}
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="font-semibold text-[#14213D]">{stay.check_out_date}</div>
                          {isOverdue && (
                            <div className="mt-1 space-y-1">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#8C3B2B] bg-[#8C3B2B]/20 px-2.5 py-0.5 rounded-full">
                                <AlertTriangle className="w-3 h-3" />
                                {overdueDays} day(s) overdue!
                              </span>
                              {lateFee > 0 && (
                                <div className="text-[11px] font-mono font-semibold text-[#8C3B2B]">
                                  Late fine: PKR {lateFee.toLocaleString()}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-5">
                          <Link
                            href="/services"
                            className="inline-flex items-center gap-1.5 text-[#5C574F] hover:text-[#14213D] transition"
                          >
                            <Utensils className="w-3.5 h-3.5" />
                            <span>{stay.service_orders_count || 0} order(s)</span>
                          </Link>
                        </td>
                        <td className="py-3.5 px-5 text-center">
                          <div className="flex items-center justify-center gap-2.5">
                            <Link
                              href={`/services?stayId=${stay.stay_id}`}
                              className="btn-secondary text-xs px-3.5 py-1.5"
                            >
                              + Order
                            </Link>
                            <button
                              onClick={() => openCheckOutModal(stay)}
                              className="btn-primary text-xs font-semibold px-4 py-1.5"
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
        <div className="card overflow-hidden">
          <div className="p-4 bg-[#EFEAE0] text-xs text-[#5C574F] flex items-center justify-between">
            <span>Confirmed reservations ready for check-in today:</span>
            <span className="text-[11px]">
              ID Type and Number must be verified prior to key release.
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#202322]">
              <thead className="bg-[#EFEAE0]/70 text-[#5C574F] font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3.5 px-5">Code</th>
                  <th className="py-3.5 px-5">Guest</th>
                  <th className="py-3.5 px-5">Rooms</th>
                  <th className="py-3.5 px-5">Arrival Date</th>
                  <th className="py-3.5 px-5">ID Status</th>
                  <th className="py-3.5 px-5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#14213D]/10">
                {confirmedReservations.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-[#5C574F]">
                      A quiet desk — no confirmed bookings waiting for check-in.
                    </td>
                  </tr>
                ) : (
                  confirmedReservations.map((res) => (
                    <tr key={res.reservation_id} className="hover:bg-[#EEECE6]/60 transition-colors">
                      <td className="py-3.5 px-5 font-mono font-bold text-[#14213D]">
                        {res.code}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-[#202322]">{res.guest_name}</div>
                        <div className="text-[11px] text-[#5C574F]">{res.guest_phone}</div>
                      </td>
                      <td className="py-3.5 px-5 font-medium text-[#14213D]">
                        <div>Room {res.room_numbers || 'Assigned'}</div>
                        {Number(res.maintenance_rooms_count || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-semibold text-[#8C3B2B] bg-[#8C3B2B]/20 px-2 py-0.5 rounded-full">
                            <AlertTriangle className="w-3 h-3" /> Under Maintenance
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-[#5C574F]">
                        {res.check_in_date}
                      </td>
                      <td className="py-3.5 px-5">
                        {res.id_complete ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3F5E4D] bg-[#3F5E4D]/20 px-2.5 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3.5 h-3.5" /> ID Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9A6B2F] bg-[#9A6B2F]/25 px-2.5 py-0.5 rounded-full">
                            <AlertTriangle className="w-3.5 h-3.5" /> Missing ID
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        <button
                          onClick={() => handleCheckIn(res)}
                          disabled={Number(res.maintenance_rooms_count || 0) > 0}
                          className="btn-primary disabled:opacity-45 disabled:cursor-not-allowed font-semibold text-xs px-4 py-1.5"
                        >
                          {Number(res.maintenance_rooms_count || 0) > 0 ? 'Maintenance Blocked' : 'Check In Now'}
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

      {/* CHECK-OUT CONFIRMATION MODAL */}
      <Modal
        isOpen={Boolean(selectedStayForCheckOut)}
        onClose={() => !checkingOut && setSelectedStayForCheckOut(null)}
        title="Confirm Guest Check-Out"
        maxWidth="max-w-md"
      >
        {selectedStayForCheckOut && (() => {
          const overdueDays = Number(selectedStayForCheckOut.days_overdue || 0);
          const isOverdue = overdueDays > 0;
          const lateFee = Number(
            selectedStayForCheckOut.estimated_late_fee ??
              overdueDays * Number(selectedStayForCheckOut.rate_per_night || 0)
          );

          return (
            <div className="space-y-4 text-xs">
              <div className="surface-subtle p-3.5 space-y-1 text-[#202322]">
                <div className="font-semibold text-[#14213D] text-sm">
                  Room {selectedStayForCheckOut.room_number} — {selectedStayForCheckOut.guest_name}
                </div>
                <div className="text-[#5C574F]">
                  Reservation <span className="font-mono">{selectedStayForCheckOut.res_code}</span> · Scheduled Departure:{' '}
                  <span className="font-semibold text-[#202322]">{selectedStayForCheckOut.check_out_date}</span>
                </div>
              </div>

              {isOverdue && (
                <div className="bg-[#8C3B2B]/15 border border-[#8C3B2B]/30 p-3.5 rounded-[10px] space-y-2 text-[#8C3B2B]">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Overstay Detected ({overdueDays} day(s) past check-out)</span>
                  </div>
                  <p>
                    An automatic late check-out penalty of{' '}
                    <strong className="font-mono">PKR {lateFee.toLocaleString()}</strong> will be added to the invoice upon generation.
                  </p>
                  <label className="flex items-center gap-2 pt-1 text-[#202322] font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={waiveLateFee}
                      onChange={(e) => setWaiveLateFee(e.target.checked)}
                      className="rounded border-[#14213D]/30"
                    />
                    <span>Waive late check-out penalty on invoice</span>
                  </label>
                </div>
              )}

              <p className="text-[#5C574F]">
                Confirming check-out will set Room {selectedStayForCheckOut.room_number} to{' '}
                <strong className="text-[#14213D]">Cleaning</strong>, create a housekeeping task, and redirect you to billing.
              </p>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#14213D]/10">
                <button
                  type="button"
                  disabled={checkingOut}
                  onClick={() => setSelectedStayForCheckOut(null)}
                  className="px-4 py-2 text-[#5C574F] hover:text-[#202322]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={checkingOut}
                  onClick={confirmCheckOut}
                  className="btn-primary px-5 py-2 font-semibold"
                >
                  {checkingOut ? 'Processing...' : 'Complete Check-Out'}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* ID VERIFICATION POPUP MODAL */}
      <Modal
        isOpen={Boolean(selectedResForCheckIn)}
        onClose={() => setSelectedResForCheckIn(null)}
        title="Guest ID Verification Required"
        maxWidth="max-w-md"
      >
        {selectedResForCheckIn && (
          <form onSubmit={handleSaveIdAndCheckIn} className="space-y-4 text-xs">
            <div className="bg-[#9A6B2F]/22 p-3.5 rounded-[10px] text-[#9A6B2F] text-xs">
              <strong className="block mb-1 font-semibold">Enforced Security Check:</strong>
              Per hotel policy, guest identification document must be recorded before check-in.
            </div>

            <div>
              <span className="text-[#5C574F] block mb-1">Guest</span>
              <div className="p-3 surface-subtle text-[#14213D] font-medium">
                {selectedResForCheckIn.guest_name} ({selectedResForCheckIn.guest_phone})
              </div>
            </div>

            <div>
              <label className="text-[#5C574F] block mb-1 font-medium">ID Document Type *</label>
              <select
                value={idType}
                onChange={(e) => setIdType(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              >
                <option value="CNIC">CNIC (National ID)</option>
                <option value="Passport">Passport</option>
                <option value="License">Driving License</option>
                <option value="Other">Other Official ID</option>
              </select>
            </div>

            <div>
              <label className="text-[#5C574F] block mb-1 font-medium">ID Document Number *</label>
              <input
                type="text"
                required
                inputMode={idType === 'CNIC' || idType === 'Passport' ? 'numeric' : 'text'}
                maxLength={idType === 'CNIC' ? 13 : idType === 'Passport' ? 12 : 20}
                placeholder={idType === 'Passport' ? 'Digits only (6-12 digits)' : 'e.g. 3520212345671 or ID No.'}
                value={idNumber}
                onChange={(e) => {
                  const v = e.target.value;
                  setIdNumber(
                    idType === 'CNIC' || idType === 'Passport' ? v.replace(/\D+/g, '') : v
                  );
                }}
                className="w-full input-coastal px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#14213D]/10">
              <button
                type="button"
                onClick={() => setSelectedResForCheckIn(null)}
                className="px-4 py-2 text-[#5C574F] hover:text-[#202322]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary px-5 py-2 font-semibold"
              >
                Save ID &amp; Complete Check-In
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Record Guest Feedback Modal */}
      <Modal
        isOpen={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        title="Record Guest Feedback"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmitFeedback} className="space-y-4 text-xs">
          <div>
            <label className="text-[#5C574F] block mb-1 font-medium">Select Finished Stay *</label>
            <select
              required
              value={feedbackStayId}
              onChange={(e) => setFeedbackStayId(e.target.value)}
              className="w-full input-coastal px-3 py-2"
            >
              <option value="">-- Choose Completed Stay --</option>
              {completedStays.map((r) => (
                <option key={r.reservation_id} value={r.reservation_id}>
                  {r.code} - {r.guest_name} (Room {r.room_numbers})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[#5C574F] block mb-1 font-medium">Rating (1 to 5 Stars)</label>
            <div className="flex items-center gap-2.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setFeedbackRating(star)}
                  className={`p-2 rounded-[10px] flex items-center gap-1 transition ${
                    feedbackRating >= star
                      ? 'bg-[#9A6B2F]/30 text-[#9A6B2F] font-bold'
                      : 'bg-[#EEECE6] text-[#5C574F]'
                  }`}
                >
                  <Star className={`w-4 h-4 ${feedbackRating >= star ? 'fill-[#9A6B2F] text-[#9A6B2F]' : ''}`} />
                  <span>{star}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[#5C574F] block mb-1 font-medium">Guest Comments *</label>
            <textarea
              rows="3"
              required
              value={feedbackComments}
              onChange={(e) => setFeedbackComments(e.target.value)}
              placeholder="e.g. Excellent service, clean room, breakfast was delicious!"
              className="w-full input-coastal p-3"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-[#14213D]/10">
            <button
              type="button"
              onClick={() => setShowFeedbackModal(false)}
              className="px-4 py-2 text-[#5C574F] hover:text-[#202322]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary font-semibold px-5 py-2"
            >
              Submit Feedback
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}