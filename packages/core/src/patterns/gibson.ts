import { buildMatch, dayOfYearToMonthDay, singleCandidateMatch } from '../buildMatch.js';
import {
  isCarvedTop,
  isGibsonHeritageSeriesModel,
  isGibsonStudentLine,
  isLesPaulClassic,
} from '../helpers.js';
import type { SerialMatch, SerialMatchCandidate } from '../types.js';
import { gibsonASeriesYear, matchGibsonCustomShop } from './gibsonCustomShop.js';

/**
 * Match Gibson 8-digit and 9-digit serial numbers.
 *
 * Eras:
 *  - 1977-2005: 8-digit YDDDYRRR (pos 1+5 = year, 2-4 = day of year)
 *  - 2005-2014: 9-digit YDDDYBRRR
 *  - 2014-mid 2019: 9-digit YYNNNNNNN
 *  - mid 2019+: 9-digit YDDDYBRRR
 *
 * Plus earlier eras handled below: pre-1961 4-digit Junior/Special,
 * 1947-1961 A-series hollowbody (A-prefix labels), 1952-1961 FON
 * letter-prefix (Q-Z, interior-stamped), 1961-1975 die-stamped
 * peghead serials, 1975-1977 decal.
 */

/**
 * Gibson Factory Order Number (FON) letter-prefix chart, 1952-1961.
 * Letters run backwards through the alphabet as Gibson added prefixes each year.
 * FONs are ink-stamped INSIDE the instrument (not on the headstock).
 */
const GIBSON_FON_LETTER_YEAR: Record<string, number> = {
  Z: 1952,
  Y: 1953,
  X: 1954,
  W: 1955,
  V: 1956,
  U: 1957,
  T: 1958,
  S: 1959,
  R: 1960,
  Q: 1961,
};

/** Gibson USA 9-digit serials began July 2005 (scraper `YDDD_YBRRR_FIRST_YEAR`). */
const YDDD_YBRRR_FIRST_YEAR = 2005;

/** 9-digit YDDDYBRRR years run 2005..today. Port of `_is_plausible_yddd_ybrrr_year`. */
function isPlausibleYdddYbrrrYear(year: number, todayYear: number | null): boolean {
  const today = todayYear ?? new Date().getFullYear();
  return year >= YDDD_YBRRR_FIRST_YEAR && year <= today;
}

/** Memphis kept 8-digit serials until the scraper's data cut-off (`GIBSON_MEMPHIS_LAST_YEAR`). */
const GIBSON_MEMPHIS_LAST_YEAR = 2019;

/** Bozeman acoustics (scraper `_GIBSON_ACOUSTIC_MODELS`). */
const GIBSON_ACOUSTIC_MODELS =
  /\bs?j-? ?\d{2,3}e?\b|\bhummingbird\b|\bdove\b|\bsongwriter\b|\bl-? ?00\b|\bg-? ?45\b|\bacoustic\b/;

/**
 * False for an eight-digit YDDDYRRR that decodes after 2005 on a guitar whose
 * factory no longer used eight digits, usually a nine-digit serial with a
 * digit missed. Gibson USA moved to nine in July 2005. Memphis (sixth digit 7,
 * to 2019), carved tops and Bozeman acoustics kept eight.
 * Port of `_is_gibson_eight_digit_valid`.
 */
function isGibsonEightDigitValid(
  serial: string,
  decodedYear: number,
  modelHint: string | null,
): boolean {
  if (decodedYear <= YDDD_YBRRR_FIRST_YEAR) return true;
  if (serial[5] === '7' && decodedYear <= GIBSON_MEMPHIS_LAST_YEAR) return true;
  return (
    isCarvedTop(modelHint) || (!!modelHint && GIBSON_ACOUSTIC_MODELS.test(modelHint.toLowerCase()))
  );
}

/**
 * Year of a 2DDDYRRR carved top: 200Y or 202Y, never after today. The listing
 * year picks; without one, null while both are possible. Port of `_carved_top_year`.
 */
function carvedTopYear(
  y: number,
  listingYear: number | null,
  todayYear: number | null,
): number | null {
  const today = todayYear ?? new Date().getFullYear();
  const options = [2000 + y, 2020 + y].filter((o) => o <= today);
  if (options.length === 1) return options[0] as number;
  if (listingYear === null || options.length === 0) return null;
  return options.reduce((acc, o) =>
    Math.abs(o - listingYear) < Math.abs(acc - listingYear) ? o : acc,
  );
}

