'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useFormStatus } from 'react-dom';
import { Eye, EyeOff, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export function AuthCardShell({ eyebrow, title, subtitle, footerText, footerLinkLabel, footerHref, children }) {
  return (
    <div className="min-h-screen w-full bg-[#F4EFE6] flex items-center justify-center p-5 sm:p-8">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Mark */}
        <div className="flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-[14px] bg-[#1F4E5F] flex items-center justify-center shadow-[0_8px_24px_rgba(31,78,95,0.20)] mb-3.5">
            <svg
              viewBox="0 0 24 24"
              className="w-6 h-6 text-[#8FBFB0]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 15c2.5 0 3.5-2 6-2s3.5 2 6 2 3.5-2 6-2" />
              <path d="M3 19c2.5 0 3.5-2 6-2s3.5 2 6 2 3.5-2 6-2" />
              <circle cx="12" cy="8" r="3.5" className="text-[#E07A5F]" stroke="currentColor" />
            </svg>
          </div>
          <span className="text-[11px] uppercase tracking-[0.16em] text-[#1F4E5F] font-semibold">
            Grand Horizon &bull; Sand &amp; Sea Resort
          </span>
        </div>

        {/* Auth Card */}
        <div className="card p-7 sm:p-8 space-y-6">
          <div>
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#5FA392] font-semibold block mb-1">
              {eyebrow}
            </span>
            <h1 className="text-3xl text-[#1F4E5F]">{title}</h1>
            <p className="text-xs text-[#6F7C82] mt-1.5 leading-relaxed">{subtitle}</p>
          </div>

          {children}

          <div className="pt-4 border-t border-[#1F4E5F]/10 text-center text-xs text-[#6F7C82]">
            <span>{footerText} </span>
            <Link
              href={footerHref}
              className="font-semibold text-[#E07A5F] hover:text-[#CC674C] transition-colors"
            >
              {footerLinkLabel}
            </Link>
          </div>
        </div>

        <p className="text-center text-[11px] text-[#6F7C82] font-mono">
          Property Management System &bull; Secure Staff Access
        </p>
      </div>
    </div>
  );
}

export function FormErrorBanner({ message, actionHref, actionLabel }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 p-3.5 rounded-[10px] bg-[#E07A5F]/15 text-[#8F3B26] text-xs font-medium"
    >
      <AlertCircle className="w-4 h-4 text-[#E07A5F] flex-shrink-0 mt-0.5" />
      <div className="space-y-1">
        <span className="block">{message}</span>
        {actionHref && actionLabel && (
          <Link
            href={actionHref}
            className="inline-block font-semibold underline text-[#1F4E5F] hover:text-[#E07A5F]"
          >
            {actionLabel} &rarr;
          </Link>
        )}
      </div>
    </div>
  );
}

export function FormSuccessBanner({ message }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 p-3.5 rounded-[10px] bg-[#5FA392]/18 text-[#1E4D42] text-xs font-medium"
    >
      <CheckCircle2 className="w-4 h-4 text-[#5FA392] flex-shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  );
}

export function PasswordField({
  id = 'password',
  name = 'password',
  label = 'Password',
  placeholder = 'Enter your password',
  autoComplete = 'current-password',
  minLength,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-[#22313A] mb-1.5">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="w-full input-coastal px-3.5 py-2.5 pr-10 text-xs placeholder-[#6F7C82]/70"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#6F7C82] hover:text-[#1F4E5F] transition-colors"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

export function SubmitButton({ label, pendingLabel, variant = 'primary' }) {
  const { pending } = useFormStatus();
  const baseClass =
    variant === 'secondary'
      ? 'btn-secondary w-full py-2.5 px-5 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-65'
      : 'btn-primary w-full py-2.5 px-5 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-65 shadow-[0_4px_14px_rgba(224,122,95,0.35)]';

  return (
    <button type="submit" disabled={pending} className={baseClass}>
      {pending && <Loader2 className="w-4 h-4 animate-spin" />}
      <span>{pending ? pendingLabel : label}</span>
    </button>
  );
}
