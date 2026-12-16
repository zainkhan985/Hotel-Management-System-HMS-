import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateAlphaOnly,
  sanitizeAlphaInput,
  validateDigitsOnly,
  sanitizeDigitsInput,
  validateCnic,
  formatCnicDisplay,
  sanitizeCountryPhoneInput,
  validateCountryPhone,
} from '../utils/validators.js';

test('Rule 1: Alphabet-only rejects digits, special chars, leading/trailing/double spaces', () => {
  assert.equal(validateAlphaOnly('Ali Raza', { required: true }), null);
  assert.equal(validateAlphaOnly('Ali123', { required: true }), 'Only alphabets are allowed.');
  assert.equal(validateAlphaOnly('Ali@Raza', { required: true }), 'Only alphabets are allowed.');
  assert.equal(validateAlphaOnly('Ali-Raza', { required: true }), 'Only alphabets are allowed.');
  assert.equal(validateAlphaOnly(' Ali Raza', { required: true }), 'Only alphabets are allowed.');
  assert.equal(validateAlphaOnly('Ali Raza ', { required: true }), 'Only alphabets are allowed.');
  assert.equal(validateAlphaOnly('Ali  Raza', { required: true }), 'Only alphabets are allowed.');
  assert.equal(sanitizeAlphaInput('  Ali123@#  Raza!!'), 'Ali Raza');
});

test('Rule 2: Digit-only phone and CNIC reject letters, dashes, spaces, and +', () => {
  assert.equal(validateDigitsOnly('03001234567', { required: true }), null);
  assert.equal(validateDigitsOnly('0300-1234567', { required: true }), 'Only digits are allowed.');
  assert.equal(validateDigitsOnly('0300abc4567', { required: true }), 'Only digits are allowed.');
  assert.equal(sanitizeDigitsInput('abc0300-123+4567'), '03001234567');

  assert.equal(validateCnic('3520212345671', { required: true }), null);
  assert.equal(validateCnic('35202-1234567-1', { required: true }), 'Only digits are allowed.');
  assert.equal(validateCnic('352021234567', { required: true }), 'CNIC must be exactly 13 digits.');
  assert.equal(formatCnicDisplay('3520212345671'), '35202-1234567-1');
});

test('Rule 3: Pasting "0300-123 4567" is sanitized to digits then caught by leading-zero rule', () => {
  const sanitized = sanitizeCountryPhoneInput('0300-123 4567', '+92');
  assert.equal(sanitized.digits, '0300123456');
  assert.equal(sanitized.hadLeadingZero, true);
  assert.equal(sanitized.removedNonDigits, true);
  assert.match(validateCountryPhone('+92', '0300123456', { required: true }), /leading 0/i);
});

test('Rule 3: +92 requires exactly 10 digits, +971 requires exactly 9 digits, missing code blocked', () => {
  assert.equal(validateCountryPhone('', '3001234567', { required: true }), 'Please select a country code first.');

  // Pakistan +92 (10 digits)
  assert.equal(validateCountryPhone('+92', '3001234567', { required: true }), null);
  assert.equal(
    validateCountryPhone('+92', '300123456', { required: true }),
    'Phone number for Pakistan must be exactly 10 digits.'
  );
  assert.equal(
    validateCountryPhone('+92', '30012345678', { required: true }),
    'Phone number for Pakistan must be exactly 10 digits.'
  );

  // UAE +971 (9 digits)
  assert.equal(validateCountryPhone('+971', '501234567', { required: true }), null);
  assert.equal(
    validateCountryPhone('+971', '50123456', { required: true }),
    'Phone number for UAE must be exactly 9 digits.'
  );
  assert.equal(
    validateCountryPhone('+971', '5012345678', { required: true }),
    'Phone number for UAE must be exactly 9 digits.'
  );
});

test('Reservation guest cannot pass validation with invalid name, phone, or CNIC', () => {
  const invalidName = validateAlphaOnly('Ali99', { required: true });
  const invalidPhone = validateCountryPhone('+92', '12345', { required: true });
  const invalidCnic = validateCnic('35202-1234567-1', { required: true });
  assert.ok(invalidName);
  assert.ok(invalidPhone);
  assert.ok(invalidCnic);
});
