'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import Modal from '../../components/Modal';
import {
  BarChart3,
  TrendingUp,
  CreditCard,
  BedDouble,
  Utensils,
  Star,
  PlusCircle,
  Calendar,
  DollarSign
} from 'lucide-react';

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [feedbackList, setFeedbackList] = useState([]);
  const [feedbackStats, setFeedbackStats] = useState({});
  const [loading, setLoading] = useState(true);

  // New feedback modal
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
      // Find stay_id from completed stay / reservation
      await api.submitFeedback({
        stay_id: Number(feedbackStayId),
        rating: Number(feedbackRating),
        comments: feedbackComments
      });
      alert('Feedback recorded! Thank you.');
      setShowFeedbackModal(false);
      setFeedbackComments('');
      loadAnalytics();
    } catch (err) {
      alert(err.message || 'Failed to submit feedback');
    }
  }

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-500 text-sm">
        Calculating financial reports and metrics...
      </div>
    );
  }

  const roomTypeRev = data?.roomTypeRevenue || [];
  const serviceCatRev = data?.serviceCategoryRevenue || [];
  const paymentMethods = data?.paymentMethods || [];
  const monthlyRev = data?.monthlyRevenue || [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Reports &amp; Analytics</h1>
          <p className="text-sm text-slate-400 mt-1">
            ADR, RevPAR, department revenues, cash collections, and guest satisfaction ratings.
          </p>
        </div>
        <button
          onClick={() => setShowFeedbackModal(true)}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-lg shadow-blue-600/20 transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Record Guest Feedback</span>
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Average Daily Rate (ADR)</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-white font-mono">
            PKR {Number(data?.adr || 0).toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Per room night sold</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>RevPAR</span>
            <BedDouble className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-white font-mono">
            PKR {Number(data?.revpar || 0).toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Revenue per available room</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Average Length of Stay</span>
            <Calendar className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-white">
            {data?.avg_nights || 0} <span className="text-sm font-normal text-slate-400">Nights</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Avg booking lead time: {data?.avg_lead_days || 0}d</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Guest Rating</span>
            <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-white flex items-center gap-2">
            <span>{feedbackStats?.avg_rating || '5.0'}</span>
            <span className="text-xs text-slate-400">/ 5.0</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">{feedbackStats?.total_reviews || 0} Verified Review(s)</p>
        </div>
      </div>

      {/* Revenue Breakdown Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Room Revenue by Room Type */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <BedDouble className="w-4 h-4 text-blue-400" />
              <h3 className="font-semibold text-white text-sm">Room Revenue by Type</h3>
            </div>
            <span className="text-[11px] text-slate-500">From finalized invoice items</span>
          </div>

          <div className="space-y-3">
            {roomTypeRev.length === 0 ? (
              <p className="text-slate-500 text-xs py-4 text-center">No room revenue data yet.</p>
            ) : (
              roomTypeRev.map((r, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs">
                  <div>
                    <span className="font-semibold text-white block">{r.room_type}</span>
                    <span className="text-slate-500 text-[11px]">{r.room_nights} Room Night(s)</span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-white block">PKR {Number(r.revenue).toLocaleString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Service Revenue by Category */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Utensils className="w-4 h-4 text-emerald-400" />
              <h3 className="font-semibold text-white text-sm">Service Revenue by Category</h3>
            </div>
            <span className="text-[11px] text-slate-500">Delivered &amp; billed orders</span>
          </div>

          <div className="space-y-3">
            {serviceCatRev.length === 0 ? (
              <p className="text-slate-500 text-xs py-4 text-center">No service revenue recorded yet.</p>
            ) : (
              serviceCatRev.map((s, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs">
                  <div>
                    <span className="font-semibold text-white capitalize block">{s.category}</span>
                    <span className="text-slate-500 text-[11px]">{s.units_sold} Units Billed</span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-emerald-400 block">PKR {Number(s.revenue).toLocaleString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Cash Collections by Payment Method */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-purple-400" />
            <h3 className="font-semibold text-white text-sm">Cash Collections by Payment Method</h3>
          </div>
          <span className="text-[11px] text-slate-500">Net of refunds</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {paymentMethods.map((pm, i) => (
            <div key={i} className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-center">
              <span className="text-xs uppercase font-semibold text-slate-400 block tracking-wider">
                {pm.method.replace('_', ' ')}
              </span>
              <span className="text-lg font-bold text-white font-mono block mt-1">
                PKR {Number(pm.net_amount).toLocaleString()}
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">{pm.transactions} transaction(s)</span>
            </div>
          ))}
        </div>
      </div>

      {/* Guest Feedback & Reviews */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-400" />
            <h3 className="font-semibold text-white text-sm">Verified Guest Feedback</h3>
          </div>
          <span className="text-[11px] text-slate-500">Post-checkout guest ratings</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {feedbackList.length === 0 ? (
            <p className="text-slate-500 text-xs py-8 text-center col-span-2">
              No feedback entries recorded yet.
            </p>
          ) : (
            feedbackList.map((f) => (
              <div key={f.feedback_id} className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{f.guest_name}</span>
                    <span className="text-slate-500">&bull; Room {f.room_number}</span>
                  </div>
                  <div className="flex items-center text-amber-400 font-bold">
                    {Array.from({ length: f.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                </div>
                <p className="text-slate-300 italic">&ldquo;{f.comments}&rdquo;</p>
                <div className="text-[10px] text-slate-500 font-mono">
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
            <label className="text-slate-400 block mb-1 font-medium">Select Finished Stay *</label>
            <select
              required
              value={feedbackStayId}
              onChange={(e) => setFeedbackStayId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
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
            <label className="text-slate-400 block mb-1 font-medium">Rating (1 to 5 Stars)</label>
            <div className="flex items-center gap-3">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setFeedbackRating(star)}
                  className={`p-2 rounded-lg border flex items-center gap-1 ${
                    feedbackRating >= star
                      ? 'bg-amber-500/20 border-amber-500 text-amber-400 font-bold'
                      : 'bg-slate-950 border-slate-800 text-slate-500'
                  }`}
                >
                  <Star className={`w-4 h-4 ${feedbackRating >= star ? 'fill-amber-400' : ''}`} />
                  <span>{star}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">Guest Comments</label>
            <textarea
              rows="3"
              required
              value={feedbackComments}
              onChange={(e) => setFeedbackComments(e.target.value)}
              placeholder="e.g. Excellent service, clean room, breakfast was delicious!"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-white"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setShowFeedbackModal(false)}
              className="px-4 py-2 text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-4 py-2 rounded-xl transition"
            >
              Save Feedback
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
