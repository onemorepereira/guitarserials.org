import { describe, expect, it } from 'vitest';
import { matchSerial } from '../src/index.js';

/**
 * Every rule backed only by field evidence (design "Capped rules") is capped at
 * medium: the best candidate carries confidenceCap 'medium', and with an
 * agreeing listing year the tier is medium, never high.
 */
const T = 2026;
const capped: Array<
  [
    label: string,
    text: string,
    brand: string,
    listingYear: number | null,
    hint: string | null,
    format: string,
  ]
> = [
  ['Memphis ES A0', 'A05640', 'Gibson', 2013, null, 'gibson_memphis_es'],
  ['Heritage series', 'A185', 'Gibson', 1981, 'Flying V', 'gibson_heritage'],
  [
    'Heritage series on the CS route',
    'C001',
    'Gibson Custom Shop',
    1982,
    'Flying V Korina',
    'gibson_heritage',
  ],
  [
    'LP Classic 1989–99 digit',
    '59239',
    'Gibson',
    1995,
    'Les Paul Classic',
    'gibson_lp_classic_1989_1999',
  ],
  [
    'CS year-first',
    '601753',
    'Gibson Custom Shop',
    2016,
    'Les Paul Custom',
    'gibson_cs_year_first',
  ],
  ['CS Y9', '79585', 'Gibson Custom Shop', 1997, null, 'gibson_cs_y9'],
  ['CS G0', 'G07154', 'Gibson Custom Shop', 2007, null, 'gibson_cs_g0'],
  ['CS R-prefix historic', 'R860062', 'Gibson Custom Shop', 2016, null, 'gibson_cs_historic'],
  ['CS new artist sigil', 'KH058', 'Gibson Custom Shop', null, null, 'gibson_cs_artist'],
  ['PRS S2 field range (2025)', 'S2081574', 'PRS', 2025, 'S2 Standard 22', 'prs_s2'],
  ['PRS Core 6-digit', '316000', 'PRS', 2021, null, 'prs_core_6digit'],
  ['PRS Core 7-digit bare', '0428000', 'PRS', null, null, 'prs_core_7digit'],
  ['PRS CTC (one published source)', 'CTCF14833', 'PRS', 2022, null, 'prs_ctc'],
  ['Fender LE', 'LE05270', 'Fender', 2019, null, 'fender_le_limited_edition'],
  ['Gretsch JT month 00', 'JT25000004', 'Gretsch', null, null, 'gretsch_modern'],
];

describe('field-evidence cap', () => {
  it.each(capped)('%s (%s) is capped at medium', (_l, text, brand, listingYear, hint, format) => {
    const m = matchSerial(text, brand, {
      ...(listingYear !== null ? { listingYear } : {}),
      ...(hint !== null ? { modelHint: hint } : {}),
      todayYear: T,
    });
    expect(m?.brandFormat).toBe(format);
    expect(m?.best.confidenceCap).toBe('medium');
    expect(m?.confidenceTier).not.toBe('high');
  });

  it('published branches of the same formats keep their tier', () => {
    // Published S2 range (2019) keeps its high override.
    expect(matchSerial('S2040000', 'PRS', { todayYear: T })?.confidenceTier).toBe('high');
    // Old artist sigil with its original body width keeps high.
    expect(matchSerial('ACE12', 'Gibson Custom Shop', { todayYear: T })?.confidenceTier).toBe(
      'high',
    );
    // Gretsch JT with a real month keeps high.
    expect(matchSerial('JT19041234', 'Gretsch', { todayYear: T })?.confidenceTier).toBe('high');
  });
});
