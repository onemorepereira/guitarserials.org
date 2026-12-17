import { buildMatch, fieldEvidenceMatch, singleCandidateMatch } from '../buildMatch.js';
import {
  csSnapYearSingle,
  csYearFromYy,
  csYearOptions,
  isCsYearFirstModel,
  isGibsonHeritageSeriesModel,
  isGibsonHistoricReissue,
  isLesPaulClassic,
} from '../helpers.js';
import type { SerialMatch, SerialMatchCandidate } from '../types.js';

/**
 * Gibson A-series hollowbody labels, 1947-1961.
 * Label colors: white A-100 through A-18750 (Jan 12, 1955), orange
 * A-20001 onward (Jan 13, 1955), through A-36147 (final A-prefix, 1961).
 * Year boundaries from Gibson's official acoustic serialization chart.
 *
 * Lives here (not in gibson.ts) because the Memphis ES branch below keeps the
 * A-series reading for an A0NNNN label on a listing dated 1961 or earlier, on
 * both the Gibson and the Custom Shop routes; gibson.ts imports it from here.
 */
const GIBSON_A_SERIES_RANGES: Array<[number, number, number]> = [
  // [yearStart, serialStart, serialEnd]
  [1947, 100, 1304],
  [1948, 1305, 2665],
  [1949, 2666, 4413],
  [1950, 4414, 6597],
  [1951, 6598, 9419],
  [1952, 9420, 12462],
  [1953, 12463, 16101],
  [1954, 16102, 18667],
  // Jan 1955 switched white to orange label; 18668-18750 white, 20001+ orange.
  // 18751-20000 reserved / not used — matcher tolerates by skipping the gap.
  [1955, 18668, 21909],
  [1956, 21910, 25502],
  [1957, 25503, 27913],
  [1958, 27914, 30474],
  [1959, 30475, 32700],
  [1960, 32701, 35640],
  [1961, 35641, 36147],
];

export function gibsonASeriesYear(num: number): number | null {
  for (const [year, start, end] of GIBSON_A_SERIES_RANGES) {
    if (num >= start && num <= end) return year;
  }
  return null;
}

/** CS + 3-4 digits ended around here (scraper `CS_SHORT_LAST_YEAR`). */
const CS_SHORT_LAST_YEAR = 2001;

/**
 * CS + 3-4 digits on a guitar not dated 2001 or earlier: most likely a longer
 * serial with digits hidden or missed. Port of the scraper's `_is_short_cs_serial`.
 */
function isShortCsSerial(digits: string, listingYear: number | null): boolean {
  return digits.length <= 4 && (listingYear === null || listingYear > CS_SHORT_LAST_YEAR);
}

/**
 * Year of an early Custom Shop Y9NNN(N) serial (1995-1998), else null.
 *
 * The first digit is the year and the second is always 9 (Blue Book). An R7
 * or R8 reissue built in a year ending in 9 has the same shape, so this needs
 * no R-number or reissue wording in the model, and a listing year within one
 * year of 199Y that is no closer to the reissue reading. 99xxxx is left out:
 * it's 1999 under every reading. A Les Paul Classic is no R7/R8, so there the
 * listing year only has to be missing or no later than 2000.
 * Port of the scraper's `_cs_y9_year`.
 */
function csY9Year(
  text: string,
  listingYear: number | null,
  modelHint: string | null,
  todayYear: number | null,
): number | null {
  if (!/^[5-8]9\d{3,4}$/.test(text)) return null;
  if (
    modelHint &&
    /\breissue\b|\br\d\b|\bhistoric\b|\bmurphy\s*lab\b/.test(modelHint.toLowerCase())
  ) {
    return null;
  }
  const year = 1990 + parseInt(text[0] as string, 10);
  if (isLesPaulClassic(modelHint)) {
    return listingYear === null || listingYear <= 2000 ? year : null;
  }
  if (listingYear === null) return null;
  const gap = Math.abs(listingYear - year);
  if (gap > 1) return null;
  if (text[0] === '7' || text[0] === '8') {
    // R7/R8: the reissue reading is a real alternative.
    const reissueGaps = csYearOptions(9, todayYear).map((o) => Math.abs(listingYear - o));
    const reissueGap = reissueGaps.length > 0 ? Math.min(...reissueGaps) : gap;
    if (reissueGap < gap) return null;
  }
  return year;
}

