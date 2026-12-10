'use client';

import React, { useState } from 'react';
import { useFormState } from 'react-dom';
import { signUp } from '../actions/auth';
import {
  AuthCardShell,
  FormErrorBanner,
  PasswordField,
  SubmitButton,
} from '../../components/AuthFormParts';
import { KeyRound, Phone } from 'lucide-react';

const initialState = { error: null };

const STAFF_ROLES = [
  { value: 'Receptionist', label: 'Receptionist — Front Desk & Check-In' },
  { value: 'Housekeeping', label: 'Housekeeping — Room Turnover & Status' },
  { value: 'Accountant', label: 'Accountant — Billing & Reports' },
  { value: 'Manager', label: 'Manager — Operations & Discounts' },
];

export default function SignUpPage() {
  const [state, formAction] = useFormState(signUp, initialState);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Block numbers and invalid symbols in Full Name
  const handleNameChange = (e) => {
    const cleaned = e.target.value.replace(/[^a-zA-Z\s'-]/g, '');
    setName(cleaned);
  };

  // Force lowercase and strip spaces in Work Email
  const handleEmailChange = (e) => {
    const cleaned = e.target.value.toLowerCase().replace(/\s+/g, '');
    setEmail(cleaned);
  };

  // Block all alphabets and invalid symbols in Phone Number
  const handlePhoneChange = (e) => {
    const cleaned = e.target.value.replace(/[^0-9+\s()-]/g, '');
    setPhone(cleaned);
  };

  return (
    <AuthCardShell
      eyebrow="Invited Staff Onboarding"
      title="Create Account"
      subtitle="Enter your Admin-issued invite code and work email to activate your staff account. Admin accounts are provisioned directly from Staff Management."
      footerText="Already have an account?"
      footerLinkLabel="Sign in instead"
      footerHref="/login"
    >
      <form action={formAction} className="space-y-4">
        <FormErrorBanner message={state?.error} />

        <div>
          <label htmlFor="inviteCode" className="block text-xs font-semibold text-[#22313A] mb-1.5">
            Admin Invite Code
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-[#6F7C82] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="inviteCode"
              name="inviteCode"
              type="text"
              required
              autoComplete="off"
              placeholder="GH-XXXX-XXXX"
              className="w-full input-coastal pl-10 pr-3.5 py-2.5 text-xs font-mono uppercase tracking-wider placeholder-[#6F7C82]/70"
            />
          </div>
          <p className="text-[11px] text-[#6F7C82] mt-1">
            Single-use registration code issued by a hotel administrator.
          </p>
        </div>

        <div>
          <label htmlFor="name" className="block text-xs font-semibold text-[#22313A] mb-1.5">
            Full Name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            minLength={2}
            maxLength={100}
            pattern="^[A-Za-z][A-Za-z\s'-]{1,99}$"
            title="Letters, spaces, hyphens, and apostrophes only (no numbers)."
            autoComplete="name"
            placeholder="e.g. Sara Malik"
            value={name}
            onChange={handleNameChange}
            className="w-full input-coastal px-3.5 py-2.5 text-xs placeholder-[#6F7C82]/70"
          />
        </div>

        <div>
          <label htmlFor="email" className="block text-xs font-semibold text-[#22313A] mb-1.5">
            Work Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            maxLength={100}
            pattern="^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,10}$"
            title="Must be a lowercase email address with a valid domain (e.g. sara@hotel.pk)."
            autoComplete="email"
            placeholder="sara@hotel.pk"
            value={email}
            onChange={handleEmailChange}
            className="w-full input-coastal px-3.5 py-2.5 text-xs placeholder-[#6F7C82]/70"
          />
        </div>

        <div>
          <label htmlFor="phone" className="block text-xs font-semibold text-[#22313A] mb-1.5">
            Phone Number
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 text-[#6F7C82] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="phone"
              name="phone"
              type="tel"
              required
              minLength={7}
              maxLength={20}
              pattern="^\+?[0-9][0-9\s()-]{6,19}$"
              title="Digits, spaces, hyphens, parentheses, and an optional leading + only (no letters)."
              autoComplete="tel"
              placeholder="e.g. +92 300 1234567"
              value={phone}
              onChange={handlePhoneChange}
              className="w-full input-coastal pl-10 pr-3.5 py-2.5 text-xs placeholder-[#6F7C82]/70"
            />
          </div>
        </div>

        <div>
          <label htmlFor="role" className="block text-xs font-semibold text-[#22313A] mb-1.5">
            Staff Role
          </label>
          <select
            id="role"
            name="role"
            defaultValue="Receptionist"
            required
            className="w-full input-coastal px-3.5 py-2.5 text-xs"
          >
            {STAFF_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <PasswordField
          id="password"
          name="password"
          label="Password"
          placeholder="Minimum 6 characters"
          autoComplete="new-password"
          minLength={6}
        />

        <div className="pt-2">
          <SubmitButton label="Create Account" pendingLabel="Verifying invite..." />
        </div>
      </form>
    </AuthCardShell>
  );
}