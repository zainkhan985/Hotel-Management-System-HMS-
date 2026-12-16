const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Karachi';
export const CHECKOUT_HOUR = Number.parseInt(process.env.CHECKOUT_HOUR || '12', 10);
export const AUTO_CHECKOUT_GRACE_MINUTES = Number.parseInt(process.env.AUTO_CHECKOUT_GRACE_MINUTES || '120', 10);

/**
 * Returns YYYY-MM-DD in APP_TIMEZONE, optionally offset by offsetDays.
 */
export function getLocalDateString(offsetDays = 0, date = new Date(), timeZone = APP_TIMEZONE) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);

  const shifted = new Date(Date.UTC(year, month - 1, day + offsetDays));
  return shifted.toISOString().slice(0, 10);
}

/**
 * Validates that a string is a real YYYY-MM-DD calendar date (e.g. rejects 2026-02-30).
 */
export function isValidCalendarDate(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Validates check-in and check-out dates against the authoritative hotel date.
 * Returns an error string if invalid, or null if valid.
 */
export function validateStayDates(checkInStr, checkOutStr, { maxNights = 365 } = {}) {
  if (!checkInStr || !checkOutStr) {
    return 'check_in_date and check_out_date are required (YYYY-MM-DD).';
  }
  if (!isValidCalendarDate(checkInStr) || !isValidCalendarDate(checkOutStr)) {
    return 'check_in_date and check_out_date must be valid YYYY-MM-DD calendar dates.';
  }
  const todayStr = getLocalDateString(0);
  if (checkInStr < todayStr) {
    return `Check-in date (${checkInStr}) cannot be in the past (today is ${todayStr}).`;
  }
  if (checkOutStr <= checkInStr) {
    return 'Check-out date must be strictly after check-in date.';
  }
  const [iy, im, id] = checkInStr.split('-').map(Number);
  const [oy, om, od] = checkOutStr.split('-').map(Number);
  const nights = Math.round((Date.UTC(oy, om - 1, od) - Date.UTC(iy, im - 1, id)) / 86400000);
  if (nights > maxNights) {
    return `Stay length cannot exceed ${maxNights} nights.`;
  }
  return null;
}

/**
 * Computes the UTC offset in milliseconds for `timeZone` at a given UTC Date.
 */
function getTimeZoneOffsetMs(date, timeZone = APP_TIMEZONE) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(date);

  const get = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
  const hour = get('hour') === 24 ? 0 : get('hour');
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'));
  return asUtc - date.getTime();
}

/**
 * Converts a local YYYY-MM-DD + hour:minute in APP_TIMEZONE into an exact UTC Date.
 */
export function getLocalTimeAsUtcDate(dateStr, hour = CHECKOUT_HOUR, minute = 0, timeZone = APP_TIMEZONE) {
  const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number);
  const guessUtc = new Date(Date.UTC(y, m - 1, d, hour, minute, 0));
  const offsetMs = getTimeZoneOffsetMs(guessUtc, timeZone);
  return new Date(guessUtc.getTime() - offsetMs);
}

/**
 * Returns overdue info for an active stay relative to `now`.
 */
export function getStayOverdueInfo(checkOutDateStr, now = new Date()) {
  if (!checkOutDateStr) {
    return { isOverdue: false, shouldAutoCheckout: false, overdueDays: 0, overdueDaysList: [] };
  }
  const scheduledDay = String(checkOutDateStr).slice(0, 10);
  const deadlineUtc = getLocalTimeAsUtcDate(scheduledDay, CHECKOUT_HOUR, 0);
  const autoCheckoutUtc = new Date(deadlineUtc.getTime() + AUTO_CHECKOUT_GRACE_MINUTES * 60 * 1000);

  if (now <= deadlineUtc) {
    return { isOverdue: false, shouldAutoCheckout: false, overdueDays: 0, overdueDaysList: [] };
  }

  const todayStr = getLocalDateString(0, now);
  const overdueDaysList = [];
  const [sy, sm, sd] = scheduledDay.split('-').map(Number);
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const diffDays = Math.max(0, Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(sy, sm - 1, sd)) / 86400000));

  for (let i = 0; i <= diffDays; i++) {
    const dt = new Date(Date.UTC(sy, sm - 1, sd + i));
    const dayStr = dt.toISOString().slice(0, 10);
    const dayDeadline = getLocalTimeAsUtcDate(dayStr, CHECKOUT_HOUR, 0);
    if (now > dayDeadline) {
      overdueDaysList.push(dayStr);
    }
  }

  return {
    isOverdue: overdueDaysList.length > 0,
    shouldAutoCheckout: now >= autoCheckoutUtc,
    overdueDays: overdueDaysList.length,
    overdueDaysList,
    deadlineUtc,
    autoCheckoutUtc
  };
}