/** Closest option to the listing year; the first wins a tie (Python `min`). */
function closest(options: number[], listingYear: number): number | null {
  if (options.length === 0) return null;
  return options.reduce((acc, y) =>
    Math.abs(y - listingYear) < Math.abs(acc - listingYear) ? y : acc,
  );
}

/** Artist sigils that predate the 2026-05 audits: published, 2-5 digit body, forced high. */
const ARTIST_SIGIL_PUBLISHED =
  /^(JP|JPP|AFD|VHS|JB|BG|PF|PETE|ACE|AF|ANACONDA|BGGT|BR|CR|CWE|DS|GC|JCW|JDG|JOEB|R40|RG|ROY|SL|SLASH58V|SVOS|AL)\d{2,5}$/;

/**
 * The scraper's full artist-sigil regex (502bd3c8), copied exactly. Anything
 * it accepts that the published regex above doesn't (the new sigils, the
 * ACEFRE/JOEBON long forms, and 6-digit bodies) rests on field evidence.
 */
const ARTIST_SIGIL_ALL = new RegExp(
  '^(?:(JP|JPP|AFD|VHS|JB|BG|PF|PETE|ACE(?:FRE)?|AF|ANACONDA|BGGT|BR|CR|CWE|DS' +
    '|GC|JCW|JDG|JOEB(?:ON)?|R40|RG|ROY|SL|SLASH58V|SLASH|SVOS|AL' +
    '|CME|KH|EC|JWFB|LENNON' +
    '|ZW|PROTO|GCJR|GLJR)\\d{2,6})$',
);

/**
 * Match Gibson Custom Shop serial patterns. Branch order follows the
 * scraper's `_match_gibson_custom_shop` at 502bd3c8.
 *
 * @param isCsBrand true when caller dispatched on "Gibson Custom Shop" brand;
 * controls whether the 5-6 digit historic-reissue fallback (and the R-prefix
 * and G0 branches) fire without needing a model-hint indicator.
 *
 * The scraper's final branch (8-9 digit numerics on the CS brand delegate to
 * the Gibson USA matcher) lives in matcher.ts, to keep this module free of an
 * import cycle with gibson.ts.
 */
