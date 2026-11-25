'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import {
  ReceiptText,
  CreditCard,
  Printer,
  Search,
  PlusCircle,
  CheckCircle2,
  AlertCircle,
  Tag,
  DollarSign,
  ArrowRight,
  RotateCcw
} from 'lucide-react';

function BillingContent() {
  const searchParams = useSearchParams();
  const urlResId = searchParams.get('resId');

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  // Selected Invoice Modal
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  // Discount modal
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [discountAmount, setDiscountAmount] = useState('');

  // Payment modal
  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('card');
  const [payRef, setPayRef] = useState('');

  // Refund modal
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');

  // Generate Invoice Modal
  const [showGenModal, setShowGenModal] = useState(false);
  const [checkedOutReservations, setCheckedOutReservations] = useState([]);
  const [genResId, setGenResId] = useState('');
  const [genDiscount, setGenDiscount] = useState('0');

  async function loadInvoices() {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter) params.append('status', statusFilter);
      if (search) params.append('search', search);

      const res = await api.getInvoices(params.toString());
      if (res.success) {
        setInvoices(res.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function loadReservationsForInvoice() {
    try {
      const res = await api.getReservations('status=checked_out');
      if (res.success) {
        // filter out those that already have an invoice
        setCheckedOutReservations(res.data.filter((r) => !r.invoice_id));
        if (urlResId) {
          setGenResId(urlResId);
          setShowGenModal(true);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => {
    loadInvoices();
    loadReservationsForInvoice();
  }, [statusFilter]);

  async function openInvoice(id) {
    try {
      const res = await api.getInvoice(id);
      if (res.success) {
        setSelectedInvoice(res.data);
        setShowDetailModal(true);
      }
    } catch (err) {
      alert(err.message || 'Failed to fetch invoice');
    }
  }

  async function handleGenerateInvoice(e) {
    e.preventDefault();
    if (!genResId) return;

    try {
      const res = await api.generateInvoice({
        reservation_id: Number(genResId),
        discount: Number(genDiscount || 0)
      });
      if (res.success) {
        alert(`Invoice generated successfully! Code: ${res.data.invoice_no}`);
        setShowGenModal(false);
        loadInvoices();
        loadReservationsForInvoice();
        openInvoice(res.data.invoice_id);
      }
    } catch (err) {
      alert(err.message || 'Invoice generation failed');
    }
  }

  async function handleApplyDiscount(e) {
    e.preventDefault();
    if (!selectedInvoice) return;
    try {
      await api.applyDiscount(selectedInvoice.invoice_id, Number(discountAmount));
      alert('Discount applied and invoice totals recalculated!');
      setShowDiscountModal(false);
      openInvoice(selectedInvoice.invoice_id);
      loadInvoices();
    } catch (err) {
      alert(err.message || 'Failed to apply discount');
    }
  }

  async function handleProcessPayment(e) {
    e.preventDefault();
    if (!selectedInvoice) return;
    try {
      await api.processPayment({
        reservation_id: selectedInvoice.reservation_id,
        amount: Number(payAmount),
        method: payMethod,
        transaction_ref: payRef
      });
      alert('Payment processed successfully!');
      setShowPayModal(false);
      setPayAmount('');
      setPayRef('');
      openInvoice(selectedInvoice.invoice_id);
      loadInvoices();
    } catch (err) {
      alert(err.message || 'Payment processing failed');
    }
  }

  async function handleProcessRefund(e) {
    e.preventDefault();
    if (!selectedInvoice) return;
    try {
      await api.processRefund({
        reservation_id: selectedInvoice.reservation_id,
        refund_amount: Number(refundAmount),
        method: 'cash',
        notes: refundReason
      });
      alert('Refund processed successfully!');
      setShowRefundModal(false);
      setRefundAmount('');
      setRefundReason('');
      openInvoice(selectedInvoice.invoice_id);
      loadInvoices();
    } catch (err) {
      alert(err.message || 'Refund processing failed');
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Billing &amp; Invoices</h1>
          <p className="text-sm text-slate-400 mt-1">
            Generate itemized guest folios, apply manager discounts, process payments, and track balances.
          </p>
        </div>
        <button
          onClick={() => setShowGenModal(true)}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm px-4 py-2.5 rounded-xl shadow-lg shadow-blue-600/20 transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Generate New Invoice</span>
        </button>
      </div>

      {/* Filter and Search */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {[
            { label: 'All Invoices', val: '' },
            { label: 'Issued (Unpaid)', val: 'issued' },
            { label: 'Paid', val: 'paid' }
          ].map((tab) => (
            <button
              key={tab.val}
              onClick={() => setStatusFilter(tab.val)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                statusFilter === tab.val
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search invoice no (INV-), guest..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadInvoices()}
            className="w-full bg-slate-800/80 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition"
          />
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-4">Invoice No</th>
                <th className="py-3.5 px-4">Reservation</th>
                <th className="py-3.5 px-4">Guest</th>
                <th className="py-3.5 px-4">Issue Date</th>
                <th className="py-3.5 px-4 text-right">Subtotal</th>
                <th className="py-3.5 px-4 text-right">Tax (10%)</th>
                <th className="py-3.5 px-4 text-right">Total Amount</th>
                <th className="py-3.5 px-4 text-right">Balance Due</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-slate-500">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-slate-500">
                    No invoices found.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.invoice_id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-blue-400">
                      {inv.invoice_no}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-400">
                      {inv.reservation_no}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white">{inv.guest_name}</div>
                      <div className="text-[11px] text-slate-400">{inv.guest_phone}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-400 text-[11px]">
                      {inv.issue_date}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono">
                      PKR {Number(inv.subtotal).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-400">
                      PKR {Number(inv.tax_amount).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-white">
                      PKR {Number(inv.total_amount).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-rose-400">
                      PKR {Number(inv.balance_due || 0).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => openInvoice(inv.invoice_id)}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs px-3 py-1.5 rounded-lg transition"
                      >
                        View &amp; Settle
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* FULL INVOICE VIEW & PAYMENT MODAL */}
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title={selectedInvoice ? `Tax Invoice ${selectedInvoice.invoice_no}` : 'Invoice'}
        maxWidth="max-w-3xl"
      >
        {selectedInvoice && (
          <div className="space-y-6 text-xs" id="printable-invoice">
            {/* Header info banner */}
            <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 flex flex-col sm:flex-row justify-between gap-4">
              <div>
                <span className="text-base font-bold text-white block">Grand Horizon Hotel</span>
                <span className="text-slate-400 text-[11px] block">Club Road, Lahore, Pakistan</span>
                <span className="text-slate-500 text-[10px] block">NTN / Tax Reg: 8920192-3</span>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-lg font-mono font-bold text-blue-400 block">{selectedInvoice.invoice_no}</span>
                <span className="text-slate-400 block mt-0.5">Reservation: {selectedInvoice.reservation_no}</span>
                <span className="text-slate-500 text-[10px] block">Issued: {selectedInvoice.issue_date}</span>
              </div>
            </div>

            {/* Guest & Stay information */}
            <div className="grid grid-cols-2 gap-4 bg-slate-800/40 p-3.5 rounded-xl border border-slate-700/60">
              <div>
                <span className="text-slate-500 block">Billed To (Guest):</span>
                <span className="font-bold text-white text-sm block mt-0.5">{selectedInvoice.guest_name}</span>
                <span className="text-slate-400 block">{selectedInvoice.guest_phone} &bull; {selectedInvoice.guest_email || 'No email'}</span>
                <span className="text-slate-500 text-[11px] block">{selectedInvoice.id_type}: {selectedInvoice.id_number}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-500 block">Stay Duration:</span>
                <span className="font-semibold text-white block mt-0.5">{selectedInvoice.nights} Nights</span>
                <span className="text-slate-400 text-[11px] block">{selectedInvoice.check_in_date} to {selectedInvoice.check_out_date}</span>
                <span className="text-slate-500 text-[10px] block">Staff: {selectedInvoice.generated_by_name}</span>
              </div>
            </div>

            {/* Itemized Line Items */}
            <div className="border border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 font-semibold text-[10px] uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Item Description</th>
                    <th className="py-2.5 px-3 text-center">Type</th>
                    <th className="py-2.5 px-3 text-center">Qty / Nights</th>
                    <th className="py-2.5 px-3 text-right">Unit Rate</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {selectedInvoice.items?.map((item) => (
                    <tr key={item.item_id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 px-3 font-medium text-white">{item.description}</td>
                      <td className="py-2.5 px-3 text-center capitalize">
                        <span className="text-[10px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-300">
                          {item.item_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-300">{item.quantity}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-400">
                        PKR {Number(item.unit_price).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-white">
                        PKR {Number(item.line_total).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Breakdown */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2 max-w-sm ml-auto">
              <div className="flex justify-between text-slate-400">
                <span>Subtotal:</span>
                <span className="font-mono text-white">PKR {Number(selectedInvoice.subtotal).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Tax (10% GST):</span>
                <span className="font-mono text-white">PKR {Number(selectedInvoice.tax_amount).toLocaleString()}</span>
              </div>
              {Number(selectedInvoice.discount_amount) > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Manager Discount:</span>
                  <span className="font-mono">- PKR {Number(selectedInvoice.discount_amount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-white font-bold text-sm border-t border-slate-800 pt-2">
                <span>Total Amount:</span>
                <span className="font-mono text-blue-400">PKR {Number(selectedInvoice.total_amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-400 border-t border-slate-800 pt-2">
                <span>Net Payments Made:</span>
                <span className="font-mono text-emerald-400">PKR {Number(selectedInvoice.net_paid || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-rose-400 font-bold text-sm border-t border-slate-800 pt-2">
                <span>Balance Due:</span>
                <span className="font-mono">PKR {Number(selectedInvoice.balance_due || 0).toLocaleString()}</span>
              </div>
            </div>

            {/* Action Bar (Print, Discount, Pay, Refund) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800 no-print">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 px-3.5 py-2 rounded-xl text-xs font-medium transition"
              >
                <Printer className="w-4 h-4" />
                <span>Print Invoice</span>
              </button>

              <div className="flex items-center gap-2">
                {selectedInvoice.status !== 'paid' && (
                  <button
                    onClick={() => {
                      setDiscountAmount(selectedInvoice.discount_amount || '0');
                      setShowDiscountModal(true);
                    }}
                    className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 px-3 py-2 rounded-xl text-xs font-medium transition"
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span>Apply Discount</span>
                  </button>
                )}

                {selectedInvoice.balance_due > 0 && (
                  <button
                    onClick={() => {
                      setPayAmount(String(selectedInvoice.balance_due));
                      setShowPayModal(true);
                    }}
                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/20 transition"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Take Payment (PKR {Number(selectedInvoice.balance_due).toLocaleString()})</span>
                  </button>
                )}

                {selectedInvoice.net_paid > 0 && (
                  <button
                    onClick={() => {
                      setRefundAmount('');
                      setShowRefundModal(true);
                    }}
                    className="flex items-center gap-1.5 bg-rose-600/20 hover:bg-rose-600/30 text-rose-400 border border-rose-500/30 px-3 py-2 rounded-xl text-xs font-medium transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Process Refund</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* GENERATE INVOICE MODAL */}
      <Modal
        isOpen={showGenModal}
        onClose={() => setShowGenModal(false)}
        title="Generate Tax Invoice"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleGenerateInvoice} className="space-y-4 text-xs">
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Select Completed Reservation *</label>
            <select
              required
              value={genResId}
              onChange={(e) => setGenResId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              <option value="">-- Choose Checked-Out Booking --</option>
              {checkedOutReservations.map((r) => (
                <option key={r.reservation_id} value={r.reservation_id}>
                  {r.code} - {r.guest_name} ({r.check_in_date} to {r.check_out_date})
                </option>
              ))}
            </select>
            {checkedOutReservations.length === 0 && (
              <p className="text-[11px] text-amber-400 mt-1">
                Notice: All existing checked-out bookings already have invoices generated. Check out another room to generate an invoice.
              </p>
            )}
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">Discount Amount (PKR, Optional)</label>
            <input
              type="number"
              min="0"
              value={genDiscount}
              onChange={(e) => setGenDiscount(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setShowGenModal(false)}
              className="px-4 py-2 text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!genResId}
              className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white px-4 py-2 rounded-xl font-semibold transition"
            >
              Generate Invoice Lines
            </button>
          </div>
        </form>
      </Modal>

      {/* TAKE PAYMENT MODAL */}
      <Modal
        isOpen={showPayModal}
        onClose={() => setShowPayModal(false)}
        title="Payment Terminal"
        maxWidth="max-w-md"
      >
        {selectedInvoice && (
          <form onSubmit={handleProcessPayment} className="space-y-4 text-xs">
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 flex justify-between items-center">
              <span className="text-slate-400">Remaining Balance Due:</span>
              <span className="text-base font-bold text-rose-400 font-mono">
                PKR {Number(selectedInvoice.balance_due).toLocaleString()}
              </span>
            </div>

            <div>
              <label className="text-slate-400 block mb-1 font-medium">Amount to Pay (PKR) *</label>
              <input
                type="number"
                min="1"
                max={selectedInvoice.balance_due}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1 font-medium">Payment Method *</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                <option value="card">Credit / Debit Card</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="online">Online Payment</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>

            {['card', 'bank_transfer', 'online'].includes(payMethod) && (
              <div>
                <label className="text-slate-400 block mb-1 font-medium">Transaction Reference *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. TXN-2026-9810 or Bank Auth Code"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                />
              </div>
            )}

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowPayModal(false)}
                className="px-4 py-2 text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-4 py-2 rounded-xl transition"
              >
                Confirm Payment
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* APPLY DISCOUNT MODAL */}
      <Modal
        isOpen={showDiscountModal}
        onClose={() => setShowDiscountModal(false)}
        title="Manager Discount Approval"
        maxWidth="max-w-md"
      >
        {selectedInvoice && (
          <form onSubmit={handleApplyDiscount} className="space-y-4 text-xs">
            <p className="text-slate-400">
              Approved by Manager / Admin. Discount cannot exceed subtotal + tax (PKR {(Number(selectedInvoice.subtotal) + Number(selectedInvoice.tax_amount)).toLocaleString()}).
            </p>

            <div>
              <label className="text-slate-400 block mb-1 font-medium">Discount Amount (PKR) *</label>
              <input
                type="number"
                min="0"
                max={Number(selectedInvoice.subtotal) + Number(selectedInvoice.tax_amount)}
                required
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowDiscountModal(false)}
                className="px-4 py-2 text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-4 py-2 rounded-xl transition"
              >
                Update Invoice
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* PROCESS REFUND MODAL */}
      <Modal
        isOpen={showRefundModal}
        onClose={() => setShowRefundModal(false)}
        title="Process Guest Refund"
        maxWidth="max-w-md"
      >
        {selectedInvoice && (
          <form onSubmit={handleProcessRefund} className="space-y-4 text-xs">
            <div className="bg-rose-500/10 border border-rose-500/30 p-3 rounded-xl text-rose-300">
              Maximum refundable amount: <strong>PKR {Number(selectedInvoice.net_paid).toLocaleString()}</strong>
              (Net payments cannot drop below zero).
            </div>

            <div>
              <label className="text-slate-400 block mb-1 font-medium">Refund Amount (PKR) *</label>
              <input
                type="number"
                min="1"
                max={selectedInvoice.net_paid}
                required
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1 font-medium">Reason for Refund *</label>
              <input
                type="text"
                required
                placeholder="e.g. Unused amenity, service complaint adjustment"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowRefundModal(false)}
                className="px-4 py-2 text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-rose-600 hover:bg-rose-500 text-white font-semibold px-4 py-2 rounded-xl transition"
              >
                Execute Refund
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-slate-500">Loading billing folio...</div>}>
      <BillingContent />
    </Suspense>
  );
}
