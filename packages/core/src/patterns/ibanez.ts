import { buildMatch, singleCandidateMatch } from '../buildMatch.js';
import type { SerialMatch, SerialMatchCandidate } from '../types.js';

/**
 * Ibanez lines and models that started after F + 6 digits ended (1996), so
 * their Fujigen serials always carry F + 7 digits. Copied from the scraper's
 * `_IBANEZ_AFTER_F6` (serial_matcher.py @ 502bd3c8). j.custom (1995)
 * overlaps, so it isn't here.
 */
const IBANEZ_AFTER_F6 = new RegExp(
  String.raw`\bprestige\b|\bgenesis\b|^azs?(?:\b|\d)|^pia(?:\b|\d)|\brgr?5\d{3}` +
    String.raw`|\brgr?(?:65[235]|662|752|762)(?!\d)|\brg[ad]r?\d` +
    // signature models from 2014 on (JBM100, M8M and KIKO100 2014 … HZK1 2025)
    String.raw`|\b(?:jake bowen|lari basilio|martin miller|tom quayle|meshuggah|josh smith|kiko loureiro` +
    String.raw`|marco sfogli|hazuki|luca mantovanelli|coy bowles)\b` +
    String.raw`|\b(?:jbm\d|lb1|mmn?\d|tqms?\d|m8m|flatv1|kiko\d|msm\d|hzk\d|lm1|cbm-?\d)`,
);

/** True when the model hint names an Ibanez line that only ever had F + 7 serials. */
export function isIbanezPost1996Line(modelHint: string | null): boolean {
  return !!modelHint && IBANEZ_AFTER_F6.test(modelHint.toLowerCase());
}

