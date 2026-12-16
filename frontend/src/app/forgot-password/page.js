'use client';

import React from 'react';
import { useFormState } from 'react-dom';
import { requestPasswordReset } from '../actions/auth';
import {
  AuthCardShell,
  FormErrorBanner,
  FormSuccessBanner,
  SubmitButton,
} from '../../components/AuthFormParts';

const initialState = { error: null, success: null };

export default function ForgotPasswordPage() {
  const [state, formAction] = useFormState(requestPasswordReset, initialState);

  return (
    <AuthCardShell
      eyebrow="Account Recovery"
      title="Reset Password"
      subtitle="Enter your registered work email address and we'll send you a secure link to reset your password."
      footerText="Remembered your password?"
      footerLinkLabel="Back to Sign In"
      footerHref="/login"
    >
      <form action={formAction} className="space-y-4">
        <FormErrorBanner message={state?.error} />
        <FormSuccessBanner message={state?.success} />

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

        <div className="pt-1">
          <SubmitButton label="Send Reset Link" pendingLabel="Sending reset link..." />
        </div>
      </form>
    </AuthCardShell>
  );
}
