'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/authContext';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { useDialog } from '../../components/DialogProvider';
import {
  CreditCard,
  Printer,
  Search,
  PlusCircle,
  Tag,
  RotateCcw
} from 'lucide-react';

function BillingContent() {
  const { showToast, showPrompt } = useDialog();
  const { user } = useAuth();
  const userRole = String(user?.role_name || user?.role || '').trim().toLowerCase();
  const canApproveDiscount = userRole === 'admin' || userRole === 'manager';

  const searchParams = useSearchParams();
  const urlResId = searchParams.get('resId');
  const urlInvoiceId = searchParams.get('invoiceId');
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

  const [showPenaltyModal, setShowPenaltyModal] = useState(false);
  const [penaltyType, setPenaltyType] = useState('damage');
  const [penaltyAmount, setPenaltyAmount] = useState('');
  const [penaltyReason, setPenaltyReason] = useState('');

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

  useEffect(() => {
    if (urlInvoiceId) {
      openInvoice(urlInvoiceId);
    }
  }, [urlInvoiceId]);

  async function openInvoice(id) {
    try {
      const res = await api.getInvoice(id);
      if (res.success) {
        setSelectedInvoice(res.data);
        setShowDetailModal(true);
      }
    } catch (err) {
      showToast({ message: err.message || 'Failed to fetch invoice', tone: 'error' });
    }
  }

  async function handleGenerateInvoice(e) {
    e.preventDefault();
    if (!genResId) return;

    try {
      const res = await api.generateInvoice({
        reservation_id: Number(genResId),
        discount: canApproveDiscount ? Number(genDiscount || 0) : 0,
        waive_late_fee: Boolean(genWaiveLateFee)
      });
      if (res.success) {
        showToast({ message: `Invoice generated successfully! Code: ${res.data.invoice_no}`, tone: 'success' });
        setShowGenModal(false);
        setGenWaiveLateFee(false);
        loadInvoices();
        loadReservationsForInvoice();
        openInvoice(res.data.invoice_id);
      }
    } catch (err) {
      showToast({ message: err.message || 'Invoice generation failed', tone: 'error' });
    }
  }

  async function handleApplyDiscount(e) {
    e.preventDefault();
    if (!selectedInvoice) return;
    try {
      await api.applyDiscount(selectedInvoice.invoice_id, Number(discountAmount));
      showToast({ message: 'Discount applied and invoice totals recalculated!', tone: 'success' });
      setShowDiscountModal(false);
      openInvoice(selectedInvoice.invoice_id);
      loadInvoices();
    } catch (err) {
      showToast({ message: err.message || 'Failed to apply discount', tone: 'error' });
    }
  }

  async function handleCreatePenalty(e) {
    e.preventDefault();
    if (!selectedInvoice) return;
    try {
      await api.createPenalty({
        reservation_id: selectedInvoice.reservation_id,
        penalty_type: penaltyType,
        amount: Number(penaltyAmount),
        reason: penaltyReason
      });
      showToast({ message: 'Penalty recorded and invoice recalculated!', tone: 'success' });
      setShowPenaltyModal(false);
      setPenaltyAmount('');
      setPenaltyReason('');
      openInvoice(selectedInvoice.invoice_id);
      loadInvoices();
    } catch (err) {
      showToast({ message: err.message || 'Failed to record penalty', tone: 'error' });
    }
  }

  async function handleWaivePenalty(penaltyId) {
    const reason = await showPrompt({
      title: 'Waive Penalty',
      message: 'Reason for waiving this penalty:',
      defaultValue: 'Approved by manager',
      confirmLabel: 'Waive Penalty',
    });
    if (reason === null) return;
    try {
      await api.waivePenalty(penaltyId, reason);
      showToast({ message: 'Penalty waived and invoice updated!', tone: 'success' });
      openInvoice(selectedInvoice.invoice_id);
      loadInvoices();
    } catch (err) {
      showToast({ message: err.message || 'Failed to waive penalty', tone: 'error' });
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
      showToast({ message: 'Payment processed successfully!', tone: 'success' });
      setShowPayModal(false);
      setPayAmount('');
      setPayRef('');
      openInvoice(selectedInvoice.invoice_id);
      loadInvoices();
    } catch (err) {
      showToast({ message: err.message || 'Payment processing failed', tone: 'error' });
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
      showToast({ message: 'Refund processed successfully!', tone: 'success' });
      setShowRefundModal(false);
      setRefundAmount('');
      setRefundReason('');
      openInvoice(selectedInvoice.invoice_id);
      loadInvoices();
    } catch (err) {
      showToast({ message: err.message || 'Refund processing failed', tone: 'error' });
    }
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#14213D]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#14213D] font-semibold block mb-1">
            Accounts &amp; Folios
          </span>
          <h1 className="text-3xl text-[#14213D]">Billing &amp; Invoices</h1>
          <p className="text-sm text-[#5C574F] mt-1">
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
                  ? 'bg-[#14213D] text-white font-semibold'
                  : 'bg-[#EEECE6] text-[#5C574F] hover:text-[#202322]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#5C574F] absolute left-3.5 top-2.5" />
          <input
            type="text"
            placeholder="Search invoice no (INV-), guest..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadInvoices()}
            className="w-full input-coastal pl-9 pr-4 py-2 text-xs placeholder-[#5C574F]/70"
          />
        </div>
      </div>

      {/* Invoices Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#202322]">
            <thead className="bg-[#EFEAE0] text-[#5C574F] font-semibold uppercase tracking-wider text-[11px]">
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
            <tbody className="divide-y divide-[#14213D]/10">
              {loading ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-[#5C574F]">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-[#5C574F]">
                    No invoices found matching filters.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.invoice_id} className="hover:bg-[#EEECE6]/60 transition-colors">
                    <td className="py-3.5 px-5 font-mono font-bold text-[#14213D]">
                      {inv.invoice_no}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#5C574F]">
                      {inv.reservation_no}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#202322]">{inv.guest_name}</div>
                      <div className="text-[11px] text-[#5C574F]">{inv.guest_phone}</div>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#5C574F] text-[11px]">
                      {inv.issue_date}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono">
                      PKR {Number(inv.subtotal).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-[#5C574F]">
                      PKR {Number(inv.tax_amount).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-bold text-[#14213D]">
                      PKR {Number(inv.total_amount).toLocaleString()}
                    </td>
                    <td className={`py-3.5 px-5 text-right font-mono font-bold ${Number(inv.balance_due || 0) > 0 ? 'text-[#8C3B2B]' : 'text-[#3F5E4D]'}`}>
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
            <div className="p-5 bg-[#14213D] text-[#EEECE6] rounded-[12px] flex flex-col sm:flex-row justify-between gap-4">
              <div>
                <span className="font-editorial text-xl text-white block">AURELMONT HOUSE</span>
                <span className="text-[#EEECE6]/80 text-[11px] block">Club Road, Lahore, Pakistan</span>
                <span className="text-[#C9C5BC] text-[10px] font-mono block">NTN / Tax Reg: 8920192-3</span>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-lg font-mono font-bold text-[#9A6B2F] block">{selectedInvoice.invoice_no}</span>
                <span className="text-[#EEECE6]/85 block mt-0.5">Reservation: {selectedInvoice.reservation_no}</span>
                <span className="text-[#EEECE6]/65 text-[10px] block">Issued: {selectedInvoice.issue_date}</span>
              </div>
            </div>

            {/* Guest & Stay information */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 surface-subtle p-4">
              <div>
                <span className="text-[#5C574F] block">Billed To (Guest):</span>
                <span className="font-bold text-[#14213D] text-sm block mt-0.5">{selectedInvoice.guest_name}</span>
                <span className="text-[#5C574F] block break-words">{selectedInvoice.guest_phone} &bull; {selectedInvoice.guest_email || 'No email'}</span>
                <span className="text-[#5C574F] text-[11px] block">{selectedInvoice.id_type}: {selectedInvoice.id_number}</span>
              </div>
              <div className="sm:text-right">
                <span className="text-[#5C574F] block">Stay Duration:</span>
                <span className="font-semibold text-[#14213D] block mt-0.5">{selectedInvoice.nights} Nights</span>
                <span className="text-[#5C574F] text-[11px] block">{selectedInvoice.check_in_date} to {selectedInvoice.check_out_date}</span>
                <span className="text-[#5C574F] text-[10px] block">Staff: {selectedInvoice.generated_by_name}</span>
              </div>
            </div>

            {/* Itemized Line Items */}
            <div className="surface-subtle overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#EFEAE0] text-[#5C574F] font-semibold text-[10px] uppercase">
                  <tr>
                    <th className="py-2.5 px-4">Item Description</th>
                    <th className="py-2.5 px-4 text-center">Type</th>
                    <th className="py-2.5 px-4 text-center">Qty / Nights</th>
                    <th className="py-2.5 px-4 text-right">Unit Rate</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#14213D]/10 bg-[#F7F4EE]">
                  {selectedInvoice.items?.map((item) => (
                    <tr key={item.item_id} className="hover:bg-[#EEECE6]/60">
                      <td className="py-2.5 px-4 font-medium text-[#14213D]">{item.description}</td>
                      <td className="py-2.5 px-4 text-center capitalize">
                        <span className="text-[10px] bg-[#EFEAE0] px-2 py-0.5 rounded-full text-[#5C574F]">
                          {item.item_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-center font-bold text-[#202322]">{item.quantity}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#5C574F]">
                        PKR {Number(item.unit_price).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-[#14213D]">
                        PKR {Number(item.line_total).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Breakdown */}
            <div className="surface-subtle p-4 space-y-2 max-w-sm ml-auto">
              <div className="flex justify-between text-[#5C574F]">
                <span>Subtotal:</span>
                <span className="font-mono text-[#14213D]">PKR {Number(selectedInvoice.subtotal).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#5C574F]">
                <span>Tax (10% GST):</span>
                <span className="font-mono text-[#14213D]">PKR {Number(selectedInvoice.tax_amount).toLocaleString()}</span>
              </div>
              {Number(selectedInvoice.discount_amount) > 0 && (
                <div className="flex justify-between text-[#3F5E4D]">
                  <span>Manager Discount:</span>
                  <span className="font-mono">- PKR {Number(selectedInvoice.discount_amount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-[#14213D] font-bold text-sm border-t border-[#14213D]/10 pt-2">
                <span>Total Amount:</span>
                <span className="font-mono">PKR {Number(selectedInvoice.total_amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#5C574F] border-t border-[#14213D]/10 pt-2">
                <span>Net Payments Made:</span>
                <span className="font-mono text-[#3F5E4D] font-semibold">PKR {Number(selectedInvoice.net_paid || 0).toLocaleString()}</span>
              </div>
              <div className={`flex justify-between font-bold text-sm border-t border-[#14213D]/10 pt-2 ${Number(selectedInvoice.balance_due || 0) > 0 ? 'text-[#8C3B2B]' : 'text-[#3F5E4D]'}`}>
                <span>Balance Due:</span>
                <span className="font-mono">PKR {Number(selectedInvoice.balance_due || 0).toLocaleString()}</span>
              </div>
            </div>

            {/* Penalties Audit Log */}
            {Array.isArray(selectedInvoice.penalties) && selectedInvoice.penalties.length > 0 && (
              <div className="surface-subtle p-4 space-y-2">
                <h4 className="text-xs font-semibold text-[#14213D] uppercase tracking-wider">
                  Penalties &amp; Fines Audit Log
                </h4>
                <div className="divide-y divide-[#14213D]/10 text-xs">
                  {selectedInvoice.penalties.map((pen) => (
                    <div key={pen.penalty_id} className="py-2 flex items-center justify-between gap-3">
                      <div>
                        <span className="font-semibold text-[#202322]">{pen.reason}</span>
                        <span className="ml-2 text-[10px] uppercase font-mono text-[#5C574F]">
                          ({pen.penalty_type})
                        </span>
                        {pen.is_waived ? (
                          <div className="text-[11px] text-[#3F5E4D]">
                            Waived{pen.waived_by_name ? ` by ${pen.waived_by_name}` : ''}
                            {pen.waive_reason ? ` — ${pen.waive_reason}` : ''}
                          </div>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`font-mono font-bold ${pen.is_waived ? 'line-through text-[#5C574F]' : 'text-[#8C3B2B]'}`}>
                          PKR {Number(pen.amount).toLocaleString()}
                        </span>
                        {!pen.is_waived && selectedInvoice.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => handleWaivePenalty(pen.penalty_id)}
                            className="text-[11px] bg-[#9A6B2F]/25 hover:bg-[#9A6B2F]/35 text-[#9A6B2F] px-2.5 py-0.5 rounded-full font-semibold"
                          >
                            Waive
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#14213D]/10 no-print">
              <button
                onClick={() => window.print()}
                className="btn-secondary flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
              >
                <Printer className="w-4 h-4" />
                <span>Print Invoice</span>
              </button>

              <div className="flex items-center gap-2.5 flex-wrap">
                {selectedInvoice.status !== 'paid' && (
                  <button
                    onClick={() => {
                      setPenaltyType('damage');
                      setPenaltyAmount('');
                      setPenaltyReason('');
                      setShowPenaltyModal(true);
                    }}
                    className="flex items-center gap-1.5 bg-[#8C3B2B]/20 hover:bg-[#8C3B2B]/30 text-[#8C3B2B] px-3.5 py-2 rounded-full text-xs font-semibold transition"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Add Fine / Penalty</span>
                  </button>
                )}

                {selectedInvoice.status !== 'paid' && canApproveDiscount && (
                  <button
                    onClick={() => {
                      setDiscountAmount(selectedInvoice.discount_amount || '0');
                      setShowDiscountModal(true);
                    }}
                    className="flex items-center gap-1.5 bg-[#9A6B2F]/25 hover:bg-[#9A6B2F]/35 text-[#9A6B2F] px-3.5 py-2 rounded-full text-xs font-semibold transition"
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
                    className="flex items-center gap-1.5 bg-[#3F5E4D] hover:bg-[#2F493B] text-white px-4 py-2 rounded-full text-xs font-semibold transition"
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
                    className="flex items-center gap-1.5 bg-[#8C3B2B]/20 hover:bg-[#8C3B2B]/30 text-[#8C3B2B] px-3.5 py-2 rounded-full text-xs font-semibold transition"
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

      {/* ADD PENALTY / FINE MODAL */}
      <Modal
        isOpen={showPenaltyModal}
        onClose={() => setShowPenaltyModal(false)}
        title="Add Fine / Penalty"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreatePenalty} className="space-y-4 text-xs">
          <div>
            <label className="text-[#5C574F] block mb-1 font-medium">Penalty Type *</label>
            <select
              value={penaltyType}
              onChange={(e) => setPenaltyType(e.target.value)}
              className="w-full input-coastal px-3 py-2"
            >
              <option value="late_checkout">Late Check-Out</option>
              <option value="damage">Room / Property Damage</option>
              <option value="smoking">Smoking Violation</option>
              <option value="lost_key">Lost Key / Card</option>
              <option value="other">Other Fine</option>
            </select>
          </div>
          <div>
            <label className="text-[#5C574F] block mb-1 font-medium">Fine Amount (PKR) *</label>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={penaltyAmount}
              onChange={(e) => setPenaltyAmount(e.target.value)}
              placeholder="e.g. 2500"
              className="w-full input-coastal px-3 py-2"
            />
          </div>
          <div>
            <label className="text-[#5C574F] block mb-1 font-medium">Reason / Audit Description *</label>
            <input
              type="text"
              required
              value={penaltyReason}
              onChange={(e) => setPenaltyReason(e.target.value)}
              placeholder="e.g. Late check-out past 12:00 PM / Broken lamp"
              className="w-full input-coastal px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowPenaltyModal(false)}
              className="btn-secondary px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary px-5 py-2 text-xs font-semibold">
              Record Penalty
            </button>
          </div>
        </form>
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
            <label className="text-[#5C574F] block mb-1 font-medium">Select Completed Reservation *</label>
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
              <p className="text-[11px] text-[#9A6B2F] mt-1">
                Notice: All existing checked-out bookings already have invoices generated.
              </p>
            )}
          </div>

          <div>
            <label className="text-[#5C574F] block mb-1 font-medium">
              Discount Amount (PKR, Optional — Admin/Manager Only)
            </label>
            {canApproveDiscount ? (
              <input
                type="number"
                min="0"
                value={genDiscount}
                onChange={(e) => setGenDiscount(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            ) : (
              <p className="text-[11px] text-[#9A6B2F] bg-[#9A6B2F]/15 px-3 py-2 rounded-[8px]">
                Discount requires Manager or Admin approval. Generate the invoice first, then have a Manager apply a discount.
              </p>
            )}
          </div>

          <label className="flex items-center gap-2 text-[#202322] font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={genWaiveLateFee}
              onChange={(e) => setGenWaiveLateFee(e.target.checked)}
              className="rounded border-[#14213D]/30"
            />
            <span>Waive automatic late check-out penalty (if stay checked out late)</span>
          </label>

          <div className="flex justify-end gap-3 pt-3 border-t border-[#14213D]/10">
            <button
              type="button"
              onClick={() => setShowGenModal(false)}
              className="px-4 py-2 text-[#5C574F] hover:text-[#202322]"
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
              <span className="text-[#5C574F]">Remaining Balance Due:</span>
              <span className="text-base font-bold text-[#8C3B2B] font-mono">
                PKR {Number(selectedInvoice.balance_due).toLocaleString()}
              </span>
            </div>

            <div>
              <label className="text-[#5C574F] block mb-1 font-medium">Amount to Pay (PKR) *</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                max={selectedInvoice.balance_due}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full input-coastal px-3 py-2 font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-[#5C574F] block mb-1 font-medium">Payment Method *</label>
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
                <label className="text-[#5C574F] block mb-1 font-medium">Transaction Reference *</label>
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

            <div className="flex justify-end gap-3 pt-3 border-t border-[#14213D]/10">
              <button
                type="button"
                onClick={() => setShowPayModal(false)}
                className="px-4 py-2 text-[#5C574F] hover:text-[#202322]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-[#3F5E4D] hover:bg-[#2F493B] text-white font-semibold px-5 py-2 rounded-full transition"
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
            <p className="text-[#5C574F]">
              Approved by Manager / Admin. Discount cannot exceed subtotal + tax (PKR {(Number(selectedInvoice.subtotal) + Number(selectedInvoice.tax_amount)).toLocaleString()}).
            </p>

            <div>
              <label className="text-[#5C574F] block mb-1 font-medium">Discount Amount (PKR) *</label>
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

            <div className="flex justify-end gap-3 pt-3 border-t border-[#14213D]/10">
              <button
                type="button"
                onClick={() => setShowDiscountModal(false)}
                className="px-4 py-2 text-[#5C574F] hover:text-[#202322]"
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
            <div className="bg-[#8C3B2B]/15 p-3.5 rounded-[10px] text-[#8C3B2B]">
              Maximum refundable amount: <strong>PKR {Number(selectedInvoice.net_paid).toLocaleString()}</strong> (Net payments cannot drop below zero).
            </div>

            <div>
              <label className="text-[#5C574F] block mb-1 font-medium">Refund Amount (PKR) *</label>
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
              <label className="text-[#5C574F] block mb-1 font-medium">Reason for Refund *</label>
              <input
                type="text"
                required
                placeholder="e.g. Unused amenity, service complaint adjustment"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#14213D]/10">
              <button
                type="button"
                onClick={() => setShowRefundModal(false)}
                className="px-4 py-2 text-[#5C574F] hover:text-[#202322]"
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
    <Suspense fallback={<div className="py-20 text-center text-[#5C574F]">Loading billing folio...</div>}>
      <BillingContent />
    </Suspense>
  );
}