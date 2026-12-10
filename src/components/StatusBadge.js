import React from 'react';

export default function StatusBadge({ status }) {
  const s = String(status || '').toLowerCase();

  // Sand & Sea soft pastel tints with dark readable text
  const map = {
    // Rooms
    available: { bg: 'bg-[#5FA392]/20', text: 'text-[#1E4D42]', dot: 'bg-[#5FA392]', label: 'Available' },
    occupied: { bg: 'bg-[#E07A5F]/20', text: 'text-[#8F3B26]', dot: 'bg-[#E07A5F]', label: 'Occupied' },
    cleaning: { bg: 'bg-[#E9B949]/25', text: 'text-[#73530B]', dot: 'bg-[#E9B949]', label: 'Cleaning' },
    maintenance: { bg: 'bg-[#6F7C82]/15', text: 'text-[#22313A]', dot: 'bg-[#6F7C82]', label: 'Maintenance' },

    // Reservations
    pending: { bg: 'bg-[#E9B949]/25', text: 'text-[#73530B]', dot: 'bg-[#E9B949]', label: 'Pending' },
    confirmed: { bg: 'bg-[#8FBFB0]/28', text: 'text-[#1F4E5F]', dot: 'bg-[#1F4E5F]', label: 'Confirmed' },
    checked_in: { bg: 'bg-[#5FA392]/20', text: 'text-[#1E4D42]', dot: 'bg-[#5FA392]', label: 'Checked In' },
    checked_out: { bg: 'bg-[#6F7C82]/15', text: 'text-[#22313A]', dot: 'bg-[#6F7C82]', label: 'Checked Out' },
    cancelled: { bg: 'bg-[#E07A5F]/20', text: 'text-[#8F3B26]', dot: 'bg-[#E07A5F]', label: 'Cancelled' },
    no_show: { bg: 'bg-[#E07A5F]/20', text: 'text-[#8F3B26]', dot: 'bg-[#E07A5F]', label: 'No Show' },

    // Invoices / Orders / Tasks
    paid: { bg: 'bg-[#5FA392]/20', text: 'text-[#1E4D42]', dot: 'bg-[#5FA392]', label: 'Paid' },
    issued: { bg: 'bg-[#E9B949]/25', text: 'text-[#73530B]', dot: 'bg-[#E9B949]', label: 'Issued (Unpaid)' },
    ordered: { bg: 'bg-[#E07A5F]/18', text: 'text-[#8F3B26]', dot: 'bg-[#E07A5F]', label: 'Ordered' },
    delivered: { bg: 'bg-[#5FA392]/20', text: 'text-[#1E4D42]', dot: 'bg-[#5FA392]', label: 'Delivered' },
    in_progress: { bg: 'bg-[#8FBFB0]/28', text: 'text-[#1F4E5F]', dot: 'bg-[#1F4E5F]', label: 'In Progress' },
    done: { bg: 'bg-[#5FA392]/20', text: 'text-[#1E4D42]', dot: 'bg-[#5FA392]', label: 'Completed' }
  };

  const current = map[s] || {
    bg: 'bg-[#6F7C82]/15',
    text: 'text-[#22313A]',
    dot: 'bg-[#6F7C82]',
    label: status || 'Unknown'
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${current.bg} ${current.text}`}
    >
      <span className={`w-1.5 h-1.5 mr-1.5 rounded-full ${current.dot}`}></span>
      {current.label}
    </span>
  );
}