export function matchIbanez(
  text: string,
  listingYear: number | null,
  modelHint: string | null = null,
): SerialMatch | null {
  // F + 6 on a post-1996 model line is an F + 7 serial with its last digit
  // hidden (e.g. behind a tuner): F + 6 ended in 1996 (ibanezrules,
  // guitarinsite). Refuse rather than decode a 1987-1996 year.
  if (/^F\d{6}$/.test(text) && isIbanezPost1996Line(modelHint)) {
    return null;
  }

  // Pre-F Japan letter-month prefix (1975-1988).
  // Letter encodes month A=Jan..L=Dec, YY is year suffix 75-88.
  //
  // Ambiguity: when the letter is "F", the same 7-char string ALSO satisfies
  // the F-prefix-6 format (F + Y + 5-digit seq, 1987-1996). Both reads can
  // be valid — e.g. F750605 means either 1975 (F=June) or 1987 (F-prefix
  // Y=7). Build candidates for both and let listingYear tiebreak via the
  // closest-year rule. Without listingYear, letter-month wins (preserves
  // the long-standing default).
  let letterMonthCandidate: SerialMatchCandidate | null = null;
  {
    const m = text.match(/^([A-L])(\d{2})(\d{4})$/);
    if (m) {
      const monthLetter = m[1] as string;
      const month = monthLetter.charCodeAt(0) - 'A'.charCodeAt(0) + 1;
      const yy = parseInt(m[2] as string, 10);
      if (yy >= 75 && yy <= 88) {
        letterMonthCandidate = {
          serial: m[0],
          decodedYear: 1900 + yy,
          decodedMonth: month,
          decodedDay: null,
          brandFormat: 'ibanez_japan_letter_month',
          sourceTag: null,
          confidenceCap: null,
          confidenceOverride: null,
        };
      }
    }
  }

  // Japan F prefix (Fujigen).
  // F + 7 digits: YY + 5-digit seq (1997+). Tightened from F + 7-8 digits
  // to 7 only, per ibanezrules.com which documents Fujigen's switch to an
  // 8-character (F + 7 digits) format in 1997. No source supports F + 8.
  // See doc/audits/2026-04-23-source-audit.md §9.
  {
    const m = text.match(/^F(\d{7})$/);
    if (m) {
      const digits = m[1] as string;
      const year2 = parseInt(digits.slice(0, 2), 10);
      const decoded = year2 < 50 ? 2000 + year2 : 1900 + year2;
      return singleCandidateMatch(m[0], decoded, 'ibanez_japan_f', listingYear);
    }
  }
  // F + 6 digits: single-digit year (1987-1996).
  {
    const m = text.match(/^F(\d{6})$/);
    if (m) {
      const digits = m[1] as string;
      const yd = parseInt(digits[0] as string, 10);
      const decoded = yd >= 7 ? 1980 + yd : 1990 + yd;
      const fCandidate: SerialMatchCandidate = {
        serial: m[0],
        decodedYear: decoded,
        decodedMonth: null,
        decodedDay: null,
        brandFormat: 'ibanez_japan_f',
        sourceTag: null,
        confidenceCap: null,
        confidenceOverride: null,
      };
      if (letterMonthCandidate !== null) {
        const candidates = [letterMonthCandidate, fCandidate];
        const best =
          listingYear === null
            ? letterMonthCandidate
            : candidates.reduce((a, b) => {
                const ga = Math.abs((a.decodedYear ?? 9999) - listingYear);
                const gb = Math.abs((b.decodedYear ?? 9999) - listingYear);
                return ga <= gb ? a : b;
              });
        return buildMatch(m[0], candidates, best, listingYear);
      }
      return buildMatch(m[0], [fCandidate], fCandidate, listingYear);
    }
  }

  // No F-prefix match — fall back to letter-month if it matched.
  if (letterMonthCandidate !== null) {
    return buildMatch(
      letterMonthCandidate.serial,
      [letterMonthCandidate],
      letterMonthCandidate,
      listingYear,
    );
  }

  // Indonesia I + 9 digits: YY + MM + 5-digit sequence (per Ibanez Wiki
  // + ibanezrules.com). YY=16 → 2016. Valid month 01-12.
  {
    const m = text.match(/^I(\d{2})(\d{2})(\d{5})$/);
    if (m) {
      const year2 = parseInt(m[1] as string, 10);
      const month = parseInt(m[2] as string, 10);
      if (month >= 1 && month <= 12) {
        const decoded = year2 < 50 ? 2000 + year2 : 1900 + year2;
        return singleCandidateMatch(m[0], decoded, 'ibanez_indonesia', listingYear, null, {
          month,
        });
      }
    }
  }

  // Indonesia I + 7–9 digits: fall-back for lengths or month values that
  // don't match the 9-digit YYMMPPPPP layout. Matches the brand-format but
  // leaves year unknown.
  {
    const m = text.match(/^I\d{7,9}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'ibanez_indonesia', listingYear);
    }
  }

  // Kwo Hsiao Indonesia K + 9 digits: YY + MM + 5-digit seq. Same layout
  // as the I-prefix Cor-Tek format but a different Indonesian factory.
  // Example: K160600221 = June 2016, #221 (Kwo Hsiao Co., Ltd.).
  {
    const m = text.match(/^K(\d{2})(\d{2})(\d{5})$/);
    if (m) {
      const year2 = parseInt(m[1] as string, 10);
      const month = parseInt(m[2] as string, 10);
      if (month >= 1 && month <= 12) {
        const decoded = year2 < 50 ? 2000 + year2 : 1900 + year2;
        return singleCandidateMatch(
          m[0],
          decoded,
          'ibanez_indonesia_kwo_hsiao',
          listingYear,
          null,
          { month },
        );
      }
    }
  }

  // Kwo Hsiao Indonesia K + 7-9 digits: fall-back for non-9-digit variants.
  {
    const m = text.match(/^K\d{7,9}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'ibanez_indonesia_kwo_hsiao', listingYear);
    }
  }

  // Samick Korea S-prefix (1990–1995): S + Y + MM + PPPP (7 digits after S).
  // Y = last digit of year (0=1990, 1=1991, …, 5=1995). MM = 01-12.
  // Gated tightly on the Samick window because S-prefix alone is too
  // generic; outside 1990-1995 Samick stopped making Ibanez.
  {
    const m = text.match(/^S(\d)(\d{2})(\d{4})$/);
    if (m) {
      const yearDigit = parseInt(m[1] as string, 10);
      const month = parseInt(m[2] as string, 10);
      if (yearDigit <= 5 && month >= 1 && month <= 12) {
        return singleCandidateMatch(
          m[0],
          1990 + yearDigit,
          'ibanez_korea_samick',
          listingYear,
          null,
          { month },
        );
      }
    }
  }

  // World Korea (World Musical Instrument Co., Incheon) — 1999-2008.
  // Authoritative format per killerrig.com / guitarinsite.nl /
  // ibanezserialnumberlookup.com:
  //
  //   W <month-char> <year-digit> <4-digit-seq>     (7 chars total)
  //
  // month-char: 1-9 = Jan-Sept; X = Oct; Y = Nov; Z = Dec.
  // year-digit: 9 = 1999, 0 = 2000, 1 = 2001, ..., 8 = 2008.
  //
  // Previous rule expected `W \d{2} [1-9XYZ] \d{4-5}` (8-9 chars) —
  // a format not documented in any authoritative source. Verified
  // wrong against production W-serials in the reverb-scrapper sibling
  // project on 2026-05-01 (zero matches). Replaced with the correct
  // documented format.
  {
    const m = text.match(/^W([1-9XYZ])(\d)(\d{4})$/);
    if (m) {
      const monthChar = m[1] as string;
      const yearDigit = parseInt(m[2] as string, 10);
      const month =
        monthChar === 'X'
          ? 10
          : monthChar === 'Y'
            ? 11
            : monthChar === 'Z'
              ? 12
              : parseInt(monthChar, 10);
      // 9 → 1999; 0-8 → 2000-2008.
      const decoded = yearDigit === 9 ? 1999 : 2000 + yearDigit;
      return singleCandidateMatch(m[0], decoded, 'ibanez_korea_world', listingYear, null, {
        month,
      });
    }
  }

  // Cort Indonesia CP + 8 digits: YY + MM + 4-digit seq. Format mirrors
  // Cort Korea (C) but lives at a distinct factory and gets its own
  // brand_format. Must precede the Cort Korea C matchers below so "CP..."
  // can never be partially captured by a future loosened C\d{...} regex.
  {
    const m = text.match(/^CP(\d{2})(\d{2})(\d{4})$/);
    if (m) {
      const year2 = parseInt(m[1] as string, 10);
      const month = parseInt(m[2] as string, 10);
      if (month >= 1 && month <= 12) {
        const decoded = year2 < 50 ? 2000 + year2 : 1900 + year2;
        return singleCandidateMatch(m[0], decoded, 'ibanez_indonesia_cort', listingYear, null, {
          month,
        });
      }
    }
  }

  // Cort Indonesia CP + 7 digits: Y + MM + 4-digit seq (2000s).
  {
    const m = text.match(/^CP(\d)(\d{2})(\d{4})$/);
    if (m) {
      const yearDigit = parseInt(m[1] as string, 10);
      const month = parseInt(m[2] as string, 10);
      if (month >= 1 && month <= 12) {
        return singleCandidateMatch(
          m[0],
          2000 + yearDigit,
          'ibanez_indonesia_cort',
          listingYear,
          null,
          { month },
        );
      }
    }
  }

  // Cort Indonesia CP + 6-9 digits: fall-back claiming format only.
  {
    const m = text.match(/^CP\d{6,9}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'ibanez_indonesia_cort', listingYear);
    }
  }

  // Cort Korea C + 8 digits: YY + MM + 4-digit seq (per ibanezrules.com —
  // "8th digit format allows for YY, C03 is now 2003").
  {
    const m = text.match(/^C(\d{2})(\d{2})(\d{4})$/);
    if (m) {
      const year2 = parseInt(m[1] as string, 10);
      const month = parseInt(m[2] as string, 10);
      if (month >= 1 && month <= 12) {
        const decoded = year2 < 50 ? 2000 + year2 : 1900 + year2;
        return singleCandidateMatch(m[0], decoded, 'ibanez_korea', listingYear, null, { month });
      }
    }
  }

  // Cort Korea C + 7 digits: Y + MM + PPPP (1990s single-digit-year format).
  // Per ibanezrules.com, 7-digit Cort follows the Samick YMMPPPP convention.
  {
    const m = text.match(/^C(\d)(\d{2})(\d{4})$/);
    if (m) {
      const yearDigit = parseInt(m[1] as string, 10);
      const month = parseInt(m[2] as string, 10);
      if (month >= 1 && month <= 12) {
        // Year digit maps to 1990-1999 (Cort's 7-digit era was the 1990s).
        return singleCandidateMatch(m[0], 1990 + yearDigit, 'ibanez_korea', listingYear, null, {
          month,
        });
      }
    }
  }

  // Cort Korea C + 6-8 digits: fall-back for any length where the structured
  // YY/Y + MM decode didn't apply (6 digits, or an invalid month).
  {
    const m = text.match(/^C\d{6,8}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'ibanez_korea', listingYear);
    }
  }

  // Samick Indonesia SI + 7 digits: Y + MM + PPPP (Samick's Indonesian
  // plant used the same YMMPPPP convention as its Korean operation).
  {
    const m = text.match(/^SI(\d)(\d{2})(\d{4})$/);
    if (m) {
      const yearDigit = parseInt(m[1] as string, 10);
      const month = parseInt(m[2] as string, 10);
      if (month >= 1 && month <= 12) {
        // Samick Indonesia 2000s+ single-digit year maps 0-9 to 2000-2009.
        return singleCandidateMatch(
          m[0],
          2000 + yearDigit,
          'ibanez_indonesia_samick',
          listingYear,
          null,
          { month },
        );
      }
    }
  }

  // Samick Indonesia SI + 9 digits: YY + MM + PPPPP.
  {
    const m = text.match(/^SI(\d{2})(\d{2})(\d{5})$/);
    if (m) {
      const year2 = parseInt(m[1] as string, 10);
      const month = parseInt(m[2] as string, 10);
      if (month >= 1 && month <= 12) {
        const decoded = year2 < 50 ? 2000 + year2 : 1900 + year2;
        return singleCandidateMatch(m[0], decoded, 'ibanez_indonesia_samick', listingYear, null, {
          month,
        });
      }
    }
  }

  return null;
}
