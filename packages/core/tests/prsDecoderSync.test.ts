import { describe, expect, it } from 'vitest';
import { matchSerial } from '../src/index.js';
import { isPrsSeModel } from '../src/patterns/prs.js';

/**
 * PRS rules ported from reverb-scrapper serial_matcher.py @ 502bd3c8
 * (design slice 4): S2 / Core field-evidence ranges, prs_core_6digit,
 * prs_core_7digit, prs_ctc and the S2-on-SE guard. Every case passes
 * todayYear explicitly.
 */
const T = { todayYear: 2026 } as const;
const prs = (text: string, opts: { listingYear?: number; modelHint?: string } = {}) =>
  matchSerial(text, 'prs', { ...T, ...opts });

describe('PRS S2 field-evidence ranges (2023 gap, 2024 tail, 2025, 2026)', () => {
  it.each([
    ['S2067488', 2023, 'high'], // last published 2023
    ['S2067489', 2023, 'medium'], // gap start
    ['S2071819', 2023, 'medium'], // gap end
    ['S2071820', 2024, 'high'], // first published 2024
    ['S2078569', 2024, 'high'], // last published 2024
    ['S2078570', 2024, 'medium'], // field 2024 tail
    ['S2079813', 2024, 'medium'],
    ['S2079814', 2025, 'medium'],
    ['S2086798', 2025, 'medium'],
    ['S2086799', 2026, 'medium'],
    ['S2090686', 2026, 'medium'], // highest agreed stamp
  ] as const)('%s → %i (%s)', (serial, year, tier) => {
    const r = prs(serial);
    expect(r!.brandFormat).toBe('prs_s2');
    expect(r!.decodedYear).toBe(year);
    expect(r!.confidenceTier).toBe(tier);
    expect(r!.best.confidenceCap).toBe(tier === 'medium' ? 'medium' : null);
  });

  it('past the field table → no year, published override kept', () => {
    const r = prs('S2090687');
    expect(r!.brandFormat).toBe('prs_s2');
    expect(r!.decodedYear).toBeNull();
    expect(r!.confidenceTier).toBe('high');
  });

  it('field decode has no override, so a far listing year drops to review', () => {
    const r = prs('S2070750', { listingYear: 2018, modelHint: 'S2 Custom 24' });
    expect(r!.decodedYear).toBe(2023);
    expect(r!.confidenceTier).toBe('review');
  });

  it('published S2 decode keeps its high override on a far listing year', () => {
    expect(prs('S2050000', { listingYear: 2010 })!.confidenceTier).toBe('high');
  });
});

describe('PRS S2 serial on an SE model hint is refused', () => {
  it.each(['SE Custom 24', 'se mccarty 594', 'SE', '  SE  '])('%s → null', (hint) => {
    expect(prs('S2043798', { modelHint: hint })).toBeNull();
  });

  it.each([
    'Semi-hollow S2',
    'S2 McCarty 594',
    'Custom 24 SE',
  ])('%s does not trip the guard', (hint) => {
    expect(prs('S2043798', { modelHint: hint })!.decodedYear).toBe(2020);
  });

  it('isPrsSeModel matches "SE" alone or "SE " prefix only', () => {
    expect(isPrsSeModel('SE')).toBe(true);
    expect(isPrsSeModel('SE Standard 24')).toBe(true);
    expect(isPrsSeModel('Semi-hollow')).toBe(false);
    expect(isPrsSeModel('SEHollowbody')).toBe(false);
    expect(isPrsSeModel(null)).toBe(false);
    expect(isPrsSeModel('')).toBe(false);
  });

  it('the S2-listing-only guard is not ported (scraper-only, ADR-6)', () => {
    const r = prs('S208157', { modelHint: 'S2 McCarty 594', listingYear: 2025 });
    expect(r!.brandFormat).toBe('prs_se_korea');
  });
});

