/**
 * One calendar convention for every deadline in the app.
 *
 * Deadlines are calendar dates (YYYY-MM-DD) on campus time: India Standard Time,
 * UTC+05:30, which has no daylight saving. A deadline stays open until
 * 23:59:59.999 IST on that date. Nothing here depends on the device's timezone.
 */
export const CAMPUS_UTC_OFFSET = '+05:30';
const OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 86400000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's campus date, e.g. '2026-11-14'. */
export function campusDate(now = Date.now()) {
  return new Date(Number(now) + OFFSET_MS).toISOString().slice(0, 10);
}

/** The campus date `days` after today (negative for earlier days). */
export function campusDateAfter(days, now = Date.now()) {
  return campusDate(Number(now) + days * DAY_MS);
}

/** Last millisecond of that campus date, or NaN if the date is not readable. */
export function endOfCampusDay(value) {
  const day = String(value ?? '').slice(0, 10);
  if (!DATE_RE.test(day)) return NaN;
  const end = Date.parse(`${day}T23:59:59.999${CAMPUS_UTC_OFFSET}`);
  // reject dates like 2026-02-30 that some engines roll over
  return Number.isFinite(end) && campusDate(end) === day ? end : NaN;
}

/** Whole calendar days from today to that date (0 = today, -1 = yesterday). */
export function campusDaysUntil(value, now = Date.now()) {
  const end = endOfCampusDay(value);
  if (!Number.isFinite(end)) return NaN;
  const todayEnd = endOfCampusDay(campusDate(now));
  return Math.round((end - todayEnd) / DAY_MS);
}
