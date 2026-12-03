export const KENYA_TIME_ZONE = 'Africa/Nairobi';

type DateInput = Date | string | number | null | undefined;

function asDate(value: DateInput) {
  if (value == null || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function kenyaDateParts(value: DateInput = new Date()) {
  const date = asDate(value);
  if (!date) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: KENYA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value || '';
  const year = get('year');
  const month = get('month');
  const day = get('day');
  if (!year || !month || !day) return null;
  return {
    year,
    month,
    day,
    hour: get('hour') || '00',
    minute: get('minute') || '00',
  };
}

export function kenyaYear(value: DateInput = new Date()) {
  const parts = kenyaDateParts(value);
  return parts ? Number(parts.year) : new Date().getUTCFullYear();
}

export function kenyaMonthIndex(value: DateInput = new Date()) {
  const parts = kenyaDateParts(value);
  return parts ? Number(parts.month) - 1 : 0;
}

/** YYYY-MM-DD in Africa/Nairobi. */
export function kenyaDateKey(value: DateInput) {
  const parts = kenyaDateParts(value);
  return parts ? `${parts.year}-${parts.month}-${parts.day}` : '';
}

/** YYYY-MM in Africa/Nairobi. */
export function kenyaYearMonthKey(value: DateInput) {
  const key = kenyaDateKey(value);
  return key ? key.slice(0, 7) : '';
}

/** Kenyan calendar date, day first: 03/12/2026. */
export function formatKenyaDate(value: DateInput) {
  const parts = kenyaDateParts(value);
  if (!parts) return 'N/A';
  return `${parts.day}/${parts.month}/${parts.year}`;
}

/** Kenyan date and 24-hour time: 03/12/2026 16:41. */
export function formatKenyaDateTime(value: DateInput) {
  const parts = kenyaDateParts(value);
  if (!parts) return 'N/A';
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
}

/** ISO week of the Kenya calendar date. */
export function kenyaWeekKey(value: DateInput) {
  const key = kenyaDateKey(value);
  if (!key) return '';
  const [year, month, day] = key.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}
