import { singleCandidateMatch } from '../buildMatch.js';
import type { SerialMatch } from '../types.js';

// Yamaha (2001+): letters for the year's last two digits, then a month letter.
const YAMAHA_YEAR_LETTERS = 'QHIJKLMNOP'; // index = digit: Q=0, H=1 … P=9
const YAMAHA_MONTH_LETTERS = 'HIJKLMNOPXYZ'; // index + 1 = month
const YAMAHA_RE = /^([QHI1])([H-Q1])([H-PX-Z10])(?:(\d{2})(\d{4})|(\d{3})([A-Z]))$/;

/**
 * Yamaha 2001+ serials.
 *
 * - yamaha_indonesia: YY letters + month letter + 2-digit day + 4-digit unit.
 * - yamaha_japan: YY letters + month letter + 3-digit unit + factory letter.
 *
 * People typing a serial (like OCR) confuse I with 1 and O with 0, so those
 * are restored in the three letter positions (0 only in the month, where Q
 * can't be meant). The restore lives here only, not in shared normalisation.
 * Mirrors the scraper's `_match_yamaha` (reverb-scrapper 502bd3c8), and also
 * rejects dates that can't exist: a year after `todayYear` (IPX… = 2029) and
 * a day past the end of its month (HPI31… = 31 February; 29 February only in
 * leap years).
 */
export function matchYamaha(
  text: string,
  listingYear: number | null,
  todayYear: number | null,
): SerialMatch | null {
  const m = text.match(YAMAHA_RE);
  if (!m || /^\d{3}/.test(text)) return null;

  const y1 = (m[1] as string).replace('1', 'I');
  const y2 = (m[2] as string).replace('1', 'I');
  const mon = (m[3] as string).replace('1', 'I').replace('0', 'O');

  const year = 2000 + 10 * YAMAHA_YEAR_LETTERS.indexOf(y1) + YAMAHA_YEAR_LETTERS.indexOf(y2);
  if (year < 2001 || (todayYear !== null && year > todayYear)) return null;
  const month = YAMAHA_MONTH_LETTERS.indexOf(mon) + 1;

  const day = m[4] !== undefined ? parseInt(m[4], 10) : null;
  if (day !== null && (day < 1 || day > daysInMonth(year, month))) return null;

  return singleCandidateMatch(
    y1 + y2 + mon + text.slice(3),
    year,
    day !== null ? 'yamaha_indonesia' : 'yamaha_japan',
    listingYear,
    null,
    { month, day },
  );
}

function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month is the last day of this one (UTC, so no DST).
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
