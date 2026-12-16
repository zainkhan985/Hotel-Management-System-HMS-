'use client';

import React, { useState } from 'react';
import { COUNTRY_PHONE_RULES, getCountryRuleByCode, formatCountryPhoneLengthError } from '../lib/countryPhoneRules';
import { sanitizeCountryPhoneInput, handleDigitKeyDown } from '../lib/validators';

export default function PhoneWithCountryCode({
  countryCode = '',
  phone = '',
  onChangeCountryCode,
  onChangePhone,
  required = false,
  error = '',
  className = '',
  label = 'Phone Number',
}) {
  const [localError, setLocalError] = useState('');
  const rule = getCountryRuleByCode(countryCode);
  const displayError = error || localError;

  function handleCodeChange(e) {
    const nextCode = e.target.value;
    setLocalError(nextCode ? '' : 'Please select a country code first.');
    onChangeCountryCode(nextCode);
    // Rule 3.4: clear phone number whenever country code changes
    onChangePhone('');
  }

  function handlePhoneChange(e) {
    if (!rule) {
      setLocalError('Please select a country code first.');
      return;
    }
    const { digits, hadLeadingZero } = sanitizeCountryPhoneInput(e.target.value, countryCode);
    if (hadLeadingZero) {
      setLocalError(`Do not include a leading 0; ${rule.code} replaces it.`);
      onChangePhone(digits.replace(/^0+/, '').slice(0, rule.maxDigits));
      return;
    }
    if (digits.length > 0 && digits.length < rule.minDigits) {
      setLocalError(formatCountryPhoneLengthError(rule));
    } else {
      setLocalError('');
    }
    onChangePhone(digits);
  }

  function handlePaste(e) {
    if (!rule) {
      e.preventDefault();
      setLocalError('Please select a country code first.');
      return;
    }
    e.preventDefault();
    const pasted = e.clipboardData?.getData('text') || '';
    const { digits, hadLeadingZero } = sanitizeCountryPhoneInput(pasted, countryCode);
    if (hadLeadingZero) {
      const stripped = digits.replace(/^0+/, '').slice(0, rule.maxDigits);
      setLocalError(`Leading 0 is not allowed; ${rule.code} replaces it.`);
      onChangePhone(stripped);
      return;
    }
    setLocalError(digits.length < rule.minDigits ? formatCountryPhoneLengthError(rule) : '');
    onChangePhone(digits);
  }

  return (
    <div className={className}>
      {label && (
        <label className="text-[#5C574F] block mb-1">
          {label} {required ? '*' : ''}
        </label>
      )}
      <div className="flex flex-col sm:flex-row gap-2">
        <select
          value={countryCode}
          onChange={handleCodeChange}
          required={required}
          aria-label="Country code"
          className="input-coastal px-2 py-1.5 text-xs w-full sm:w-[140px] shrink-0"
        >
          <option value="">Select code</option>
          {COUNTRY_PHONE_RULES.map((c) => (
            <option key={`${c.iso}-${c.code}`} value={c.code}>
              {c.flag} {c.country} ({c.code})
            </option>
          ))}
        </select>

        <div
          className="flex-1 min-w-0"
          onClick={() => {
            if (!rule) setLocalError('Please select a country code first.');
          }}
        >
          <input
            type="text"
            inputMode="numeric"
            disabled={!rule}
            required={required}
            maxLength={rule ? rule.maxDigits : 15}
            value={phone}
            onKeyDown={(e) => handleDigitKeyDown(e, { blockLeadingZero: true })}
            onChange={handlePhoneChange}
            onPaste={handlePaste}
            placeholder={
              rule
                ? `${'3'.padEnd(rule.minDigits, '0')} (${rule.minDigits} digits)`
                : 'Select country code first'
            }
            className="w-full input-coastal px-3 py-1.5 text-xs disabled:opacity-60 disabled:cursor-not-allowed font-mono"
          />
        </div>
      </div>
      {displayError && (
        <p className="text-[#8C3B2B] text-[11px] mt-1">{displayError}</p>
      )}
    </div>
  );
}
