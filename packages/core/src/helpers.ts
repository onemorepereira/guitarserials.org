/**
 * Heritage single-letter year mapping: B=1985, C=1986, ..., Y=2008.
 *
 * Stops at Y per the Heritage Owners Club decoding chart (documented
 * range B=1985 through Y=2008) and Heritage's official "Date Your
 * Heritage" dropdown (which skips Z entirely and jumps from Y to AA=2010).
 * 2009 instruments carry the 1YYXXXX standard-collection format instead.
 */
export const HERITAGE_SINGLE_LETTER_BASE: Record<string, number> = (() => {
  const map: Record<string, number> = {};
  for (let c = 'B'.charCodeAt(0); c <= 'Y'.charCodeAt(0); c++) {
    map[String.fromCharCode(c)] = 1985 + (c - 'B'.charCodeAt(0));
  }
  return map;
})();

/**
 * Heritage double-letter year mapping: AA=2010, AB=2011, ..., AP=2025.
 *
 * Capped at AP per Heritage Guitars' official "Date Your Heritage" dropdown
 * (https://heritageguitars.com/pages/date-your-heritage), which enumerates
 * letters only through AP. Values beyond AP are deliberately unmapped until
 * Heritage publishes confirmation of AQ/AR/etc. See
 * doc/audits/2026-04-23-source-audit.md §5.
 */
export const HERITAGE_DOUBLE_LETTER_BASE: Record<string, number> = (() => {
  const map: Record<string, number> = {};
  for (let c = 'A'.charCodeAt(0); c <= 'P'.charCodeAt(0); c++) {
    map[`A${String.fromCharCode(c)}`] = 2010 + (c - 'A'.charCodeAt(0));
  }
  return map;
})();

/** PRS CTI letter-to-year base: A=2018. */
export const PRS_CTI_YEAR_BASE = 2018;

/**
 * True when modelHint clearly denotes a Les Paul Classic.
 * Requires both "les paul" and the whole word "classic".
 */
export function isLesPaulClassic(modelHint: string | null | undefined): boolean {
  if (!modelHint) return false;
  const m = modelHint.toLowerCase();
  return m.includes('les paul') && /\bclassic\b/.test(m);
}

/**
 * True when modelHint indicates a Gibson Custom Shop Historic Reissue.
 * Accepts "Reissue", R0/R4/R7/R8/R9, "Historic", "Murphy Lab", "Custom Shop".
 */
export function isGibsonHistoricReissue(modelHint: string | null | undefined): boolean {
  if (!modelHint) return false;
  const m = modelHint.toLowerCase();
  return (
    /\breissue\b/.test(m) ||
    /\br[04789]\b/.test(m) ||
    /\bhistoric\b/.test(m) ||
    /\bmurphy\s*lab\b/.test(m) ||
    /\bcustom\s*shop\b/.test(m)
  );
}

/**
 * Decades a Custom Shop build-year digit can mean: 199Y-202Y within 1993 (CS
 * launch) .. todayYear. Never after today: a hardcoded 2030 cap let listing
 * year 2026 snap digit 7 to 2027. A null todayYear means the current year.
 * Port of the scraper's `_cs_year_options`.
 */
export function csYearOptions(yearDigit: number, todayYear: number | null = null): number[] {
  const today = todayYear ?? new Date().getFullYear();
  return [1990 + yearDigit, 2000 + yearDigit, 2010 + yearDigit, 2020 + yearDigit].filter(
    (o) => o >= 1993 && o <= today,
  );
}

/**
 * True for Gibson's orange-label carved/arched tops, whose YDDDYRRR serials
 * start with a 2 instead of a 0 from 2000 (Gibson's guide; Blue Book). L-5S
 * and L-4A are not. Port of the scraper's `_is_gibson_carved_top`.
 */
const GIBSON_CARVED_TOP_MODELS =
  /\ble ?grande?\b|\bl-? ?[45]\b|\bsuper ?-?400\b|\bbyrdland\b|\bjohnny smith\b|\btal farlow\b|\bwes montgomery\b|\bcitation\b|\bes-? ?295\b/;

export function isCarvedTop(modelHint: string | null | undefined): boolean {
  return !!modelHint && GIBSON_CARVED_TOP_MODELS.test(modelHint.toLowerCase());
}

/**
 * True for the models in Gibson's 1981-1983 Heritage series (batch letter +
 * 3 digits): Flying V, Explorer, Moderne. Port of the scraper's
 * `_is_gibson_heritage_model`.
 */
const GIBSON_HERITAGE_MODELS = /\bflying v\b|\bexplorer\b|\bmoderne\b/;

export function isGibsonHeritageSeriesModel(modelHint: string | null | undefined): boolean {
  return !!modelHint && GIBSON_HERITAGE_MODELS.test(modelHint.toLowerCase());
}

/**
 * True when modelHint is a Custom Shop SG, Firebird or Les Paul Custom whose
 * Y0NNNN serial puts the build year's last digit first, not the reissue model.
 * '54 and '57 Les Paul Customs keep the reissue digit first, and an ES- model
 * never qualifies. The serial shape ([1-6]0NNNN) is checked by the caller.
 * Model part of the scraper's `_cs_year_first`.
 */
const CS_YEAR_FIRST_MODELS = /\bsg\b|\bfirebird\b|(?<!\bes-)\bles paul custom\b/;
const LES_PAUL_CUSTOM_5X = /(?<!\d)(?:19)?5[47]\b|\br[47]\b/;