export function matchGibsonCustomShop(
  text: string,
  listingYear: number | null,
  modelHint: string | null = null,
  isCsBrand = false,
  todayYear: number | null = null,
): SerialMatch | null {
  // Murphy Lab: CSLB<run-letter>[<seq>]. Tom Murphy's hand-aged
  // Custom Shop instruments since 2020 — letters in the body, no
  // production year encoded.
  {
    const m = text.match(/^CSLB[A-Z]\d{0,5}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'gibson_cs_murphy_lab', listingYear, 'high');
    }
  }

  // CS prefix: Gibson Custom Shop, launched 1993.
  //   3-5 digits: CSYRRR(R) — single-digit year, snap to closest decade.
  //   6 digits: ambiguous CSYRRRRR (single Y + 5-rank) vs CSYYRRRR (YY + 4-rank);
  //            emit both candidates and let the year-gap tier rule pick.
  // CS + 3-4 digits after 2001 (or undated) is most likely a longer serial
  // with digits missed, so its single-Y reading is capped at 'review'.
  {
    const m = text.match(/^CS(\d{3,6})$/);
    if (m) {
      const digits = m[1] as string;
      const serial = m[0];
      const candidates: SerialMatchCandidate[] = [];
      const cap = isShortCsSerial(digits, listingYear) ? 'review' : null;

      const ySingle = parseInt(digits[0] as string, 10);
      const yearSingle = csSnapYearSingle(ySingle, listingYear, todayYear);
      if (yearSingle !== null) {
        candidates.push({
          serial,
          decodedYear: yearSingle,
          brandFormat: 'gibson_cs',
          confidenceCap: cap,
        });
      } else if (listingYear === null) {
        candidates.push({
          serial,
          decodedYear: null,
          brandFormat: 'gibson_cs',
          confidenceCap: cap,
        });
      }

      if (digits.length >= 6) {
        const yy = parseInt(digits.slice(0, 2), 10);
        const yearDouble = csYearFromYy(yy);
        if (yearDouble !== null) {
          candidates.push({
            serial,
            decodedYear: yearDouble,
            brandFormat: 'gibson_cs_yyrrrr',
          });
        }
      }

      if (candidates.length === 0) return null;

      let best: SerialMatchCandidate;
      if (listingYear !== null && candidates.length > 1) {
        best = candidates.reduce((acc, c) => {
          const accYear = acc.decodedYear ?? 9999;
          const cYear = c.decodedYear ?? 9999;
          return Math.abs(cYear - listingYear) < Math.abs(accYear - listingYear) ? c : acc;
        });
      } else {
        best = candidates[0] as SerialMatchCandidate;
      }
      return buildMatch(serial, candidates, best, listingYear);
    }
  }

  // Collector's Choice: CC<series>A<rank>, e.g. CC34A103.
  {
    const m = text.match(/^CC\d{1,3}A\d{1,4}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'gibson_cs_collectors_choice', listingYear, 'high');
    }
  }

  // Artist / limited-edition prefixes. No year encoded. The published sigils
  // with their original 2-5 digit body keep the 'high' override; everything
  // else the scraper's widened regex accepts (ZW, PROTO, GCJR, GLJR, ACEFRE,
  // JOEBON, CME, KH, EC, JWFB, LENNON, SLASH, and 6-digit bodies) is field
  // evidence: capped at 'medium', no override.
  {
    const m = text.match(ARTIST_SIGIL_PUBLISHED);
    if (m) {
      return singleCandidateMatch(m[0], null, 'gibson_cs_artist', listingYear, 'high');
    }
    const f = text.match(ARTIST_SIGIL_ALL);
    if (f) {
      return fieldEvidenceMatch(f[0], null, 'gibson_cs_artist', listingYear);
    }
  }

  // Pete Townshend: PT + 3 digits.
  {
    const m = text.match(/^PT\d{3}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'gibson_cs_artist', listingYear, 'high');
    }
  }

  // Heritage series Flying V, Explorer and Moderne (1981-1983): batch letter
  // + 3 digits, no year. Before the A-series label path, which read A185 as
  // 1947. Letters A-K per the Blue Book (ADR-4; the scraper has A-H).
  // Blue Book + field evidence, so capped at 'medium'.
  {
    const m = text.match(/^[A-K]\d{3}$/);
    if (
      m &&
      isGibsonHeritageSeriesModel(modelHint) &&
      (listingYear === null || (listingYear >= 1980 && listingYear <= 1985))
    ) {
      return fieldEvidenceMatch(m[0], null, 'gibson_heritage', listingYear);
    }
  }

  // Memphis ES reissues (about 2013-2019): A0NNNN, one running sequence, no
  // year. Field evidence, capped. On a listing dated 1961 or earlier the
  // label is a vintage A-series number (A-7179 is a real 1950s label), so the
  // A-series table decodes it instead.
  {
    const m = text.match(/^A0(\d{4})$/);
    if (m) {
      if (listingYear !== null && listingYear <= 1961) {
        const year = gibsonASeriesYear(parseInt(m[1] as string, 10));
        return singleCandidateMatch(m[0], year, 'gibson_a_series', listingYear);
      }
      return fieldEvidenceMatch(m[0], null, 'gibson_memphis_es', listingYear);
    }
  }

  const isCs = isCsBrand || isGibsonHistoricReissue(modelHint);

  // Guitar Center's '60 Les Paul run (2000s): G0 + Y + 3-4 digit rank. Y is
  // the build year's last digit, so the decade comes from the listing year:
  // never before 2002. Field evidence, capped.
  {
    const m = text.match(/^G0(\d)(\d{3,4})$/);
    if (m && isCs) {
      let year: number | null = null;
      if (listingYear !== null) {
        const options = csYearOptions(parseInt(m[1] as string, 10), todayYear).filter(
          (y) => y >= 2002,
        );
        year = closest(options, listingYear);
      }
      return fieldEvidenceMatch(m[0], year, 'gibson_cs_g0', listingYear);
    }
  }

  // Historic ES reissues since 1995 are A-MYRRR (Gibson's guide: 2 = ES-295,
  // 3 = '63 ES-335, 4 = ES-330, 5 = ES-345). The same numbers are vintage
  // A-series labels, so this needs a modern listing year. No year decoded.
  {
    const m = text.match(/^A[2-5]\d{4}$/);
    if (m && listingYear !== null && listingYear >= 1995) {
      return singleCandidateMatch(m[0], null, 'gibson_cs_es_reissue', listingYear, 'high');
    }
  }

  // ES reissue F-hole labels: A8YRRRR / A9YRRRR.
  {
    const m = text.match(/^A[89]\d{4,5}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'gibson_cs_es_reissue', listingYear, 'high');
    }
  }

  // R-prefixed Historic Reissue: literal "R" + MYRRRR(R), the bare MYRRR(R)
  // layout below with 4-5 digit ranks (e.g. R860062 = R8, 2016 build). Field
  // evidence (sources say R is not stamped), capped.
  {
    const m = text.match(/^R(\d)(\d)(\d{4,5})$/);
    if (m && isCs) {
      const modelDigit = parseInt(m[1] as string, 10);
      const yearDigit = parseInt(m[2] as string, 10);
      const isRSeries = [0, 4, 7, 8, 9].includes(modelDigit);
      if (isRSeries && listingYear !== null) {
        const best = closest(csYearOptions(yearDigit, todayYear), listingYear);
        if (best !== null) {
          return fieldEvidenceMatch(m[0], best, 'gibson_cs_historic', listingYear);
        }
      }
      return fieldEvidenceMatch(m[0], null, 'gibson_cs_historic', listingYear);
    }
  }

  // Historic Reissue: 5-6 digit pure numeric. Gated on CS-brand or model hint.
  // Format MYRRR or MYRRRR where:
  //   M = model-year digit (0=R0/1960, 4=R4/1954, 7=R7/1957, 8=R8/1958, 9=R9/1959)
  //   Y = last digit of build year
  //   RRR or RRRR = production rank
  // Two field-evidence readings of the same shape are tried first: the early
  // CS Y9NNN(N) (1995-1998) and the SG/Firebird/LP Custom year-first Y0NNNN.
  {
    const m = text.match(/^(\d)(\d)(\d{3,4})$/);
    if (m && isCs) {
      const y9 = csY9Year(text, listingYear, modelHint, todayYear);
      if (y9 !== null) {
        return fieldEvidenceMatch(m[0], y9, 'gibson_cs_y9', listingYear);
      }
      if (/^[1-6]0\d{4}$/.test(text) && isCsYearFirstModel(modelHint)) {
        // A listing often stores a range's first year ("2019 - Present"), so a
        // build before the listing year counts double.
        let year: number | null = null;
        if (listingYear !== null) {
          const options = csYearOptions(parseInt(text[0] as string, 10), todayYear);
          const cost = (y: number) => (y >= listingYear ? y - listingYear : 2 * (listingYear - y));
          year =
            options.length === 0
              ? null
              : options.reduce((acc, y) => (cost(y) < cost(acc) ? y : acc));
        }
        // The decade is a guess, so a wide gap asks for review instead of
        // rejecting (a 'review' override needs no field cap).
        if (year !== null && listingYear !== null && Math.abs(year - listingYear) > 5) {
          return singleCandidateMatch(m[0], year, 'gibson_cs_year_first', listingYear, 'review');
        }
        return fieldEvidenceMatch(m[0], year, 'gibson_cs_year_first', listingYear);
      }
      const modelDigit = parseInt(m[1] as string, 10);
      const yearDigit = parseInt(m[2] as string, 10);
      const isRSeries = [0, 4, 7, 8, 9].includes(modelDigit);
      if (isRSeries && listingYear !== null) {
        const best = closest(csYearOptions(yearDigit, todayYear), listingYear);
        if (best !== null) {
          return singleCandidateMatch(m[0], best, 'gibson_cs_historic', listingYear);
        }
      }
      return singleCandidateMatch(m[0], null, 'gibson_cs_historic', listingYear);
    }
  }

  return null;
}