describe('PRS Core Set-Neck field ranges through the bare 7-digit form', () => {
  it.each([
    ['0363798', 2023],
    ['0363799', 2023], // 2023 gap (field)
    ['0375042', 2023],
    ['0375043', 2024],
    ['0397950', 2024],
    ['0397951', 2025], // field
    ['0420775', 2025],
    ['0420776', 2026],
    ['0439118', 2026], // highest agreed stamp
  ] as const)('%s → %i, capped medium', (serial, year) => {
    const r = prs(serial);
    expect(r!.brandFormat).toBe('prs_core_7digit');
    expect(r!.decodedYear).toBe(year);
    expect(r!.confidenceTier).toBe('medium');
    expect(r!.best.confidenceCap).toBe('medium');
  });

  it('past the table → prs_core_7digit with no year', () => {
    const r = prs('0439119');
    expect(r!.brandFormat).toBe('prs_core_7digit');
    expect(r!.decodedYear).toBeNull();
    expect(r!.confidenceTier).toBe('medium');
  });

  it('bare form decodes on any listing year (tier follows the gap)', () => {
    const r = prs('0265000', { listingYear: 2015 });
    expect(r!.brandFormat).toBe('prs_core_7digit');
    expect(r!.decodedYear).toBe(2018);
    expect(r!.confidenceTier).toBe('review');
  });
});

describe('prs_core_7digit: YY 0NNNNNN', () => {
  it('YY prefix gives the year, uncapped, serial is the 7-digit sequence', () => {
    const r = prs('250403844');
    expect(r!.brandFormat).toBe('prs_core_7digit');
    expect(r!.decodedYear).toBe(2025);
    expect(r!.serial).toBe('0403844');
    expect(r!.confidenceTier).toBe('high');
    expect(r!.best.confidenceCap).toBeNull();
  });

  it('YY range is 17-29', () => {
    expect(prs('170265000')!.decodedYear).toBe(2017);
    expect(prs('290265000')!.decodedYear).toBe(2029);
    expect(prs('160265000')).toBeNull();
  });

  it('second digit must be 2-5', () => {
    expect(prs('0165202')!.brandFormat).toBe('prs_core_pre2008');
    expect(prs('0928172')!.brandFormat).toBe('prs_core_pre2008');
    expect(prs('0600000')!.brandFormat).toBe('prs_core_pre2008');
    expect(prs('0599999')!.brandFormat).toBe('prs_core_7digit');
  });

  it('not on an SE model hint', () => {
    expect(prs('0403844', { modelHint: 'SE Custom 24' })!.brandFormat).toBe('prs_core_pre2008');
  });
});

describe('prs_core: YY prefix needs the full 6-digit sequence', () => {
  it('YY + 6 digits → prs_core', () => {
    const r = prs('24397000');
    expect(r!.brandFormat).toBe('prs_core');
    expect(r!.decodedYear).toBe(2024);
  });

  it('YY + 4-5 digits is no longer read as a year', () => {
    expect(prs('081234')!.decodedYear).toBeNull();
    expect(prs('1712345')!.decodedYear).toBeNull();
    const r = prs('187123');
    expect(r!.brandFormat).toBe('prs_core_6digit');
    expect(r!.decodedYear).toBe(2012);
    expect(prs('120733')!.decodedYear).toBe(2007);
  });
});

