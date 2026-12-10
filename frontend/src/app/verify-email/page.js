'use client';

import React, { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useFormState } from 'react-dom';
import { verifyEmailCode, resendVerificationCode } from '../actions/auth';
import {
  AuthCardShell,
  FormErrorBanner,
  FormSuccessBanner,
  SubmitButton,
} from '../../components/AuthFormParts';

const initialVerifyState = { error: null };
const initialResendState = { error: null, success: null };

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const urlEmail = searchParams.get('email') || '';
  const [email, setEmail] = useState(urlEmail);

  useEffect(() => {
    if (urlEmail) setEmail(urlEmail);
  }, [urlEmail]);

  const [verifyState, verifyAction] = useFormState(verifyEmailCode, initialVerifyState);
  const [resendState, resendAction] = useFormState(resendVerificationCode, initialResendState);

  return (
    <div className="space-y-4">
      <FormErrorBanner message={verifyState?.error || resendState?.error} />
      <FormSuccessBanner message={resendState?.success} />

      <form action={verifyAction} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-xs font-semibold text-[#22313A] mb-1.5">
            Work Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@hotel.pk"
            className="w-full input-coastal px-3.5 py-2.5 text-xs placeholder-[#6F7C82]/70"
          />
        </div>

        <div>
          <label htmlFor="code" className="block text-xs font-semibold text-[#22313A] mb-1.5">
            6-Digit Verification Code
          </label>
          <input
            id="code"
            name="code"
            type="text"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoComplete="one-time-code"
            placeholder="000000"
            className="w-full input-coastal px-4 py-3 text-center text-lg font-mono font-bold tracking-[0.4em] placeholder-[#6F7C82]/50"
          />
          <p className="text-[11px] text-[#6F7C82] mt-1.5">
            Check your inbox (or the server console in local dev) for your 6-digit code. Expires in 15 minutes.
          </p>
        </div>

        <div className="pt-1">
          <SubmitButton label="Verify Email Address" pendingLabel="Verifying code..." />
        </div>
      </form>

      <form action={resendAction}>
        <input type="hidden" name="email" value={email} />
        <SubmitButton
          label="Resend 6-Digit Code"
          pendingLabel="Sending new code..."
          variant="secondary"
        />
      </form>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthCardShell
      eyebrow="Email Confirmation"
      title="Verify Your Email"
      subtitle="Enter the 6-digit verification code sent to your staff email to activate your account."
      footerText="Already verified?"
      footerLinkLabel="Back to Sign In"
      footerHref="/login"
    >
      <Suspense fallback={<div className="py-6 text-center text-xs text-[#6F7C82]">Loading verification form...</div>}>
        <VerifyEmailContent />
      </Suspense>
    </AuthCardShell>
  );
}