export function isCsYearFirstModel(modelHint: string | null | undefined): boolean {
  if (!modelHint) return false;
  const m = modelHint.toLowerCase();
  if (!CS_YEAR_FIRST_MODELS.test(m)) return false;
  return /\bsg\b|\bfirebird\b/.test(m) || !LES_PAUL_CUSTOM_5X.test(m);
}

/**
 * Snap a single-digit Y (0-9) to the closest valid CS production year (1993+).
 * Returns null when listingYear is absent.
 */
export function csSnapYearSingle(
  y: number,
  listingYear: number | null,
  todayYear: number | null = null,
): number | null {
  const options = csYearOptions(y, todayYear);
  if (options.length === 0) return null;
  if (listingYear !== null) {
    return options.reduce((best, o) =>
      Math.abs(o - listingYear) < Math.abs(best - listingYear) ? o : best,
    );
  }
  // No listing year — bias to most-recent valid year ≤ todayYear.
  // Single-digit Y is genuinely ambiguous across 4 decades; production
  // volume is heavily 2020s, so most-recent is right ~70%+ of the time.
  // Mirrored from reverb-scrapper sibling project (commit 323b0b9).
  if (todayYear !== null) {
    const valid = options.filter((o) => o <= todayYear);
    if (valid.length === 0) return null;
    return Math.max(...valid);
  }
  return null;
}

/**
 * Decode a two-digit YY from a CSYYRRRR serial.
 * 93-99 → 1993-1999; 00-29 → 2000-2029; else null.
 */
export function csYearFromYy(yy: number): number | null {
  if (yy >= 93 && yy <= 99) return 1900 + yy;
  if (yy >= 0 && yy <= 29) return 2000 + yy;
  return null;
}

/**
 * True when modelHint denotes a Gibson Junior/Special student-line model.
 * Requires BOTH a body token (les paul / sg / melody maker) AND a variant
 * keyword (junior / special) — while rejecting "Special Edition", "Special Run",
 * and "Junior Brown".
 */
export function isGibsonStudentLine(modelHint: string | null | undefined): boolean {
  if (!modelHint) return false;
  const m = modelHint.toLowerCase();
  const hasModel = m.includes('les paul') || /\bsg\b/.test(m) || m.includes('melody maker');
  if (!hasModel) return false;

  const re = /\b(junior|special)\b/g;
  let match: RegExpExecArray | null = re.exec(m);
  while (match !== null) {
    const after = m.slice(match.index + match[0].length, match.index + match[0].length + 20);
    if (!/^\s+(edition|run|brown)\b/.test(after)) {
      return true;
    }
    match = re.exec(m);
  }
  return false;
}

const AVRI_MODEL_TOKENS =
  /\b(stratocaster|telecaster|strat|tele|jazzmaster|jaguar|precision|jazz|bass)\b/;

/**
 * True when modelHint is a Fender AVRI / American Vintage reissue.
 * Requires either ("vintage" + a recognized body token) OR a quoted-year token
 * like '52 / '60s.
 */
export function isFenderAvri(modelHint: string | null | undefined): boolean {
  if (!modelHint) return false;
  const m = modelHint.toLowerCase();
  if (/\bvintage\b/.test(m) && AVRI_MODEL_TOKENS.test(m)) return true;
  if (/'\d{2}s?\b/.test(m)) return true;
  return false;
}

/**
 * Fender Japan ("Crafted in Japan", MIJ) vintage reissue context detector.
 *
 * Fender Japan reissues from 1997-2015 reuse the USA vintage-style S/E
 * decade prefixes (e.g. S025075 on a 2008 ST62-US Stratocaster) but do
 * NOT encode the year. Without this gate the regular S/E decoder would
 * return "1970" / "1980" on a 2008 listing.
 *
 * Triggers on any of:
 *   - direct MIJ markers in the model_hint (MIJ, "Crafted in Japan",
 *     "Made in Japan", "Fender Japan");
 *   - MIJ model codes (ST62, TL52, JG65, JM62, JB62, PB57, etc.);
 *   - post-1997 vintage-reissue context (AVRI / "Vintage Reissue" /
 *     "Vintage '62" with listing_year >= 1997, the year the MIJ
 *     S/E scheme overlapped with USA legacy serials).
 */
const FENDER_MIJ_DIRECT = /\b(?:mij|crafted\s+in\s+japan|made\s+in\s+japan|fender\s+japan)\b/i;
const FENDER_MIJ_MODEL_CODE = /\b(?:st|tl|jg|jm|jb|pb)\d{2}[-_a-z]{0,8}\b/i;
const FENDER_VINTAGE_REISSUE =
  /\b(?:american\s+)?vintage\s+(?:reissue|'?5[0-9]|'?6[0-9])\b|\bavri\b|\breissue\b/i;

export function isFenderMijReissue(
  modelHint: string | null | undefined,
  listingYear: number | null | undefined,
): boolean {
  if (!modelHint) return false;
  if (FENDER_MIJ_DIRECT.test(modelHint)) return true;
  if (FENDER_MIJ_MODEL_CODE.test(modelHint)) return true;
  if (listingYear != null && listingYear >= 1997 && FENDER_VINTAGE_REISSUE.test(modelHint)) {
    return true;
  }
  return false;
}
