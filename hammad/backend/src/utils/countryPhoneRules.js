/**
 * Configurable phone number rules per country (national number length, excluding country code).
 * Add new countries here without changing validation or form code.
 */
export const COUNTRY_PHONE_RULES = [
  { country: 'Pakistan', iso: 'PK', flag: '🇵🇰', code: '+92', minDigits: 10, maxDigits: 10 },
  { country: 'India', iso: 'IN', flag: '🇮🇳', code: '+91', minDigits: 10, maxDigits: 10 },
  { country: 'Bangladesh', iso: 'BD', flag: '🇧🇩', code: '+880', minDigits: 10, maxDigits: 10 },
  { country: 'USA/Canada', iso: 'US', flag: '🇺🇸', code: '+1', minDigits: 10, maxDigits: 10 },
  { country: 'United Kingdom', iso: 'GB', flag: '🇬🇧', code: '+44', minDigits: 10, maxDigits: 10 },
  { country: 'UAE', iso: 'AE', flag: '🇦🇪', code: '+971', minDigits: 9, maxDigits: 9 },
  { country: 'Saudi Arabia', iso: 'SA', flag: '🇸🇦', code: '+966', minDigits: 9, maxDigits: 9 },
  { country: 'Afghanistan', iso: 'AF', flag: '🇦🇫', code: '+93', minDigits: 9, maxDigits: 9 },
  { country: 'Australia', iso: 'AU', flag: '🇦🇺', code: '+61', minDigits: 9, maxDigits: 9 },
  { country: 'China', iso: 'CN', flag: '🇨🇳', code: '+86', minDigits: 11, maxDigits: 11 },
];

export function getCountryRuleByCode(code) {
  const normalized = String(code || '').trim();
  if (!normalized) return null;
  return COUNTRY_PHONE_RULES.find((r) => r.code === normalized) || null;
}

export function formatCountryPhoneLengthError(rule) {
  if (!rule) return 'Please select a country code first.';
  const lengthLabel =
    rule.minDigits === rule.maxDigits
      ? `exactly ${rule.minDigits} digits`
      : `${rule.minDigits}-${rule.maxDigits} digits`;
  return `Phone number for ${rule.country} must be ${lengthLabel}.`;
}
