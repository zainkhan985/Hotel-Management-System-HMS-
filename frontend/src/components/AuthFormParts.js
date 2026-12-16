'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useFormStatus } from 'react-dom';
import { Eye, EyeOff, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export function AuthCardShell({ eyebrow, title, subtitle, footerText, footerLinkLabel, footerHref, children }) {
  return (
    <div className="min-h-screen w-full bg-[#EEECE6] flex items-center justify-center p-5 sm:p-8">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Mark */}
        <div className="flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-[4px] bg-[#202322] border border-[#C9C5BC]/40 flex items-center justify-center mb-3.5">
            <svg
              viewBox="0 0 24 24"
              className="w-6 h-6 text-[#C9C5BC]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3L4 8v11h16V8l-8-5z" />
              <path d="M9 19v-6h6v6" className="text-[#9A7B4F]" stroke="currentColor" />
            </svg>
          </div>
          <span className="text-[11px] uppercase tracking-[0.18em] text-[#202322] font-semibold">
            AURELMONT HOUSE &bull; Domaine d&apos;Aurelmont
          </span>
        </div>

        {/* Auth Card */}
        <div className="card p-7 sm:p-8 space-y-6">
          <div>
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#745A36] font-semibold block mb-1">
              {eyebrow}
            </span>
            <h1 className="text-3xl text-[#202322]">{title}</h1>
            <p className="text-xs text-[#5C574F] mt-1.5 leading-relaxed">{subtitle}</p>
          </div>

          {children}

          <div className="pt-4 border-t border-[#D6CEC0] text-center text-xs text-[#5C574F]">
            <span>{footerText} </span>
            <Link
              href={footerHref}
              className="font-semibold text-[#14213D] hover:text-[#745A36] transition-colors"
            >
              {footerLinkLabel}
            </Link>
          </div>
        </div>

        <p className="text-center text-[11px] text-[#5C574F] font-mono">
          AURELMONT HOUSE PMS &bull; Secure Staff Access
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
      className="flex items-start gap-2.5 p-3.5 rounded-[10px] bg-[#8C3B2B]/15 text-[#8C3B2B] text-xs font-medium"
    >
      <AlertCircle className="w-4 h-4 text-[#8C3B2B] flex-shrink-0 mt-0.5" />
      <div className="space-y-1">
        <span className="block">{message}</span>
        {actionHref && actionLabel && (
          <Link
            href={actionHref}
            className="inline-block font-semibold underline text-[#14213D] hover:text-[#8C3B2B]"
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
      className="flex items-start gap-2.5 p-3.5 rounded-[10px] bg-[#3F5E4D]/18 text-[#3F5E4D] text-xs font-medium"
    >
      <CheckCircle2 className="w-4 h-4 text-[#3F5E4D] flex-shrink-0 mt-0.5" />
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
      <label htmlFor={id} className="block text-xs font-semibold text-[#202322] mb-1.5">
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
          className="w-full input-coastal px-3.5 py-2.5 pr-10 text-xs placeholder-[#5C574F]/70"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#5C574F] hover:text-[#14213D] transition-colors"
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
