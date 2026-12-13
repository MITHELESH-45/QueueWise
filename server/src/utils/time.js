import { DateTime } from 'luxon';

export const IST_TIMEZONE = 'Asia/Kolkata';

const IST_DATE_FORMAT = 'yyyy-MM-dd';
const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function toIstDateTime(input = new Date()) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid timestamp');
  }
  return DateTime.fromJSDate(date, { zone: IST_TIMEZONE });
}

/**
 * Returns the current IST calendar date in YYYY-MM-DD format.
 *
 * @param {Date | number | string} [now=new Date()]
 * @returns {string}
 */
export function getCurrentIstDate(now = new Date()) {
  return toIstDateTime(now).toFormat(IST_DATE_FORMAT);
}

/**
 * Returns the current IST wall-clock time in HH:mm format.
 *
 * @param {Date | number | string} [now=new Date()]
 * @returns {string}
 */
export function getCurrentIstTime(now = new Date()) {
  return toIstDateTime(now).toFormat('HH:mm');
}

/**
 * Validates a calendar date string in strict YYYY-MM-DD format.
 *
 * @param {string} dateStr
 * @returns {boolean}
 */
export function isValidIstDate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }

  const dt = DateTime.fromFormat(dateStr, IST_DATE_FORMAT, { zone: IST_TIMEZONE });
  return dt.isValid && dt.toFormat(IST_DATE_FORMAT) === dateStr;
}

/**
 * Validates a 24-hour time string in strict HH:mm format.
 *
 * @param {string} timeStr
 * @returns {boolean}
 */
export function isValidTimeString(timeStr) {
  return typeof timeStr === 'string' && TIME_HH_MM_REGEX.test(timeStr);
}

/**
 * Returns the half-open UTC boundaries [start, end) for a given IST date (YYYY-MM-DD).
 *
 * @param {string} dateStr
 * @returns {{ start: Date, end: Date }}
 */
export function getIstDayUtcBoundaries(dateStr) {
  if (!isValidIstDate(dateStr)) {
    throw new Error('Invalid IST date format; expected YYYY-MM-DD');
  }

  const startDt = DateTime.fromFormat(dateStr, IST_DATE_FORMAT, {
    zone: IST_TIMEZONE,
  }).startOf('day');
  const endDt = startDt.plus({ days: 1 });

  return {
    start: startDt.toUTC().toJSDate(),
    end: endDt.toUTC().toJSDate(),
  };
}

/**
 * Converts an inclusive IST date range [startDateStr, endDateStr] into
 * a half-open UTC Date range [start, end).
 *
 * @param {string} startDateStr
 * @param {string} endDateStr
 * @returns {{ start: Date, end: Date }}
 */
export function getIstDateRangeUtcBoundaries(startDateStr, endDateStr) {
  if (!isValidIstDate(startDateStr) || !isValidIstDate(endDateStr)) {
    throw new Error('Invalid IST date range; expected YYYY-MM-DD');
  }

  if (startDateStr > endDateStr) {
    throw new Error('startDate must not be later than endDate');
  }

  const { start } = getIstDayUtcBoundaries(startDateStr);
  const { end } = getIstDayUtcBoundaries(endDateStr);

  return { start, end };
}

/**
 * Calculates the next IST midnight strictly after the supplied timestamp as a UTC Date.
 *
 * @param {Date | number | string} [now=new Date()]
 * @returns {Date}
 */
export function getNextIstMidnight(now = new Date()) {
  const istNow = toIstDateTime(now);
  return istNow.plus({ days: 1 }).startOf('day').toUTC().toJSDate();
}

/**
 * Compares two HH:mm strings. Returns -1 if a < b, 0 if equal, 1 if a > b.
 *
 * @param {string} timeA
 * @param {string} timeB
 * @returns {-1 | 0 | 1}
 */
export function compareTimeStrings(timeA, timeB) {
  if (!isValidTimeString(timeA) || !isValidTimeString(timeB)) {
    throw new Error('Invalid time string; expected HH:mm');
  }

  if (timeA < timeB) return -1;
  if (timeA > timeB) return 1;
  return 0;
}

/**
 * Returns true if openingTime is strictly earlier than closingTime.
 *
 * @param {string} openingTime
 * @param {string} closingTime
 * @returns {boolean}
 */
export function isOpeningBeforeClosing(openingTime, closingTime) {
  return compareTimeStrings(openingTime, closingTime) === -1;
}
