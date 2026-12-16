'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useFormState } from 'react-dom';
import { resetPassword } from '../actions/auth';
import {
  AuthCardShell,
  FormErrorBanner,
  PasswordField,
  SubmitButton,
} from '../../components/AuthFormParts';

const initialState = { error: null };

function ResetPasswordFormContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [state, formAction] = useFormState(resetPassword, initialState);

  if (!token) {
    return (
      <div className="space-y-4">
        <FormErrorBanner message="This password reset link is missing a token or is invalid." />
        <Link
          href="/forgot-password"
          className="btn-primary w-full py-2.5 px-5 text-xs font-semibold flex items-center justify-center"
        >
          Request New Reset Link
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <FormErrorBanner message={state?.error} />

      <PasswordField
        id="password"
        name="password"
        label="New Password"
        placeholder="Minimum 6 characters"
        autoComplete="new-password"
        minLength={6}
      />

      <PasswordField
        id="confirmPassword"
        name="confirmPassword"
        label="Confirm New Password"
        placeholder="Re-enter your new password"
        autoComplete="new-password"
        minLength={6}
      />

      <div className="pt-1">
        <SubmitButton label="Update Password" pendingLabel="Updating password..." />
      </div>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthCardShell
      eyebrow="Account Recovery"
      title="Choose New Password"
      subtitle="Enter a new password for your AURELMONT HOUSE staff account. Reset links expire after 30 minutes."
      footerText="Remembered your password?"
      footerLinkLabel="Back to Sign In"
      footerHref="/login"
    >
      <Suspense fallback={<div className="py-6 text-center text-xs text-[#5C574F]">Loading password reset form...</div>}>
        <ResetPasswordFormContent />
      </Suspense>
    </AuthCardShell>
  );
}
