'use client';

import React from 'react';
import Link from 'next/link';
import { AuthCardShell } from '../../components/AuthFormParts';
import { ShieldCheck } from 'lucide-react';

export default function SignUpPage() {
  return (
    <AuthCardShell
      eyebrow="Staff Access"
      title="Admin-Managed Accounts"
      subtitle="Staff accounts are created directly by a hotel administrator. Self-registration is disabled."
      footerText="Already have credentials?"
      footerLinkLabel="Sign in here"
      footerHref="/login"
    >
      <div className="space-y-4">
        <div className="p-4 rounded-[12px] bg-[#EEECE6] border border-[#14213D]/10 text-xs text-[#202322] flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#14213D] shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-[#14213D]">Need a staff account?</p>
            <p className="mt-1 text-[#5C574F]">
              Please ask your hotel administrator to create your account in Staff Management and share your login email and password.
            </p>
          </div>
        </div>
        <Link
          href="/login"
          className="block w-full text-center btn-primary py-2.5 text-xs font-semibold"
        >
          Go to Sign In
        </Link>
      </div>
    </AuthCardShell>
  );
}
