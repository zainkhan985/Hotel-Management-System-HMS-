'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Search, Calendar, BedDouble, Users, CheckCircle2, AlertCircle } from 'lucide-react';

const STATUS_LABELS = {
  pending: { label: 'Pending Confirmation', cls: 'bg-[#9A6B2F]/25 text-[#9A6B2F]' },
  confirmed: { label: 'Confirmed', cls: 'bg-[#3F5E4D]/20 text-[#3F5E4D]' },
  checked_in: { label: 'Checked In', cls: 'bg-[#14213D]/15 text-[#14213D]' },
  checked_out: { label: 'Completed (Checked Out)', cls: 'bg-[#5C574F]/15 text-[#202322]' },
  cancelled: { label: 'Cancelled', cls: 'bg-[#8C3B2B]/20 text-[#8C3B2B]' },
  no_show: { label: 'No Show', cls: 'bg-[#8C3B2B]/20 text-[#8C3B2B]' },
};

function BookingStatusContent() {
  const searchParams = useSearchParams();
  const [code, setCode] = useState(searchParams.get('code') || '');
  const [verification, setVerification] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(null);

  async function handleLookup(e) {
    e.preventDefault();
    setError('');
    setBooking(null);
    setLoading(true);
    try {
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
      const res = await fetch(`${apiBase}/api/reservations/public-lookup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim(), verification: verification.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Could not find a matching booking.');
        return;
      }
      setBooking(data.data);
    } catch {
      setError('Unable to check booking status right now. Please try again later.');
    } finally {
      setLoading(false);
    }
  }

  const badge = booking
    ? STATUS_LABELS[booking.status] || { label: booking.status, cls: 'bg-[#5C574F]/15 text-[#202322]' }
    : null;

  return (
    <div className="min-h-screen bg-[#EEECE6] flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#F7F4EE] rounded-[18px] shadow-sm border border-[#14213D]/10 p-7 space-y-6">
        <div className="space-y-1.5">
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#14213D] font-semibold block">
            AURELMONT HOUSE
          </span>
          <h1 className="text-2xl font-editorial text-[#14213D]">Check Booking Status</h1>
          <p className="text-xs text-[#5C574F]">
            Enter your reservation ID and the email address, phone number, or last name used for your booking.
          </p>
        </div>

        <form onSubmit={handleLookup} className="space-y-4 text-xs">
          <div>
            <label htmlFor="code" className="block font-semibold text-[#202322] mb-1.5">
              Reservation ID
            </label>
            <input
              id="code"
              type="text"
              required
              placeholder="e.g. HMS-7K4Q9XD2"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="w-full input-coastal px-3.5 py-2.5 font-mono uppercase tracking-wider"
            />
          </div>

          <div>
            <label htmlFor="verification" className="block font-semibold text-[#202322] mb-1.5">
              Email, Phone Number, or Last Name
            </label>
            <input
              id="verification"
              type="text"
              required
              placeholder="e.g. guest@example.com or 03001234567"
              value={verification}
              onChange={(e) => setVerification(e.target.value)}
              className="w-full input-coastal px-3.5 py-2.5"
            />
          </div>

          {error && (
            <div className="p-3 rounded-[10px] bg-[#8C3B2B]/15 text-[#8C3B2B] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-primary py-2.5 font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'Checking...' : 'Find Booking'}</span>
          </button>
        </form>

        {booking && (
          <div className="p-5 rounded-[14px] bg-[#EEECE6] border border-[#14213D]/10 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#14213D]/10">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#5C574F] block">
                  Reservation ID
                </span>
                <span className="font-mono font-bold text-base text-[#14213D]">
                  {booking.public_code}
                </span>
              </div>
              <span className={`px-3 py-1 rounded-full font-semibold ${badge.cls}`}>
                {badge.label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-start gap-2">
                <Calendar className="w-4 h-4 text-[#14213D] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#5C574F] block">Check-In</span>
                  <span className="font-semibold text-[#202322]">{booking.check_in_date}</span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Calendar className="w-4 h-4 text-[#14213D] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#5C574F] block">Check-Out</span>
                  <span className="font-semibold text-[#202322]">{booking.check_out_date}</span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <BedDouble className="w-4 h-4 text-[#14213D] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#5C574F] block">Room Type(s)</span>
                  <span className="font-semibold text-[#202322]">{booking.room_types}</span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Users className="w-4 h-4 text-[#14213D] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#5C574F] block">Guests</span>
                  <span className="font-semibold text-[#202322]">
                    {booking.adults} Adult(s){booking.children > 0 ? `, ${booking.children} Child(ren)` : ''}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#14213D]/10">
              <span className="text-[#5C574F] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#3F5E4D]" />
                Estimated Total ({booking.nights} night(s), incl. tax)
              </span>
              <span className="font-mono font-bold text-sm text-[#14213D]">
                PKR {Number(booking.estimated_total || 0).toLocaleString()}
              </span>
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-[#14213D]/10 flex items-center justify-between text-[11px] text-[#5C574F]">
          <span>For privacy, ID and payment details are not shown here.</span>
          <Link href="/login" className="text-[#14213D] font-semibold hover:underline">
            Staff Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function BookingStatusPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#EEECE6] flex items-center justify-center text-xs text-[#5C574F]">
          Loading booking lookup...
        </div>
      }
    >
      <BookingStatusContent />
    </Suspense>
  );
}
