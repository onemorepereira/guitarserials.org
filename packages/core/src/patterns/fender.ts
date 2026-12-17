import { buildMatch, fieldEvidenceMatch, singleCandidateMatch } from '../buildMatch.js';
import { isFenderAvri, isFenderMijReissue } from '../helpers.js';
import type { SerialMatch, SerialMatchCandidate } from '../types.js';

export function matchFender(
  text: string,
  listingYear: number | null,
  modelHint: string | null = null,
): SerialMatch | null {
  // US prefix: US + 6-9 digits + optional letter (YY + seq).
  // US-prefix launched in 2000, so YY plausibility gate: 00-29.
  {
    const m = text.match(/^US(\d{6,9})[A-Z]?$/);
    if (m) {
      const year2 = parseInt((m[1] as string).slice(0, 2), 10);
      if (year2 >= 0 && year2 <= 29) {
        return singleCandidateMatch(m[0], 2000 + year2, 'fender_us_prefix', listingYear, 'high');
      }
      // Format matches but YY out of plausible range — possibly a typo or
      // non-US-prefix serial wrongly entered. Match format with year null.
      return singleCandidateMatch(m[0], null, 'fender_us_prefix', listingYear, 'high');
    }
  }

  // MX prefix: MX + 8 digits + optional letter.
  // MX-prefix launched in 2009, so YY plausibility gate: 09-29.
  {
    const m = text.match(/^MX(\d{8})[A-Z]?$/);
    if (m) {
      const year2 = parseInt((m[1] as string).slice(0, 2), 10);
      if (year2 >= 9 && year2 <= 29) {
        return singleCandidateMatch(m[0], 2000 + year2, 'fender_mx', listingYear, 'high');
      }
      return singleCandidateMatch(m[0], null, 'fender_mx', listingYear, 'high');
    }
  }

  // MN prefix: MN + 5-7 digits (Mexico 1990s, Y + 4-6 seq).
  {
    const m = text.match(/^MN(\d)(\d{4,6})$/);
    if (m) {
      const yearDigit = parseInt(m[1] as string, 10);
      return singleCandidateMatch(m[0], 1990 + yearDigit, 'fender_mn', listingYear, 'high');
    }
  }

  // MZ prefix: MZ + 5-7 digits (Mexico 2000s).
  {
    const m = text.match(/^MZ(\d)(\d{4,6})$/);
    if (m) {
      const yearDigit = parseInt(m[1] as string, 10);
      return singleCandidateMatch(m[0], 2000 + yearDigit, 'fender_mz', listingYear, 'high');
    }
  }

  // LE prefix: Limited Edition runs (American Original / American
  // Professional, 2018+). The body is a rank within each LE run, not a date
  // code, so the format is claimed with no year. Matched before the
  // decade-prefix block so "LE..." doesn't leak into E. The published
  // sources describe one 1994 LE run; applying LE to every limited edition
  // rests on field evidence (8+ verified rows, scraper 36af26e0), so the
  // decode is capped at 'medium' (design: Rule inventory, cap rule).
  {
    const m = text.match(/^LE\d{4,6}$/);
    if (m) {
      return fieldEvidenceMatch(m[0], null, 'fender_le_limited_edition', listingYear);
    }
  }

  // DN prefix: DN + 5-6 digits (USA Deluxe, 1998-1999).
  {
    const m = text.match(/^DN(\d)(\d{4,5})$/);
    if (m) {
      const yearDigit = parseInt(m[1] as string, 10);
      return singleCandidateMatch(m[0], 1990 + yearDigit, 'fender_dn', listingYear, 'high');
    }
  }

  // Decade-prefix headstock serials (post-1976 USA).
  // DZ listed before Z so the specific two-letter prefix wins.
  const decadePrefixes: Array<[string, number, string]> = [
    ['DZ', 2000, 'fender_dz_prefix'],
    ['S', 1970, 'fender_s_prefix'],
    ['E', 1980, 'fender_e_prefix'],
    ['N', 1990, 'fender_n_prefix'],
    ['Z', 2000, 'fender_z_prefix'],
  ];
  for (const [prefix, baseYear, fmt] of decadePrefixes) {
    const m = text.match(new RegExp(`^${prefix}(\\d)(\\d{4,6})$`));
    if (m) {
      // Fender Japan reuses S/E vintage-style prefixes on Crafted-in-Japan
      // reissues (1997-2015) without encoding the year. When the listing
      // context says MIJ, emit a no-year candidate instead of a stale
      // 1970/1980 decode.
      if ((prefix === 'S' || prefix === 'E') && isFenderMijReissue(modelHint, listingYear)) {
        return singleCandidateMatch(m[0], null, 'fender_mij_vintage_reissue', listingYear, 'high');
      }
      const yearDigit = parseInt(m[1] as string, 10);
      return singleCandidateMatch(m[0], baseYear + yearDigit, fmt, listingYear);
    }
  }

  // V prefix: American Vintage Reissue.
  // Pre-2012: sequential number, no year encoded.
  // Mid-2012+ (AVRI II era): V + 7 digits where the first two are the
  // 2-digit year. Per Fender dealer/customer documentation and independent
  // community confirmations, V-prefix with leading digits in 12-29 decodes
  // to 2012-2029. Lengths other than 7 (older stock), or 7 digits whose
  // leading pair isn't a plausible year, fall back to no-year.
  {
    const m7 = text.match(/^V(\d{7})$/);
    if (m7) {
      const year2 = parseInt((m7[1] as string).slice(0, 2), 10);
      if (year2 >= 12 && year2 <= 29) {
        return singleCandidateMatch(
          m7[0],
          2000 + year2,
          'fender_avri_v_prefix',
          listingYear,
          'high',
        );
      }
    }
    const m = text.match(/^V(\d{4,7})$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'fender_avri_v_prefix', listingYear, 'high');
    }
  }

  // CS prefix: Fender Custom Shop.
  {
    const m = text.match(/^CS(\d{5,6})$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'fender_cs', listingYear, 'high');
    }
  }

  // VS prefix: Vintera/Vintera Special (Mexico 2020s+, YY + seq).
  // Vintera launched in 2019; plausibility gate YY 19-29.
  {
    const m = text.match(/^VS(\d{6})$/);
    if (m) {
      const year2 = parseInt((m[1] as string).slice(0, 2), 10);
      if (year2 >= 19 && year2 <= 29) {
        return singleCandidateMatch(m[0], 2000 + year2, 'fender_vs', listingYear, 'high');
      }
      return singleCandidateMatch(m[0], null, 'fender_vs', listingYear, 'high');
    }
  }

  // ICF prefix: Indonesia. Fender: "Both the "IC" and "ICF" prefixes are
  // followed by an eight-digit number, with the first two digits designating
  // the year of manufacture." Plausibility gate YY 08-29, like US/MX/JD;
  // outside it the format matches with no year.
  {
    const m = text.match(/^ICF(\d{2})(\d{6})$/);
    if (m) {
      const yy = parseInt(m[1] as string, 10);
      const year = yy >= 8 && yy <= 29 ? 2000 + yy : null;
      return singleCandidateMatch(m[0], year, 'fender_icf', listingYear);
    }
  }

  // HR prefix: Custom Shop masterbuilt.
  {
    const m = text.match(/^HR\d{5,6}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'fender_cs_masterbuilt', listingYear, 'high');
    }
  }

  // JD prefix: Japan 2011+, YY + 6-digit seq.
  // Plausibility gate YY 11-29.
  {
    const m = text.match(/^JD(\d{8})$/);
    if (m) {
      const year2 = parseInt((m[1] as string).slice(0, 2), 10);
      if (year2 >= 11 && year2 <= 29) {
        return singleCandidateMatch(m[0], 2000 + year2, 'fender_jd', listingYear, 'high');
      }
      return singleCandidateMatch(m[0], null, 'fender_jd', listingYear, 'high');
    }
  }

  // CZ prefix: Custom Shop 2000s+.
  {
    const m = text.match(/^CZ\d{5,6}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'fender_cz', listingYear, 'high');
    }
  }

  // MS prefix: Mod Shop (2021+) — MS + YY + 4-digit seq.
  // Plausibility gate YY 21-29.
  {
    const m = text.match(/^MS(\d{2})(\d{4})$/);
    if (m) {
      const year2 = parseInt(m[1] as string, 10);
      if (year2 >= 21 && year2 <= 29) {
        return singleCandidateMatch(m[0], 2000 + year2, 'fender_mod_shop', listingYear, 'high');
      }
      return singleCandidateMatch(m[0], null, 'fender_mod_shop', listingYear, 'high');
    }
  }

  // R prefix: Custom Shop Time Machine.
  {
    const m = text.match(/^R\d{5,6}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'fender_cs_time_machine', listingYear, 'high');
    }
  }

  // XN prefix: American Custom series.
  {
    const m = text.match(/^XN\d{5}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'fender_cs_american_custom', listingYear, 'high');
    }
  }

  // JV prefix (Japan Vintage, 1982–1984): JV + 5-6 digits. Made for the
  // export market starting with the 52/57/62 Strat and Tele reissues.
  {
    const m = text.match(/^JV(\d{5,6})$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'fender_japan_jv', listingYear, 'high');
    }
  }

  // SQ prefix (Squier Japan, 1983–1984): SQ + 5-6 digits. Companion to JV.
  {
    const m = text.match(/^SQ(\d{5,6})$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'fender_japan_sq', listingYear, 'high');
    }
  }

  // L-series (1963–1965): L + 5 digits. Neckplate serial; the 'L' was
  // reportedly a mistake originally intended to be a '1' for the 100k range.
  {
    const m = text.match(/^L(\d{5})$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'fender_l_series', listingYear, 'high');
    }
  }

  // AVRI bridge-plate short numeric (4-5 digits), model-gated.
  // Checked BEFORE the generic pre-1976 neckplate rule so that AVRI
  // reissue instruments get the bridge-plate tag rather than falling
  // into the bare-numeric neckplate bucket.
  if (isFenderAvri(modelHint)) {
    const m = text.match(/^\d{4,5}$/);
    if (m) {
      const cand: SerialMatchCandidate = {
        serial: m[0],
        decodedYear: null,
        brandFormat: 'fender_avri_bridge',
        sourceTag: 'bridge',
        confidenceCap: 'medium',
      };
      return buildMatch(m[0], [cand], cand, listingYear);
    }
  }

  // Fender pre-1976 neckplate serial: 6-digit (1965–1976 F-plate era) or
  // 4-5 digit (1954–1963 pre-L-series). Year ranges overlap heavily across
  // these years (Fender used pre-numbered neckplates as they came), so we
  // match the format and leave year null.
  {
    const m = text.match(/^[1-9]\d{3,5}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'fender_pre1976_neckplate', listingYear);
    }
  }

  // Ambiguous legacy 8-digit numeric (no prefix). Retained from earlier
  // implementations; most real Fender neckplate serials are 4-6 digits.
  // An 8-digit numeric under "Fender" brand is most often a US-prefix
  // serial with the 'US' dropped.
  {
    const m = text.match(/^[1-9]\d{7}$/);
    if (m) {
      return singleCandidateMatch(m[0], null, 'fender_neckplate', listingYear);
    }
  }

  return null;
}
