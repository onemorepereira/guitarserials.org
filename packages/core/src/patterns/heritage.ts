import { singleCandidateMatch } from '../buildMatch.js';
import { HERITAGE_DOUBLE_LETTER_BASE } from '../helpers.js';
import type { SerialMatch } from '../types.js';

export function matchHeritage(text: string, listingYear: number | null): SerialMatch | null {
  // Double letter (post-2009): A + second letter + 5 digits.
  // Capped at AP per Heritage's official dropdown; AQ–AZ are not accepted
  // until the manufacturer publishes confirmation. See
  // doc/audits/2026-04-23-source-audit.md §5.
  // Must precede the single-letter match so AA/AB/... win.
  {
    const m = text.match(/^(A[A-P])(\d{5})$/);
    if (m) {
      const decoded = HERITAGE_DOUBLE_LETTER_BASE[m[1] as string] ?? null;
      return singleCandidateMatch(m[0], decoded, 'heritage_double', listingYear);
    }
  }

  // Single letter: B-Z + 5 digits, B=1985 … Y=2008, Z=2009. Z follows the
  // heritageguitars.com list and the Heritage Owners Club chart (design ADR-4,
  // AC3); it used to be excluded here.
  {
    const m = text.match(/^([B-Z])(\d{5})$/);
    if (m) {
      const decoded = 1985 + ((m[1] as string).charCodeAt(0) - 'B'.charCodeAt(0));
      return singleCandidateMatch(m[0], decoded, 'heritage_single', listingYear);
    }
  }

  // HC prefix Custom Shop: HC1YYXXXX.
  {
    const m = text.match(/^HC1(\d{2})(\d{4})$/);
    if (m) {
      const decoded = 2000 + parseInt(m[1] as string, 10);
      return singleCandidateMatch(m[0], decoded, 'heritage_cs', listingYear, 'high');
    }
  }
  // Removed: the legacy "HC + 4-7 digits (no year)" branch previously lived
  // here. Heritage's official decoder documents only the HC1YYXXXX layout;
  // bare HC+numeric claims risked false positives on non-Heritage instruments.
  // See doc/audits/2026-04-23-source-audit.md §7.

  // Numeric: 1 + 6 digits, digits 2-3 = year (2020+).
  {
    const m = text.match(/^1(\d{6})$/);
    if (m) {
      const year2 = parseInt((m[1] as string).slice(0, 2), 10);
      return singleCandidateMatch(m[0], 2000 + year2, 'heritage_standard', listingYear);
    }
  }

  // Bare 6-digit Kalamazoo stamp — match but no year decode.
  {
    const m = text.match(/^\d{6}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'heritage_numeric_6', listingYear);
    }
  }

  return null;
}
