import { getCountryRuleByCode, formatCountryPhoneLengthError } from './countryPhoneRules';

export const ALPHA_ONLY_REGEX = /^[A-Za-z]+( [A-Za-z]+)*$/;
export const DIGIT_ONLY_REGEX = /^\d+$/;
export const CNIC_REGEX = /^\d{13}$/;

const BASIC_EMAIL_REGEX = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
const REPEATED_SINGLE_LABEL_REGEX = /(\.[a-z0-9-]+)\1+$/i;
const REPEATED_DOUBLE_LABEL_REGEX = /(\.[a-z0-9-]+\.[a-z0-9-]+)\1+$/i;

export const HOTEL_TIMEZONE = process.env.NEXT_PUBLIC_APP_TIMEZONE || 'Asia/Karachi';

export function validateAlphaOnly(value, { required = false, minLength = 1, maxLength = 100 } = {}) {
  const raw = value === undefined || value === null ? '' : String(value);
  if (!raw.trim()) {
    return required ? 'This field is required.' : null;
  }
  if (!ALPHA_ONLY_REGEX.test(raw)) {
    return 'Only alphabets are allowed.';
  }
  if (raw.length < minLength || raw.length > maxLength) {
    return 'Only alphabets are allowed.';
  }
  return null;
}

export function sanitizeAlphaInput(value) {
  return String(value ?? '')
    .replace(/[^A-Za-z ]/g, '')
    .replace(/^\s+/, '')
    .replace(/ {2,}/g, ' ');
}

export function handleAlphaKeyDown(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.length > 1) return;
  if (!/^[A-Za-z ]$/.test(e.key)) {
    e.preventDefault();
  } else if (e.key === ' ') {
    const { selectionStart, value } = e.currentTarget;
    if (selectionStart === 0 || value[selectionStart - 1] === ' ') {
      e.preventDefault();
    }
  }
}

export function validateDigitsOnly(value, { required = false, minLength = 1, maxLength = 20 } = {}) {
  const raw = value === undefined || value === null ? '' : String(value);
  if (!raw) {
    return required ? 'This field is required.' : null;
  }
  if (!DIGIT_ONLY_REGEX.test(raw)) {
    return 'Only digits are allowed.';
  }
  if (raw.length < minLength || raw.length > maxLength) {
    return `Must be between ${minLength} and ${maxLength} digits.`;
  }
  return null;
}

export function sanitizeDigitsInput(value, maxLength = null) {
  const digits = String(value ?? '').replace(/\D/g, '');
  return maxLength ? digits.slice(0, maxLength) : digits;
}

export function handleDigitKeyDown(e, { blockLeadingZero = false } = {}) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.length > 1) return;
  if (!/^\d$/.test(e.key)) {
    e.preventDefault();
    return;
  }
  if (blockLeadingZero && e.key === '0' && e.currentTarget.selectionStart === 0) {
    e.preventDefault();
  }
}

export function validateCnic(value, { required = false } = {}) {
  const raw = value === undefined || value === null ? '' : String(value);
  if (!raw) {
    return required ? 'CNIC is required.' : null;
  }
  if (!DIGIT_ONLY_REGEX.test(raw)) {
    return 'Only digits are allowed.';
  }
  if (!CNIC_REGEX.test(raw)) {
    return 'CNIC must be exactly 13 digits.';
  }
  return null;
}

export function formatCnicDisplay(value) {
  const digits = sanitizeDigitsInput(value, 13);
  if (digits.length !== 13) return String(value ?? '');
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

export function sanitizeCountryPhoneInput(rawValue, countryCode) {
  const rule = getCountryRuleByCode(countryCode);
  const digits = sanitizeDigitsInput(rawValue);
  const hadLeadingZero = digits.startsWith('0');
  const maxLen = rule ? rule.maxDigits : null;
  return {
    digits: maxLen ? digits.slice(0, maxLen) : digits,
    hadLeadingZero,
    removedNonDigits: digits !== String(rawValue ?? ''),
  };
}

export function validateCountryPhone(countryCode, nationalNumber, { required = false } = {}) {
  const rawCode = String(countryCode || '').trim();
  const rawNum = nationalNumber === undefined || nationalNumber === null ? '' : String(nationalNumber);

  if (!rawCode) {
    return required || rawNum ? 'Please select a country code first.' : null;
  }

  const rule = getCountryRuleByCode(rawCode);
  if (!rule) {
    return 'Please select a valid country code.';
  }

  if (!rawNum) {
    return required ? formatCountryPhoneLengthError(rule) : null;
  }

  if (!DIGIT_ONLY_REGEX.test(rawNum)) {
    return 'Only digits are allowed.';
  }

  if (rawNum.startsWith('0')) {
    return `Do not include a leading 0; ${rule.code} replaces it.`;
  }

  if (rawNum.length < rule.minDigits || rawNum.length > rule.maxDigits) {
    return formatCountryPhoneLengthError(rule);
  }

  return null;
}

export function validatePhone(phone, { required = false } = {}) {
  const raw = phone === undefined || phone === null ? '' : String(phone);
  if (!raw) {
    return required ? 'Phone number is required.' : null;
  }
  if (!DIGIT_ONLY_REGEX.test(raw)) {
    return 'Only digits are allowed.';
  }
  if (raw.length < 7 || raw.length > 15) {
    return 'Phone number must contain between 7 and 15 digits.';
  }
  return null;
}

export function validateEmail(email, { required = false } = {}) {
  const raw = email === undefined || email === null ? '' : String(email).trim();
  if (!raw) {
    return required ? 'Email address is required.' : null;
  }

  if (raw.length > 100 || !BASIC_EMAIL_REGEX.test(raw)) {
    return 'Enter a valid email address (e.g., name@gmail.com).';
  }

  const [localPart, domainPart] = raw.split('@');
  if (!localPart || !domainPart || localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) {
    return 'Enter a valid email address (e.g., name@gmail.com).';
  }

  const labels = domainPart.split('.');
  const tld = labels[labels.length - 1];
  if (!tld || !/^[A-Za-z]{2,24}$/.test(tld)) {
    return 'Email address must end with a valid top-level domain.';
  }

  if (labels.some((lbl) => !lbl || lbl.startsWith('-') || lbl.endsWith('-'))) {
    return 'Invalid email domain format.';
  }

  if (REPEATED_SINGLE_LABEL_REGEX.test(domainPart) || REPEATED_DOUBLE_LABEL_REGEX.test(domainPart)) {
    return 'Invalid email address: repeated domain suffix (e.g., .com.com) is not allowed.';
  }

  return null;
}

export function getHotelDateString(offsetDays = 0, baseDateStr = '', timeZone = HOTEL_TIMEZONE) {
  if (baseDateStr) {
    const [y, m, d] = baseDateStr.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + offsetDays)).toISOString().slice(0, 10);
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());

  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  return new Date(Date.UTC(year, month - 1, day + offsetDays)).toISOString().slice(0, 10);
}
