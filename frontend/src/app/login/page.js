'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useFormState } from 'react-dom';
import { signIn } from '../actions/auth';
import {
  AuthCardShell,
  FormErrorBanner,
  FormSuccessBanner,
  PasswordField,
  SubmitButton,
} from '../../components/AuthFormParts';

const initialState = { error: null };

function LoginFormContent() {
  const searchParams = useSearchParams();
  const isVerified = searchParams.get('verified') === '1';
  const isResetSuccess = searchParams.get('reset') === 'success';
  const [state, formAction] = useFormState(signIn, initialState);

  const successBanner = isVerified
    ? 'Email verified! Your staff account is active — you can now sign in.'
    : isResetSuccess
    ? 'Password updated successfully. Sign in with your new password.'
    : null;

  return (
    <form action={formAction} className="space-y-4">
      <FormSuccessBanner message={successBanner} />

      <FormErrorBanner
        message={state?.error}
        actionHref={
          state?.needsVerification && state?.email
            ? `/verify-email?email=${encodeURIComponent(state.email)}`
            : null
        }
        actionLabel={state?.needsVerification ? 'Verify email / resend code' : null}
      />

      <div>
        <label htmlFor="email" className="block text-xs font-semibold text-[#202322] mb-1.5">
          Work Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="name@hotel.pk"
          className="w-full input-coastal px-3.5 py-2.5 text-xs placeholder-[#5C574F]/70"
        />
      </div>

      <div>
        <PasswordField
          id="password"
          name="password"
          label="Password"
          placeholder="Enter your password"
          autoComplete="current-password"
        />
        <div className="mt-1.5 flex justify-end">
          <Link
            href="/forgot-password"
            className="text-[11px] font-semibold text-[#14213D] hover:text-[#8C3B2B] transition-colors"
          >
            Forgot password?
          </Link>
        </div>
      </div>

      <div className="pt-1">
        <SubmitButton label="Sign In to Desk" pendingLabel="Signing in..." />
      </div>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthCardShell
      eyebrow="Staff Portal"
      title="Welcome Back"
      subtitle="Sign in with your hotel staff email to access the front desk and floor rack."
      footerText="Need an account? Contact your administrator."
      footerLinkLabel="Back to Sign In"
      footerHref="/login"
    >
      <Suspense fallback={<div className="py-6 text-center text-xs text-[#5C574F]">Loading sign-in form...</div>}>
        <LoginFormContent />
      </Suspense>
    </AuthCardShell>
  );
}
