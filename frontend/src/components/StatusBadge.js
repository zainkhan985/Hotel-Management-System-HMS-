import React from 'react';

export default function StatusBadge({ status, type = 'room' }) {
  const s = String(status || '').toLowerCase();

  // Color mappings
  const map = {
    // Rooms
    available: { bg: 'bg-emerald-500/15', text: 'text-emerald-400', border: 'border-emerald-500/30', label: 'Available' },
    occupied: { bg: 'bg-rose-500/15', text: 'text-rose-400', border: 'border-rose-500/30', label: 'Occupied' },
    cleaning: { bg: 'bg-amber-500/15', text: 'text-amber-400', border: 'border-amber-500/30', label: 'Cleaning' },
    maintenance: { bg: 'bg-slate-500/20', text: 'text-slate-400', border: 'border-slate-500/30', label: 'Maintenance' },

    // Reservations
    pending: { bg: 'bg-amber-500/15', text: 'text-amber-400', border: 'border-amber-500/30', label: 'Pending' },
    confirmed: { bg: 'bg-blue-500/15', text: 'text-blue-400', border: 'border-blue-500/30', label: 'Confirmed' },
    checked_in: { bg: 'bg-emerald-500/15', text: 'text-emerald-400', border: 'border-emerald-500/30', label: 'Checked In' },
    checked_out: { bg: 'bg-slate-500/20', text: 'text-slate-300', border: 'border-slate-500/30', label: 'Checked Out' },
    cancelled: { bg: 'bg-rose-500/15', text: 'text-rose-400', border: 'border-rose-500/30', label: 'Cancelled' },
    no_show: { bg: 'bg-purple-500/15', text: 'text-purple-400', border: 'border-purple-500/30', label: 'No Show' },

    // Invoices / Orders / Tasks
    paid: { bg: 'bg-emerald-500/15', text: 'text-emerald-400', border: 'border-emerald-500/30', label: 'Paid' },
    issued: { bg: 'bg-amber-500/15', text: 'text-amber-400', border: 'border-amber-500/30', label: 'Issued (Unpaid)' },
    ordered: { bg: 'bg-blue-500/15', text: 'text-blue-400', border: 'border-blue-500/30', label: 'Ordered' },
    delivered: { bg: 'bg-emerald-500/15', text: 'text-emerald-400', border: 'border-emerald-500/30', label: 'Delivered' },
    in_progress: { bg: 'bg-blue-500/15', text: 'text-blue-400', border: 'border-blue-500/30', label: 'In Progress' },
    done: { bg: 'bg-emerald-500/15', text: 'text-emerald-400', border: 'border-emerald-500/30', label: 'Completed' }
  };

  const current = map[s] || { bg: 'bg-slate-700/30', text: 'text-slate-300', border: 'border-slate-600', label: status || 'Unknown' };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${current.bg} ${current.text} ${current.border}`}>
      <span className={`w-1.5 h-1.5 mr-1.5 rounded-full ${current.text.replace('text-', 'bg-')}`}></span>
      {current.label}
    </span>
  );
}
