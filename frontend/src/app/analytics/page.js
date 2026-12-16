'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useDialog } from '../../components/DialogProvider';
import {
  CreditCard,
  BedDouble,
  Utensils,
  Star,
  PlusCircle,
  TrendingUp,
  TrendingDown,
  Award,
  Globe,
  Users
} from 'lucide-react';

export default function AnalyticsPage() {
  const { showToast } = useDialog();
  const [data, setData] = useState(null);
  const [feedbackList, setFeedbackList] = useState([]);
  const [feedbackStats, setFeedbackStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [profitView, setProfitView] = useState('month'); // 'month' | 'season'

  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackStayId, setFeedbackStayId] = useState('');
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComments, setFeedbackComments] = useState('');
  const [completedStays, setCompletedStays] = useState([]);

  async function loadAnalytics() {
    try {
      setLoading(true);
      const [aRes, fRes, resRes] = await Promise.all([
        api.getAnalytics(),
        api.getFeedback(),
        api.getReservations('status=checked_out')
      ]);

      if (aRes.success) setData(aRes.data);
      if (fRes.success) {
        setFeedbackList(fRes.data);
        setFeedbackStats(fRes.stats || {});
      }
      if (resRes.success) {
        setCompletedStays(resRes.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAnalytics();
  }, []);

  async function handleSubmitFeedback(e) {
    e.preventDefault();
    if (!feedbackStayId) return;

    try {
      await api.submitFeedback({
        stay_id: Number(feedbackStayId),
        rating: Number(feedbackRating),
        comments: feedbackComments
      });
      showToast({ message: 'Feedback recorded! Thank you.', tone: 'success' });
      setShowFeedbackModal(false);
      setFeedbackComments('');
      loadAnalytics();
    } catch (err) {
      showToast({ message: err.message || 'Failed to submit feedback', tone: 'error' });
    }
  }

  if (loading) {
    return (
      <div className="py-20 text-center text-[#5C574F] text-sm">
        Calculating financial reports and metrics...
      </div>
    );
  }

  const topRooms = data?.topRooms || [];
  const roomTypeOccupancy = data?.roomTypeOccupancy || [];
  const monthlyProfit = data?.monthlyProfit || [];
  const seasonalProfit = data?.seasonalProfit || [];
  const peakMonth = data?.peakMonth || null;
  const lowestMonth = data?.lowestMonth || null;
  const peakSeason = data?.peakSeason || null;
  const lowestSeason = data?.lowestSeason || null;
  const topStaff = data?.topStaff || [];
  const channelPerformance = data?.channelPerformance || [];
  const topServices = data?.topServices || [];
  const paymentMethods = data?.paymentMethods || [];

  const activeProfitRows = profitView === 'month' ? monthlyProfit : seasonalProfit;
  const maxProfit = Math.max(...activeProfitRows.map((r) => Number(r.net_profit || 0)), 1);
  const totalChannelBookings = channelPerformance.reduce((sum, c) => sum + Number(c.total_bookings || 0), 0);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#14213D]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#14213D] font-semibold block mb-1">
            Performance Ledger
          </span>
          <h1 className="text-3xl text-[#14213D]">Reports &amp; Analytics</h1>
          <p className="text-sm text-[#5C574F] mt-1">
            Room occupancy rankings, peak &amp; lowest profit periods, staff &amp; channel performance, and guest ratings.
          </p>
        </div>
        <button
          onClick={() => setShowFeedbackModal(true)}
          className="btn-primary flex items-center gap-2 font-semibold text-xs px-5 py-2.5"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Record Guest Feedback</span>
        </button>
      </div>

      {/* Top KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        <div className="card p-5">
          <span className="text-xs text-[#5C574F] font-medium block">Average Daily Rate (ADR)</span>
          <div className="stat-number mt-2 text-2xl text-[#14213D]">
            PKR {Number(data?.adr || 0).toLocaleString()}
          </div>
          <p className="mt-1.5 text-[11px] text-[#5C574F]">Per room night sold</p>
        </div>

        <div className="card p-5">
          <span className="text-xs text-[#5C574F] font-medium block">RevPAR</span>
          <div className="stat-number mt-2 text-2xl text-[#14213D]">
            PKR {Number(data?.revpar || 0).toLocaleString()}
          </div>
          <p className="mt-1.5 text-[11px] text-[#5C574F]">Revenue per available room</p>
        </div>

        <div className="card p-5">
          <span className="text-xs text-[#5C574F] font-medium block">Average Length of Stay</span>
          <div className="stat-number mt-2 text-2xl text-[#14213D]">
            {data?.avg_nights || 0} <span className="text-sm font-sans font-normal text-[#5C574F]">Nights</span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#5C574F]">Avg lead time: {data?.avg_lead_days || 0}d</p>
        </div>

        <div className="card p-5">
          <span className="text-xs text-[#5C574F] font-medium block">Guest Rating</span>
          <div className="stat-number mt-2 text-2xl text-[#14213D] flex items-center gap-2">
            <span>{feedbackStats?.avg_rating || '5.0'}</span>
            <Star className="w-4 h-4 text-[#9A6B2F] fill-[#9A6B2F]" />
            <span className="text-xs font-sans font-normal text-[#5C574F]">/ 5.0</span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#5C574F]">{feedbackStats?.total_reviews || 0} Verified Review(s)</p>
        </div>
      </div>

      {/* 1. Most-Booked Room & Room Type Occupancy */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Booked Rooms */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#14213D]/10 pb-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#8C3B2B]" />
              <h2 className="text-lg text-[#14213D]">Most-Booked Rooms</h2>
            </div>
            <span className="text-[11px] text-[#5C574F]">Ranked by confirmed &amp; completed stays</span>
          </div>

          {topRooms.length === 0 ? (
            <p className="text-xs text-[#5C574F] py-6 text-center">No room booking records yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {topRooms.map((room, idx) => (
                <div
                  key={room.room_id}
                  className="surface-subtle p-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[11px] font-bold flex-shrink-0 ${
                        idx === 0
                          ? 'bg-[#8C3B2B] text-white'
                          : idx === 1
                          ? 'bg-[#14213D] text-white'
                          : 'bg-[#F7F4EE] text-[#14213D]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#14213D]">
                          Room {room.room_number}
                        </span>
                        <span className="text-[#5C574F] truncate">
                          ({room.room_type} &bull; Floor {room.floor})
                        </span>
                      </div>
                      <div className="text-[11px] text-[#5C574F] mt-0.5">
                        {room.bookings_count} booking(s) &bull; {room.booked_nights} night(s) &bull; {room.occupancy_pct}% 30d occ.
                      </div>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="font-mono font-bold text-[#3F5E4D] block">
                      PKR {Number(room.estimated_revenue || 0).toLocaleString()}
                    </span>
                    <StatusBadge status={room.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Room Type Occupancy & Demand */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#14213D]/10 pb-3">
            <div className="flex items-center gap-2">
              <BedDouble className="w-4 h-4 text-[#3F5E4D]" />
              <h2 className="text-lg text-[#14213D]">Room Type Occupancy &amp; Demand</h2>
            </div>
            <span className="text-[11px] text-[#5C574F]">Live + historical booking share</span>
          </div>

          {roomTypeOccupancy.length === 0 ? (
            <p className="text-xs text-[#5C574F] py-6 text-center">No room type data available.</p>
          ) : (
            <div className="space-y-3.5">
              {roomTypeOccupancy.map((rt) => (
                <div key={rt.room_type_id} className="surface-subtle p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[#14213D] text-sm">{rt.room_type}</span>
                      <span className="text-[#5C574F] ml-2 text-[11px]">
                        ({rt.currently_occupied}/{rt.total_rooms} occupied now)
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[#14213D]">
                      PKR {Number(rt.revenue || 0).toLocaleString()}
                    </span>
                  </div>

                  <div className="h-2 w-full bg-[#E6DFD1] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#3F5E4D] rounded-full transition-all"
                      style={{ width: `${Math.min(100, Number(rt.historical_occupancy_pct || 0))}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#5C574F]">
                    <span>
                      {rt.bookings_count} booking(s) &bull; {rt.booked_nights} room night(s)
                    </span>
                    <span className="font-mono text-[#14213D] font-semibold">
                      Live: {rt.current_occupancy_pct || 0}% &bull; 30d: {rt.historical_occupancy_pct || 0}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 2. Highest- & Lowest-Profit Months / Seasons */}
      <div className="card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3.5 border-b border-[#14213D]/10">
          <div>
            <h2 className="text-xl text-[#14213D]">Highest- &amp; Lowest-Profit Months and Seasons</h2>
            <p className="text-xs text-[#5C574F] mt-0.5">
              Net operating revenue (net payments after refunds, or invoiced subtotal less discounts excluding GST; operating costs not stored in DB).
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-[#EEECE6] p-1 rounded-full self-start">
            <button
              type="button"
              onClick={() => setProfitView('month')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                profitView === 'month'
                  ? 'bg-[#14213D] text-white'
                  : 'text-[#5C574F] hover:text-[#202322]'
              }`}
            >
              By Month
            </button>
            <button
              type="button"
              onClick={() => setProfitView('season')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                profitView === 'season'
                  ? 'bg-[#14213D] text-white'
                  : 'text-[#5C574F] hover:text-[#202322]'
              }`}
            >
              By Season
            </button>
          </div>
        </div>

        {/* Peak & Lowest Highlight Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-[12px] bg-[#3F5E4D]/[0.16] flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <TrendingUp className="w-5 h-5 text-[#3F5E4D] mt-0.5 flex-shrink-0" />
              <div>
                <span className="text-[11px] uppercase tracking-wider font-semibold text-[#3F5E4D] block">
                  Peak {profitView === 'month' ? 'Month' : 'Season'}
                </span>
                <span className="font-editorial text-xl text-[#14213D] block mt-0.5">
                  {profitView === 'month'
                    ? peakMonth?.month_label || 'No data yet'
                    : peakSeason?.season || 'No data yet'}
                </span>
                {(profitView === 'month' ? peakMonth : peakSeason) && (
                  <span className="text-[11px] text-[#3F5E4D] block mt-0.5">
                    {profitView === 'month'
                      ? `${peakMonth.season} · ${peakMonth.payments_count} payment(s), ${peakMonth.total_invoices} invoice(s)`
                      : `${peakSeason.months_count} active month(s) · ${peakSeason.payments_count} payment(s)`}
                  </span>
                )}
              </div>
            </div>
            <div className="text-right">
              <span className="stat-number text-2xl text-[#3F5E4D]">
                PKR {Number((profitView === 'month' ? peakMonth?.net_profit : peakSeason?.net_profit) || 0).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-[12px] bg-[#9A6B2F]/[0.20] flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <TrendingDown className="w-5 h-5 text-[#9A6B2F] mt-0.5 flex-shrink-0" />
              <div>
                <span className="text-[11px] uppercase tracking-wider font-semibold text-[#9A6B2F] block">
                  Lowest {profitView === 'month' ? 'Month' : 'Season'}
                </span>
                <span className="font-editorial text-xl text-[#14213D] block mt-0.5">
                  {profitView === 'month'
                    ? lowestMonth?.month_label || 'No data yet'
                    : lowestSeason?.season || 'No data yet'}
                </span>
                {(profitView === 'month' ? lowestMonth : lowestSeason) && (
                  <span className="text-[11px] text-[#9A6B2F] block mt-0.5">
                    {activeProfitRows.length === 1
                      ? 'Only 1 period has recorded transactions so far'
                      : profitView === 'month'
                      ? `${lowestMonth.season} · Discounts PKR ${Number(lowestMonth.discounts || 0).toLocaleString()}`
                      : `Refunds PKR ${Number(lowestSeason.refunds || 0).toLocaleString()}`}
                  </span>
                )}
              </div>
            </div>
            <div className="text-right">
              <span className="stat-number text-2xl text-[#9A6B2F]">
                PKR {Number((profitView === 'month' ? lowestMonth?.net_profit : lowestSeason?.net_profit) || 0).toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Period Comparison List */}
        {activeProfitRows.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#5C574F]">
            No invoice or payment records available yet to compute monthly or seasonal profit.
          </div>
        ) : (
          <div className="space-y-3">
            {activeProfitRows.map((row) => {
              const label = profitView === 'month' ? row.month_label : row.season;
              const isPeak =
                profitView === 'month'
                  ? peakMonth && row.month === peakMonth.month
                  : peakSeason && row.season === peakSeason.season;
              const isLowest =
                activeProfitRows.length > 1 &&
                (profitView === 'month'
                  ? lowestMonth && row.month === lowestMonth.month
                  : lowestSeason && row.season === lowestSeason.season);
              const pct = Math.max(4, Math.round((Number(row.net_profit || 0) / maxProfit) * 100));

              return (
                <div key={profitView === 'month' ? row.month : row.season} className="surface-subtle p-3.5 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#14213D]">{label}</span>
                      {profitView === 'month' && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F7F4EE] text-[#5C574F]">
                          {row.season}
                        </span>
                      )}
                      {isPeak && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#3F5E4D]/25 text-[#3F5E4D] font-semibold">
                          Peak
                        </span>
                      )}
                      {isLowest && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#9A6B2F]/35 text-[#9A6B2F] font-semibold">
                          Lowest
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 font-mono">
                      <span className="text-[#5C574F] text-[11px]">
                        Invoiced Net: PKR {Number(row.invoiced_net || 0).toLocaleString()}
                      </span>
                      <span className="font-bold text-[#14213D]">
                        PKR {Number(row.net_profit || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full bg-[#E6DFD1] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isLowest ? 'bg-[#9A6B2F]' : 'bg-[#3F5E4D]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Top Revenue-Generating Staff, Booking Channels & Add-On Services */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Top Revenue-Generating Staff */}
        <div className="lg:col-span-7 card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#14213D]/10 pb-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#14213D]" />
              <h2 className="text-lg text-[#14213D]">Top Revenue-Generating Staff</h2>
            </div>
            <span className="text-[11px] text-[#5C574F]">Payments processed &amp; bookings value</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#202322]">
              <thead className="bg-[#EFEAE0] text-[#5C574F] font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Staff</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-center">Bookings</th>
                  <th className="py-2.5 px-3 text-center">POS Orders</th>
                  <th className="py-2.5 px-3 text-right">Booking Value</th>
                  <th className="py-2.5 px-3 text-right">Cash Processed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#14213D]/10">
                {topStaff.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-[#5C574F]">
                      No staff revenue activity recorded yet.
                    </td>
                  </tr>
                ) : (
                  topStaff.map((st) => (
                    <tr key={st.staff_id} className="hover:bg-[#EEECE6]/60">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#14213D]">{st.full_name}</div>
                        <div className="text-[10px] text-[#5C574F]">{st.role_name}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            st.is_active
                              ? 'bg-[#3F5E4D]/20 text-[#3F5E4D]'
                              : 'bg-[#8C3B2B]/20 text-[#8C3B2B]'
                          }`}
                        >
                          {st.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-mono">{st.bookings_created}</td>
                      <td className="py-3 px-3 text-center font-mono">{st.orders_taken}</td>
                      <td className="py-3 px-3 text-right font-mono text-[#5C574F]">
                        PKR {Number(st.bookings_value || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#3F5E4D]">
                        PKR {Number(st.payments_processed || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Booking Channels */}
        <div className="lg:col-span-5 card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#14213D]/10 pb-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#8C3B2B]" />
              <h2 className="text-lg text-[#14213D]">Booking Channels</h2>
            </div>
            <span className="text-[11px] text-[#5C574F]">{totalChannelBookings} total booking(s)</span>
          </div>

          {channelPerformance.length === 0 ? (
            <p className="text-xs text-[#5C574F] py-8 text-center">No channel bookings recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {channelPerformance.map((ch) => {
                const share =
                  totalChannelBookings > 0
                    ? Math.round((Number(ch.total_bookings || 0) / totalChannelBookings) * 100)
                    : 0;
                return (
                  <div key={ch.source} className="surface-subtle p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#14213D] capitalize text-sm">
                        {String(ch.source || 'walk_in').replace('_', ' ')}
                      </span>
                      <span className="font-mono font-bold text-[#3F5E4D]">
                        PKR {Number(ch.net_paid || 0).toLocaleString()} paid
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#E6DFD1] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#8C3B2B] rounded-full"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#5C574F]">
                      <span>
                        {ch.active_bookings} active/completed &bull; {ch.cancelled_bookings} cancelled ({share}% share)
                      </span>
                      <span className="font-mono">
                        Est: PKR {Number(ch.estimated_room_revenue || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Top Add-On Services & Payment Methods */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#14213D]/10 pb-3">
            <div className="flex items-center gap-2">
              <Utensils className="w-4 h-4 text-[#3F5E4D]" />
              <h2 className="text-lg text-[#14213D]">Top Add-On Services</h2>
            </div>
            <span className="text-[11px] text-[#5C574F]">Non-cancelled POS service orders</span>
          </div>

          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {topServices.length === 0 ? (
              <p className="text-[#5C574F] text-xs py-4 text-center">No add-on services configured yet.</p>
            ) : (
              topServices.map((s) => (
                <div key={s.service_id} className="flex items-center justify-between p-3.5 surface-subtle text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#14213D]">{s.name}</span>
                      <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-[#F7F4EE] text-[#5C574F]">
                        {s.category}
                      </span>
                    </div>
                    <span className="text-[#5C574F] text-[11px] block mt-0.5">
                      {s.orders_count} order(s) &bull; {s.units_sold} unit(s) sold &bull; Base PKR {Number(s.current_price || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-[#3F5E4D] block">
                      PKR {Number(s.revenue || 0).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-5 card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#14213D]/10 pb-3">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#14213D]" />
              <h2 className="text-lg text-[#14213D]">Cash Collections by Method</h2>
            </div>
            <span className="text-[11px] text-[#5C574F]">Net of refunds</span>
          </div>

          {paymentMethods.length === 0 ? (
            <p className="text-xs text-[#5C574F] py-8 text-center">No payments recorded yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {paymentMethods.map((pm, i) => (
                <div key={i} className="surface-subtle p-4 text-center">
                  <span className="text-[11px] uppercase font-semibold text-[#5C574F] block tracking-wider">
                    {pm.method.replace('_', ' ')}
                  </span>
                  <span className="stat-number text-lg text-[#14213D] block mt-1">
                    PKR {Number(pm.net_amount).toLocaleString()}
                  </span>
                  <span className="text-[11px] text-[#5C574F] block mt-0.5">{pm.transactions} transaction(s)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Guest Feedback & Reviews */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#14213D]/10 pb-3">
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-[#9A6B2F]" />
            <h2 className="text-lg text-[#14213D]">Verified Guest Feedback</h2>
          </div>
          <span className="text-[11px] text-[#5C574F]">Post-checkout guest ratings</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {feedbackList.length === 0 ? (
            <p className="text-[#5C574F] text-xs py-8 text-center col-span-2">
              No guest reviews recorded yet.
            </p>
          ) : (
            feedbackList.map((f) => (
              <div key={f.feedback_id} className="p-4 surface-subtle space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#14213D]">{f.guest_name}</span>
                    <span className="text-[#5C574F]">&bull; Room {f.room_number}</span>
                  </div>
                  <div className="flex items-center text-[#9A6B2F]">
                    {Array.from({ length: f.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-[#9A6B2F] text-[#9A6B2F]" />
                    ))}
                  </div>
                </div>
                <p className="text-[#202322] italic">&ldquo;{f.comments}&rdquo;</p>
                <div className="text-[10px] text-[#5C574F] font-mono">
                  Recorded: {f.created_at}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* SUBMIT FEEDBACK MODAL */}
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
            <label className="text-[#5C574F] block mb-1 font-medium">Guest Comments</label>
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
              Save Feedback
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