export function matchGibson(
  text: string,
  listingYear: number | null,
  modelHint: string | null = null,
  todayYear: number | null = null,
): SerialMatch | null {
  // Les Paul Classic reissue-style ink-stamped serials (evaluated before CS
  // historic, which otherwise claims 5-6 digit numerics). Both eras are tried
  // regardless of listing year; when both match (e.g. "004811" reads as
  // Y=0/1990 or YY=00/2000) the listing year picks the closer one, and with
  // no listing year the 2000-2014 reading wins. The 1989-1999 year digit
  // rests on field evidence (Blue Book names the stamp, not the digit), so
  // that candidate is capped at 'medium'.
  if (isLesPaulClassic(modelHint)) {
    const candidates: SerialMatchCandidate[] = [];

    // 1989-1999: 4-6 digit YRRR(R)(R), Y = last digit of the year
    // (9 → 1999, or 1989 on a 1989 listing).
    const m1 = text.match(/^(\d)(\d{3,5})$/);
    if (m1) {
      const y = parseInt(m1[1] as string, 10);
      const year = y === 9 ? (listingYear === 1989 ? 1989 : 1999) : 1990 + y;
      candidates.push({
        serial: m1[0],
        decodedYear: year,
        brandFormat: 'gibson_lp_classic_1989_1999',
        confidenceCap: 'medium',
      });
    }

    // 2000-2014: 6-digit YYRRRR, YY = last 2 digits of the year (00-14).
    const m2 = text.match(/^(\d{2})(\d{4})$/);
    if (m2) {
      const yy = parseInt(m2[1] as string, 10);
      if (yy >= 0 && yy <= 14) {
        candidates.push({
          serial: m2[0],
          decodedYear: 2000 + yy,
          brandFormat: 'gibson_lp_classic_2000_2014',
        });
      }
    }

    if (candidates.length > 0) {
      let best: SerialMatchCandidate;
      if (listingYear !== null && candidates.length > 1) {
        best = candidates.reduce((acc, c) => {
          const accYear = acc.decodedYear ?? 9999;
          const cYear = c.decodedYear ?? 9999;
          return Math.abs(cYear - listingYear) < Math.abs(accYear - listingYear) ? c : acc;
        });
      } else {
        best =
          candidates.find((c) => c.brandFormat === 'gibson_lp_classic_2000_2014') ??
          (candidates[0] as SerialMatchCandidate);
      }
      return buildMatch(text, candidates, best, listingYear);
    }
  }

  // Try CS / artist prefixes — sellers often list CS guitars as just "Gibson".
  // isCsBrand stays false: plain Gibson has no implicit CS authority; the 5-6
  // digit historic fallback is gated on the model hint. This also emits the
  // Heritage-series, Memphis ES and short-CS rules on the Gibson route, as the
  // scraper's _match_gibson does.
  const csMatch = matchGibsonCustomShop(text, listingYear, modelHint, false, todayYear);
  if (csMatch) return csMatch;

  // 1975-1977 Gibson USA 8-digit decals.
  {
    const yearMap: Record<string, number> = { '99': 1975, '00': 1976, '06': 1977 };
    const m = text.match(/^(99|00|06)(\d{6})$/);
    if (m && listingYear !== null && listingYear >= 1973 && listingYear <= 1979) {
      return singleCandidateMatch(
        m[0],
        yearMap[m[1] as string] as number,
        'gibson_1975_1977',
        listingYear,
      );
    }
  }

  // 1994 Centennial: "94" + 6 digits, sequential (no day-of-year encoding).
  // Blue Book: "Every serial number started with 94 followed by six digits";
  // guitarhq: "In 1994 only, the Nashville Gibson factory numbered all
  // instruments with a 94xxxxxx style number" (ADR-4). No listing-year gate:
  // a "94" YDDDYRRR would need day 4xx, which is never valid. A far listing
  // year still drops the match to review/rejected through the tier rule.
  {
    const m = text.match(/^94\d{6}$/);
    if (m) {
      return singleCandidateMatch(m[0], 1994, 'gibson_1994_centennial', listingYear);
    }
  }

  // A-series hollowbody label, 1947-1961. Matched before the 8-9 digit
  // numeric path so A + 3-5 digits isn't misinterpreted. A 3-digit label on a
  // Heritage-series model (Flying V / Explorer / Moderne) is a Heritage batch
  // number, never an A-series label; outside 1980-85 it decodes to nothing.
  {
    const m = text.match(/^A(\d{3,5})$/);
    if (m && !((m[1] as string).length === 3 && isGibsonHeritageSeriesModel(modelHint))) {
      const num = parseInt(m[1] as string, 10);
      const year = gibsonASeriesYear(num);
      return singleCandidateMatch(m[0], year, 'gibson_a_series', listingYear);
    }
  }

  // FON letter-prefix, 1952-1961. Interior-stamped factory order number.
  // Format: letter Q-Z + batch (3-5 digits) + optional rank (1-2 digits).
  // The letter alone pins the year; batch/rank together are 4-7 digits.
  {
    const m = text.match(/^([QRSTUVWXYZ])(\d{4,7})$/);
    if (m) {
      const letter = m[1] as string;
      const year = GIBSON_FON_LETTER_YEAR[letter] ?? null;
      return singleCandidateMatch(m[0], year, 'gibson_fon_letter', listingYear);
    }
  }

  // 8-9 digit numeric paths.
  const digitMatch = text.match(/^\d{8,9}$/);
  if (!digitMatch) {
    // Pre-1961 Junior/Special 4-digit FON (model-gated).
    if (isGibsonStudentLine(modelHint)) {
      const m = text.match(/^\d{4}$/);
      if (m) {
        const cand: SerialMatchCandidate = {
          serial: m[0],
          decodedYear: null,
          brandFormat: 'gibson_pre1961',
          sourceTag: 'stamped',
          confidenceCap: 'medium',
        };
        return buildMatch(m[0], [cand], cand, listingYear);
      }
    }
    // Pre-1977 Gibson 4-7 digit.
    const m = text.match(/^\d{4,7}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'gibson_pre1977', listingYear);
    }
    return null;
  }

  const serial = digitMatch[0];

  if (serial.length === 9) {
    const candidates: SerialMatchCandidate[] = [];

    // YDDDYBRRR: Gibson USA introduced the 9-digit form in July 2005, so the
    // year is always 20YY and must fall in 2005..today (a 1900+yy reading
    // gave 521770239 → 1957).
    const ddd = parseInt(serial.slice(1, 4), 10);
    const decodedYddd = 2000 + parseInt((serial[0] as string) + (serial[4] as string), 10);
    if (ddd >= 1 && ddd <= 366 && isPlausibleYdddYbrrrYear(decodedYddd, todayYear)) {
      const md = dayOfYearToMonthDay(decodedYddd, ddd);
      candidates.push({
        serial,
        decodedYear: decodedYddd,
        decodedMonth: md?.month ?? null,
        decodedDay: md?.day ?? null,
        brandFormat: 'gibson_yddd_ybrrr',
      });
    }

    // YYRRRRRRR: 2014–mid 2019 era only.
    const yy = parseInt(serial.slice(0, 2), 10);
    if (yy >= 14 && yy <= 19) {
      candidates.push({
        serial,
        decodedYear: 2000 + yy,
        brandFormat: 'gibson_yy_sequential',
      });
    }

    if (candidates.length === 0) return null;

    let best: SerialMatchCandidate;
    if (candidates.length === 1) {
      best = candidates[0] as SerialMatchCandidate;
    } else if (listingYear === null) {
      best = candidates[0] as SerialMatchCandidate;
    } else {
      best = candidates.reduce((acc, c) => {
        const accYear = acc.decodedYear ?? 9999;
        const cYear = c.decodedYear ?? 9999;
        return Math.abs(cYear - listingYear) < Math.abs(accYear - listingYear) ? c : acc;
      });
    }
    return buildMatch(serial, candidates, best, listingYear);
  }

  // 8-digit YDDDYRRR
  const year2 = parseInt((serial[0] as string) + (serial[4] as string), 10);
  const dayOfYear = parseInt(serial.slice(1, 4), 10);
  if (dayOfYear < 1 || dayOfYear > 366) return null;

  // Carved/arched tops start with 2 instead of 0 from 2000: 2DDDYRRR is 200Y
  // or 202Y (never after today); the listing year picks between them.
  if (serial[0] === '2' && isCarvedTop(modelHint)) {
    const carvedYear = carvedTopYear(parseInt(serial[4] as string, 10), listingYear, todayYear);
    const md = carvedYear !== null ? dayOfYearToMonthDay(carvedYear, dayOfYear) : null;
    return singleCandidateMatch(
      serial,
      carvedYear,
      'gibson_carved_top',
      listingYear,
      null,
      md ? { month: md.month, day: md.day } : null,
    );
  }

  const decodedYear = year2 < 40 ? 2000 + year2 : 1900 + year2;
  // After mid-2005 only Memphis, carved tops and Bozeman acoustics kept
  // eight digits; anything else is a nine-digit serial with a digit missed.
  if (!isGibsonEightDigitValid(serial, decodedYear, modelHint)) return null;
  const md = dayOfYearToMonthDay(decodedYear, dayOfYear);
  return singleCandidateMatch(
    serial,
    decodedYear,
    'gibson_yddd_yrrr',
    listingYear,
    null,
    md ? { month: md.month, day: md.day } : null,
  );
}
