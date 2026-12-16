import React from 'react';

export default function StatusBadge({ status }) {
  const s = String(status || '').toLowerCase();

  // Aurelmont architectural status tokens
  const map = {
    // Rooms
    available: { bg: 'bg-[#3F5E4D]/12 border-[#3F5E4D]/30', text: 'text-[#3F5E4D]', dot: 'bg-[#3F5E4D]', label: 'Available' },
    occupied: { bg: 'bg-[#8C3B2B]/12 border-[#8C3B2B]/30', text: 'text-[#8C3B2B]', dot: 'bg-[#8C3B2B]', label: 'Occupied' },
    cleaning: { bg: 'bg-[#9A6B2F]/14 border-[#9A6B2F]/30', text: 'text-[#9A6B2F]', dot: 'bg-[#9A6B2F]', label: 'Cleaning' },
    maintenance: { bg: 'bg-[#383D3A]/12 border-[#C9C5BC]', text: 'text-[#383D3A]', dot: 'bg-[#777C77]', label: 'Maintenance' },

    // Reservations
    pending: { bg: 'bg-[#9A6B2F]/14 border-[#9A6B2F]/30', text: 'text-[#9A6B2F]', dot: 'bg-[#9A6B2F]', label: 'Pending' },
    confirmed: { bg: 'bg-[#14213D]/10 border-[#14213D]/25', text: 'text-[#14213D]', dot: 'bg-[#14213D]', label: 'Confirmed' },
    checked_in: { bg: 'bg-[#3F5E4D]/12 border-[#3F5E4D]/30', text: 'text-[#3F5E4D]', dot: 'bg-[#3F5E4D]', label: 'Checked In' },
    checked_out: { bg: 'bg-[#383D3A]/12 border-[#C9C5BC]', text: 'text-[#383D3A]', dot: 'bg-[#777C77]', label: 'Checked Out' },
    cancelled: { bg: 'bg-[#8C3B2B]/12 border-[#8C3B2B]/30', text: 'text-[#8C3B2B]', dot: 'bg-[#8C3B2B]', label: 'Cancelled' },
    no_show: { bg: 'bg-[#8C3B2B]/12 border-[#8C3B2B]/30', text: 'text-[#8C3B2B]', dot: 'bg-[#8C3B2B]', label: 'No Show' },

    // Invoices / Orders / Tasks
    paid: { bg: 'bg-[#3F5E4D]/12 border-[#3F5E4D]/30', text: 'text-[#3F5E4D]', dot: 'bg-[#3F5E4D]', label: 'Paid' },
    issued: { bg: 'bg-[#9A6B2F]/14 border-[#9A6B2F]/30', text: 'text-[#9A6B2F]', dot: 'bg-[#9A6B2F]', label: 'Issued (Unpaid)' },
    ordered: { bg: 'bg-[#8C3B2B]/12 border-[#8C3B2B]/30', text: 'text-[#8C3B2B]', dot: 'bg-[#8C3B2B]', label: 'Ordered' },
    delivered: { bg: 'bg-[#3F5E4D]/12 border-[#3F5E4D]/30', text: 'text-[#3F5E4D]', dot: 'bg-[#3F5E4D]', label: 'Delivered' },
    in_progress: { bg: 'bg-[#14213D]/10 border-[#14213D]/25', text: 'text-[#14213D]', dot: 'bg-[#14213D]', label: 'In Progress' },
    done: { bg: 'bg-[#3F5E4D]/12 border-[#3F5E4D]/30', text: 'text-[#3F5E4D]', dot: 'bg-[#3F5E4D]', label: 'Completed' }
  };

  const current = map[s] || {
    bg: 'bg-[#383D3A]/12 border-[#C9C5BC]',
    text: 'text-[#383D3A]',
    dot: 'bg-[#777C77]',
    label: status || 'Unknown'
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-[2px] border text-[11px] font-semibold uppercase tracking-[0.06em] ${current.bg} ${current.text}`}
    >
      <span className={`w-1.5 h-1.5 mr-1.5 rounded-full ${current.dot}`}></span>
      {current.label}
    </span>
  );
}
