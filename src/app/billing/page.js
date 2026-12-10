'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import {
  CreditCard,
  Printer,
  Search,
  PlusCircle,
  Tag,
  RotateCcw
} from 'lucide-react';

function BillingContent() {
  const searchParams = useSearchParams();
  const urlResId = searchParams.get('resId');
  const urlWaiveLateFee = searchParams.get('waiveLateFee') === '1';

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [discountAmount, setDiscountAmount] = useState('');

  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('card');
  const [payRef, setPayRef] = useState('');

  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const [showGenModal, setShowGenModal] = useState(false);
  const [checkedOutReservations, setCheckedOutReservations] = useState([]);
  const [genResId, setGenResId] = useState('');
  const [genDiscount, setGenDiscount] = useState('0');
  const [genWaiveLateFee, setGenWaiveLateFee] = useState(false);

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
        setCheckedOutReservations(res.data.filter((r) => !r.invoice_id));
        if (urlResId) {
          setGenResId(urlResId);
          setGenWaiveLateFee(urlWaiveLateFee);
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
        discount: Number(genDiscount || 0),
        waive_late_fee: Boolean(genWaiveLateFee)
      });
      if (res.success) {
        alert(`Invoice generated successfully! Code: ${res.data.invoice_no}`);
        setShowGenModal(false);
        setGenWaiveLateFee(false);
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
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#1F4E5F]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#1F4E5F] font-semibold block mb-1">
            Accounts &amp; Folios
          </span>
          <h1 className="text-3xl text-[#1F4E5F]">Billing &amp; Invoices</h1>
          <p className="text-sm text-[#6F7C82] mt-1">
            Generate itemized guest folios, apply manager discounts, process payments, and track balances.
          </p>
        </div>
        <button
          onClick={() => {
            setGenWaiveLateFee(false);
            setShowGenModal(true);
          }}
          className="btn-primary flex items-center gap-2 font-semibold text-xs px-5 py-2.5"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Generate New Invoice</span>
        </button>
      </div>

      {/* Filter and Search */}
      <div className="card p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {[
            { label: 'All Invoices', val: '' },
            { label: 'Issued (Unpaid)', val: 'issued' },
            { label: 'Paid', val: 'paid' }
          ].map((tab) => (
            <button
              key={tab.val}
              onClick={() => setStatusFilter(tab.val)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                statusFilter === tab.val
                  ? 'bg-[#1F4E5F] text-white font-semibold'
                  : 'bg-[#F4EFE6] text-[#6F7C82] hover:text-[#22313A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#6F7C82] absolute left-3.5 top-2.5" />
          <input
            type="text"
            placeholder="Search invoice no (INV-), guest..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadInvoices()}
            className="w-full input-coastal pl-9 pr-4 py-2 text-xs placeholder-[#6F7C82]/70"
          />
        </div>
      </div>

      {/* Invoices Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#22313A]">
            <thead className="bg-[#EFE9DE] text-[#6F7C82] font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-5">Invoice No</th>
                <th className="py-3.5 px-5">Reservation</th>
                <th className="py-3.5 px-5">Guest</th>
                <th className="py-3.5 px-5">Issue Date</th>
                <th className="py-3.5 px-5 text-right">Subtotal</th>
                <th className="py-3.5 px-5 text-right">Tax (10%)</th>
                <th className="py-3.5 px-5 text-right">Total Amount</th>
                <th className="py-3.5 px-5 text-right">Balance Due</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F4E5F]/10">
              {loading ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-[#6F7C82]">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-[#6F7C82]">
                    No invoices found matching filters.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.invoice_id} className="hover:bg-[#F4EFE6]/60 transition-colors">
                    <td className="py-3.5 px-5 font-mono font-bold text-[#1F4E5F]">
                      {inv.invoice_no}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#6F7C82]">
                      {inv.reservation_no}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#22313A]">{inv.guest_name}</div>
                      <div className="text-[11px] text-[#6F7C82]">{inv.guest_phone}</div>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#6F7C82] text-[11px]">
                      {inv.issue_date}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono">
                      PKR {Number(inv.subtotal).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-[#6F7C82]">
                      PKR {Number(inv.tax_amount).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-bold text-[#1F4E5F]">
                      PKR {Number(inv.total_amount).toLocaleString()}
                    </td>
                    <td className={`py-3.5 px-5 text-right font-mono font-bold ${Number(inv.balance_due || 0) > 0 ? 'text-[#8F3B26]' : 'text-[#1E4D42]'}`}>
                      PKR {Number(inv.balance_due || 0).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <button
                        onClick={() => openInvoice(inv.invoice_id)}
                        className="btn-primary font-semibold text-xs px-3.5 py-1.5"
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
          <div className="space-y-5 text-xs" id="printable-invoice">
            {/* Header info banner */}
            <div className="p-5 bg-[#1F4E5F] text-[#E8F1F0] rounded-[12px] flex flex-col sm:flex-row justify-between gap-4">
              <div>
                <span className="font-editorial text-xl text-white block">Grand Horizon Resort</span>
                <span className="text-[#E8F1F0]/80 text-[11px] block">Club Road, Lahore, Pakistan</span>
                <span className="text-[#8FBFB0] text-[10px] font-mono block">NTN / Tax Reg: 8920192-3</span>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-lg font-mono font-bold text-[#E9B949] block">{selectedInvoice.invoice_no}</span>
                <span className="text-[#E8F1F0]/85 block mt-0.5">Reservation: {selectedInvoice.reservation_no}</span>
                <span className="text-[#E8F1F0]/65 text-[10px] block">Issued: {selectedInvoice.issue_date}</span>
              </div>
            </div>

            {/* Guest & Stay information */}
            <div className="grid grid-cols-2 gap-4 surface-subtle p-4">
              <div>
                <span className="text-[#6F7C82] block">Billed To (Guest):</span>
                <span className="font-bold text-[#1F4E5F] text-sm block mt-0.5">{selectedInvoice.guest_name}</span>
                <span className="text-[#6F7C82] block">{selectedInvoice.guest_phone} &bull; {selectedInvoice.guest_email || 'No email'}</span>
                <span className="text-[#6F7C82] text-[11px] block">{selectedInvoice.id_type}: {selectedInvoice.id_number}</span>
              </div>
              <div className="text-right">
                <span className="text-[#6F7C82] block">Stay Duration:</span>
                <span className="font-semibold text-[#1F4E5F] block mt-0.5">{selectedInvoice.nights} Nights</span>
                <span className="text-[#6F7C82] text-[11px] block">{selectedInvoice.check_in_date} to {selectedInvoice.check_out_date}</span>
                <span className="text-[#6F7C82] text-[10px] block">Staff: {selectedInvoice.generated_by_name}</span>
              </div>
            </div>

            {/* Itemized Line Items */}
            <div className="surface-subtle overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#EFE9DE] text-[#6F7C82] font-semibold text-[10px] uppercase">
                  <tr>
                    <th className="py-2.5 px-4">Item Description</th>
                    <th className="py-2.5 px-4 text-center">Type</th>
                    <th className="py-2.5 px-4 text-center">Qty / Nights</th>
                    <th className="py-2.5 px-4 text-right">Unit Rate</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F4E5F]/10 bg-[#FBF8F3]">
                  {selectedInvoice.items?.map((item) => (
                    <tr key={item.item_id} className="hover:bg-[#F4EFE6]/60">
                      <td className="py-2.5 px-4 font-medium text-[#1F4E5F]">{item.description}</td>
                      <td className="py-2.5 px-4 text-center capitalize">
                        <span className="text-[10px] bg-[#EFE9DE] px-2 py-0.5 rounded-full text-[#6F7C82]">
                          {item.item_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-center font-bold text-[#22313A]">{item.quantity}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#6F7C82]">
                        PKR {Number(item.unit_price).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-[#1F4E5F]">
                        PKR {Number(item.line_total).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Breakdown */}
            <div className="surface-subtle p-4 space-y-2 max-w-sm ml-auto">
              <div className="flex justify-between text-[#6F7C82]">
                <span>Subtotal:</span>
                <span className="font-mono text-[#1F4E5F]">PKR {Number(selectedInvoice.subtotal).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#6F7C82]">
                <span>Tax (10% GST):</span>
                <span className="font-mono text-[#1F4E5F]">PKR {Number(selectedInvoice.tax_amount).toLocaleString()}</span>
              </div>
              {Number(selectedInvoice.discount_amount) > 0 && (
                <div className="flex justify-between text-[#1E4D42]">
                  <span>Manager Discount:</span>
                  <span className="font-mono">- PKR {Number(selectedInvoice.discount_amount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-[#1F4E5F] font-bold text-sm border-t border-[#1F4E5F]/10 pt-2">
                <span>Total Amount:</span>
                <span className="font-mono">PKR {Number(selectedInvoice.total_amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#6F7C82] border-t border-[#1F4E5F]/10 pt-2">
                <span>Net Payments Made:</span>
                <span className="font-mono text-[#1E4D42] font-semibold">PKR {Number(selectedInvoice.net_paid || 0).toLocaleString()}</span>
              </div>
              <div className={`flex justify-between font-bold text-sm border-t border-[#1F4E5F]/10 pt-2 ${Number(selectedInvoice.balance_due || 0) > 0 ? 'text-[#8F3B26]' : 'text-[#1E4D42]'}`}>
                <span>Balance Due:</span>
                <span className="font-mono">PKR {Number(selectedInvoice.balance_due || 0).toLocaleString()}</span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#1F4E5F]/10 no-print">
              <button
                onClick={() => window.print()}
                className="btn-secondary flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
              >
                <Printer className="w-4 h-4" />
                <span>Print Invoice</span>
              </button>

              <div className="flex items-center gap-2.5">
                {selectedInvoice.status !== 'paid' && (
                  <button
                    onClick={() => {
                      setDiscountAmount(selectedInvoice.discount_amount || '0');
                      setShowDiscountModal(true);
                    }}
                    className="flex items-center gap-1.5 bg-[#E9B949]/25 hover:bg-[#E9B949]/35 text-[#73530B] px-3.5 py-2 rounded-full text-xs font-semibold transition"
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
                    className="flex items-center gap-1.5 bg-[#5FA392] hover:bg-[#4E8D7D] text-white px-4 py-2 rounded-full text-xs font-semibold transition"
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
                    className="flex items-center gap-1.5 bg-[#E07A5F]/20 hover:bg-[#E07A5F]/30 text-[#8F3B26] px-3.5 py-2 rounded-full text-xs font-semibold transition"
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
            <label className="text-[#6F7C82] block mb-1 font-medium">Select Completed Reservation *</label>
            <select
              required
              value={genResId}
              onChange={(e) => setGenResId(e.target.value)}
              className="w-full input-coastal px-3 py-2"
            >
              <option value="">-- Choose Checked-Out Booking --</option>
              {checkedOutReservations.map((r) => (
                <option key={r.reservation_id} value={r.reservation_id}>
                  {r.code} - {r.guest_name} ({r.check_in_date} to {r.check_out_date})
                </option>
              ))}
            </select>
            {checkedOutReservations.length === 0 && (
              <p className="text-[11px] text-[#73530B] mt-1">
                Notice: All existing checked-out bookings already have invoices generated.
              </p>
            )}
          </div>

          <div>
            <label className="text-[#6F7C82] block mb-1 font-medium">Discount Amount (PKR, Optional)</label>
            <input
              type="number"
              min="0"
              value={genDiscount}
              onChange={(e) => setGenDiscount(e.target.value)}
              className="w-full input-coastal px-3 py-2"
            />
          </div>

          <label className="flex items-center gap-2 text-[#22313A] font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={genWaiveLateFee}
              onChange={(e) => setGenWaiveLateFee(e.target.checked)}
              className="rounded border-[#1F4E5F]/30"
            />
            <span>Waive automatic late check-out penalty (if stay checked out late)</span>
          </label>

          <div className="flex justify-end gap-3 pt-3 border-t border-[#1F4E5F]/10">
            <button
              type="button"
              onClick={() => setShowGenModal(false)}
              className="px-4 py-2 text-[#6F7C82] hover:text-[#22313A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!genResId}
              className="btn-primary disabled:opacity-50 px-5 py-2 font-semibold"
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
            <div className="surface-subtle p-3.5 flex justify-between items-center">
              <span className="text-[#6F7C82]">Remaining Balance Due:</span>
              <span className="text-base font-bold text-[#8F3B26] font-mono">
                PKR {Number(selectedInvoice.balance_due).toLocaleString()}
              </span>
            </div>

            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Amount to Pay (PKR) *</label>
              <input
                type="number"
                min="1"
                max={selectedInvoice.balance_due}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full input-coastal px-3 py-2 font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Payment Method *</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full input-coastal px-3 py-2"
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
                <label className="text-[#6F7C82] block mb-1 font-medium">Transaction Reference *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. TXN-2026-9810 or Bank Auth Code"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full input-coastal px-3 py-2 font-mono"
                />
              </div>
            )}

            <div className="flex justify-end gap-3 pt-3 border-t border-[#1F4E5F]/10">
              <button
                type="button"
                onClick={() => setShowPayModal(false)}
                className="px-4 py-2 text-[#6F7C82] hover:text-[#22313A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-[#5FA392] hover:bg-[#4E8D7D] text-white font-semibold px-5 py-2 rounded-full transition"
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
            <p className="text-[#6F7C82]">
              Approved by Manager / Admin. Discount cannot exceed subtotal + tax (PKR {(Number(selectedInvoice.subtotal) + Number(selectedInvoice.tax_amount)).toLocaleString()}).
            </p>

            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Discount Amount (PKR) *</label>
              <input
                type="number"
                min="0"
                max={Number(selectedInvoice.subtotal) + Number(selectedInvoice.tax_amount)}
                required
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                className="w-full input-coastal px-3 py-2 font-bold"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#1F4E5F]/10">
              <button
                type="button"
                onClick={() => setShowDiscountModal(false)}
                className="px-4 py-2 text-[#6F7C82] hover:text-[#22313A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary font-semibold px-5 py-2"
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
            <div className="bg-[#E07A5F]/15 p-3.5 rounded-[10px] text-[#8F3B26]">
              Maximum refundable amount: <strong>PKR {Number(selectedInvoice.net_paid).toLocaleString()}</strong> (Net payments cannot drop below zero).
            </div>

            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Refund Amount (PKR) *</label>
              <input
                type="number"
                min="1"
                max={selectedInvoice.net_paid}
                required
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full input-coastal px-3 py-2 font-bold"
              />
            </div>

            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Reason for Refund *</label>
              <input
                type="text"
                required
                placeholder="e.g. Unused amenity, service complaint adjustment"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#1F4E5F]/10">
              <button
                type="button"
                onClick={() => setShowRefundModal(false)}
                className="px-4 py-2 text-[#6F7C82] hover:text-[#22313A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary font-semibold px-5 py-2"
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
    <Suspense fallback={<div className="py-20 text-center text-[#6F7C82]">Loading billing folio...</div>}>
      <BillingContent />
    </Suspense>
  );
}