describe('prs_core_6digit and the pre-2008 collision (design ADR-7)', () => {
  it('316000 with no listing year: best is the published 1993 reading, 2021 is a second candidate, tier review', () => {
    const r = prs('316000');
    expect(r!.brandFormat).toBe('prs_core_pre2008');
    expect(r!.decodedYear).toBe(1993);
    expect(r!.confidenceTier).toBe('review');
    expect(r!.best.confidenceCap).toBe('review');
    expect(r!.candidates.map((c) => [c.brandFormat, c.decodedYear])).toEqual([
      ['prs_core_pre2008', 1993],
      ['prs_core_6digit', 2021],
    ]);
    expect(r!.candidates[1]!.confidenceCap).toBe('medium');
  });

  it('418292 with no listing year: 1994 at review, 2025 field reading second', () => {
    const r = prs('418292');
    expect(r!.decodedYear).toBe(1994);
    expect(r!.confidenceTier).toBe('review');
    expect(r!.candidates[1]!.decodedYear).toBe(2025);
  });

  it('482300 with no listing year: field reading has no year, published reading alone at high', () => {
    const r = prs('482300');
    expect(r!.brandFormat).toBe('prs_core_pre2008');
    expect(r!.decodedYear).toBe(2004);
    expect(r!.confidenceTier).toBe('high');
    expect(r!.candidates).toHaveLength(1);
    expect(r!.best.confidenceCap).toBeNull();
  });

  it('with a listing year the closer reading wins (scraper behaviour)', () => {
    const late = prs('316000', { listingYear: 2021 });
    expect(late!.brandFormat).toBe('prs_core_6digit');
    expect(late!.decodedYear).toBe(2021);
    expect(late!.confidenceTier).toBe('medium');
    const early = prs('316000', { listingYear: 1993 });
    expect(early!.brandFormat).toBe('prs_core_pre2008');
    expect(early!.decodedYear).toBe(1993);
    expect(early!.confidenceTier).toBe('high');
  });

  it('a tie on listing-year distance goes to the sequence reading', () => {
    // 1993 and 2021 are both 14 years from 2007.
    expect(prs('316000', { listingYear: 2007 })!.brandFormat).toBe('prs_core_6digit');
  });

  it('a sequence past the table counts as the year after its end (2027)', () => {
    // 482300: 2004 published vs past-table sequence (2027). 2016 is 12 from 2004, 11 from 2027.
    const r = prs('482300', { listingYear: 2016 });
    expect(r!.brandFormat).toBe('prs_core_6digit');
    expect(r!.decodedYear).toBeNull();
    expect(prs('482300', { listingYear: 2015 })!.brandFormat).toBe('prs_core_pre2008');
  });

  it('sequence-only reading → prs_core_6digit capped medium', () => {
    const r = prs('160626', { listingYear: 2010 });
    expect(r!.brandFormat).toBe('prs_core_6digit');
    expect(r!.decodedYear).toBe(2010);
    expect(r!.confidenceTier).toBe('medium');
    const only = prs('202849');
    expect(only!.brandFormat).toBe('prs_core_6digit');
    expect(only!.decodedYear).toBe(2013);
    expect(only!.candidates).toHaveLength(1);
    expect(only!.confidenceTier).toBe('medium');
  });

  it('past the table with no pre-2008 reading → prs_core_6digit, no year', () => {
    const r = prs('499999');
    expect(r!.brandFormat).toBe('prs_core_6digit');
    expect(r!.decodedYear).toBeNull();
    expect(r!.confidenceTier).toBe('medium');
  });

  it('leading digit must be 1-4', () => {
    expect(prs('523000')!.brandFormat).toBe('prs_core_pre2008');
  });

  it('SE hint skips the sequence reading', () => {
    const r = prs('316000', { modelHint: 'SE Custom 24' });
    expect(r!.brandFormat).toBe('prs_core_pre2008');
    expect(r!.candidates).toHaveLength(1);
  });

  it('bass hint keeps the bass tables', () => {
    const r = prs('400100', { modelHint: 'PRS Bass' });
    expect(r!.brandFormat).toBe('prs_bass_bolt_on');
    expect(r!.decodedYear).toBe(1990);
  });
});

describe('pre-2008 cross-check stops at 2007', () => {
  it('a 2017 sequence with Y=7 is not a pre-2008 decode', () => {
    const r = prs('7240000');
    expect(r!.brandFormat).toBe('prs_core_pre2008');
    expect(r!.decodedYear).toBeNull();
  });
});

describe('prs_ctc (Cor-Tek China): CTC + letter + 4-6 digits, A=2017', () => {
  it.each([
    ['CTCA1234', 2017],
    ['CTCA123456', 2017],
    ['CTCF14833', 2022],
    ['CTCJ00001', 2026],
  ] as const)('%s → %i', (serial, year) => {
    const r = prs(serial);
    expect(r!.brandFormat).toBe('prs_ctc');
    expect(r!.decodedYear).toBe(year);
    // One published source: field evidence, capped at medium.
    expect(r!.confidenceTier).toBe('medium');
  });

  it('3 or 7 digits do not match', () => {
    expect(prs('CTCA123')).toBeNull();
    expect(prs('CTCA1234567')).toBeNull();
  });

  it('CTI keeps its own base (A=2018)', () => {
    expect(prs('CTIA1234')!.decodedYear).toBe(2018);
  });
});
