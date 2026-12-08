/**
 * Formatters and converters for Persian (RTL) Rowalead application
 */

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/**
 * Local calendar day key as YYYY-MM-DD (used for single-day filters).
 */
export function toLocalDateKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/**
 * Converts any Persian or Arabic digits in a string to standard Latin (0-9) digits.
 */
export function normalizeDigits(input: string): string {
  if (!input) return '';
  let result = input;
  for (let i = 0; i < 10; i++) {
    result = result.replaceAll(PERSIAN_DIGITS[i], i.toString());
    result = result.replaceAll(ARABIC_DIGITS[i], i.toString());
  }
  return result;
}

/**
 * Converts Latin numbers in a string or number to Persian digits for display.
 */
export function toPersianDigits(input: string | number): string {
  if (input === null || input === undefined) return '';
  const str = input.toString();
  return str.replace(/\d/g, (d) => PERSIAN_DIGITS[parseInt(d, 10)]);
}

/**
 * Formats a currency amount into Persian Tomans with commas.
 * e.g., 450000 -> "۴۵۰,۰۰۰ تومان"
 */
export function formatToman(amount: number): string {
  const formatted = amount.toLocaleString('en-US');
  return `${toPersianDigits(formatted)} تومان`;
}

/**
 * Normalizes and formats an Iranian mobile number (09xxxxxxxxx).
 * Uses non-breaking spaces (\u00A0) to guarantee it never wraps across lines.
 */
export function formatPhoneNumber(phone: string): string {
  const normalized = normalizeDigits(phone).replace(/\D/g, '');
  if (normalized.length === 11) {
    // 0912 345 6789 with non-breaking spaces
    const formatted = `${normalized.slice(0, 4)}\u00A0${normalized.slice(4, 7)}\u00A0${normalized.slice(7)}`;
    return toPersianDigits(formatted);
  }
  return toPersianDigits(normalized);
}

/**
 * Masks a phone number for the soft-lock rule (FR-005: 091********).
 */
export function maskPhoneNumber(phone: string): string {
  const normalized = normalizeDigits(phone).replace(/\D/g, '');
  if (normalized.length >= 4) {
    const prefix = normalized.slice(0, 4);
    return `${toPersianDigits(prefix)}********`;
  }
  return '۰۹۱********';
}

/**
 * Standard Gregorian to Jalali (Solar Hijri) Date conversion.
 */
export function gregorianToJalali(gy: number, gm: number, gd: number): [number, number, number] {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let jy: number;
  if (gy > 1600) {
    jy = 979;
    gy -= 1600;
  } else {
    jy = 0;
    gy -= 621;
  }
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) -
    80 +
    gd +
    g_d_m[gm - 1];
  jy += 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let jm: number;
  let jd: number;
  if (days < 186) {
    jm = 1 + Math.floor(days / 31);
    jd = 1 + (days % 31);
  } else {
    jm = 7 + Math.floor((days - 186) / 30);
    jd = 1 + ((days - 186) % 30);
  }
  return [jy, jm, jd];
}

const PERSIAN_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

/**
 * Formats an ISO date string or Date into Persian representation.
 * e.g., "۱۴۰۵/۰۸/۲۸" or "۲۸ آبان ۱۴۰۵"
 */
export function formatJalaliDate(
  isoDate: string | Date | null | undefined,
  options?: { includeTime?: boolean; monthName?: boolean }
): string {
  if (!isoDate) return '-';
  const d = typeof isoDate === 'string' ? new Date(isoDate) : isoDate;
  if (isNaN(d.getTime())) return '-';

  const [jy, jm, jd] = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());

  let datePart = '';
  if (options?.monthName) {
    datePart = `${toPersianDigits(jd)} ${PERSIAN_MONTH_NAMES[jm - 1]} ${toPersianDigits(jy)}`;
  } else {
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    datePart = `${toPersianDigits(jy)}/${toPersianDigits(pad(jm))}/${toPersianDigits(pad(jd))}`;
  }

  if (options?.includeTime) {
    const hours = d.getHours().toString().padStart(2, '0');
    const minutes = d.getMinutes().toString().padStart(2, '0');
    const timePart = `${toPersianDigits(hours)}:${toPersianDigits(minutes)}`;
    return `${datePart}، ساعت ${timePart}`;
  }

  return datePart;
}

/**
 * Calculates remaining minutes and seconds for a timer.
 */
export function formatRemainingSeconds(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  const mStr = m < 10 ? `0${m}` : `${m}`;
  const sStr = s < 10 ? `0${s}` : `${s}`;
  return `${toPersianDigits(mStr)}:${toPersianDigits(sStr)}`;
}
