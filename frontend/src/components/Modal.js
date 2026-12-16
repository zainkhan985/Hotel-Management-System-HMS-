import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, children, maxWidth = 'max-w-2xl' }) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 !m-0 z-50 flex items-center justify-center p-4 bg-[#14213D]/45 backdrop-blur-[3px] animate-fadeIn">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className={`relative w-full ${maxWidth} max-h-[90vh] overflow-y-auto card p-6 sm:p-7 text-[#202322] z-10`}>
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#14213D]/10">
          <h3 className="font-editorial text-xl text-[#14213D]">{title}</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-[#5C574F] hover:text-[#202322] hover:bg-[#EEECE6] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
}
