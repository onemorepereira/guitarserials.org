import { describe, expect, it } from 'vitest';
import { matchSerial } from '../src/index.js';

/**
 * Behaviour that brand-guide cards (apps/web/src/lib/brandGuides.ts) and the
 * methodology page state in prose. Each block pins one claim, so a decoder
 * change that falsifies the wording fails here.
 */
const T = 2026;
const decode = (
  text: string,
  brand: string,
  opts: { listingYear?: number; modelHint?: string } = {},
) => matchSerial(text, brand, { todayYear: T, ...opts });

describe('PRS 6-digit serials starting 1–4: the second (sequence) reading', () => {
  it('112000 with no listing year: published 1991 at review, sequence 2006 second', () => {
    const r = decode('112000', 'prs');
    expect(r?.brandFormat).toBe('prs_core_pre2008');
    expect(r?.decodedYear).toBe(1991);
    expect(r?.confidenceTier).toBe('review');
    expect(r?.candidates[1]?.brandFormat).toBe('prs_core_6digit');
    expect(r?.candidates[1]?.decodedYear).toBe(2006);
  });

  it('is 2006–2019 for a leading 1 or 2 and 2020–2026 for a leading 3 or 4', () => {
    const span: Record<string, [number, number]> = {};
    for (let n = 100000; n < 500000; n++) {
      const r = decode(String(n), 'prs');
      const second = r?.candidates.length === 2 ? r.candidates[1]?.decodedYear : null;
      if (second === null || second === undefined) continue;
      const d = String(n)[0] as string;
      const [lo, hi] = span[d] ?? [second, second];
      span[d] = [Math.min(lo, second), Math.max(hi, second)];
    }
    expect(Math.min(span['1']![0], span['2']![0])).toBe(2006);
    expect(Math.max(span['1']![1], span['2']![1])).toBe(2019);
    expect(Math.min(span['3']![0], span['4']![0])).toBe(2020);
    expect(Math.max(span['3']![1], span['4']![1])).toBe(2026);
  });
});

describe('prs_core_6digit year range', () => {
  it('reads 2005–2007 sequences too: 100000 = 2005, 110000 = 2006', () => {
    expect(decode('100000', 'prs')?.brandFormat).toBe('prs_core_6digit');
    expect(decode('100000', 'prs')?.decodedYear).toBe(2005);
    const r = decode('110000', 'prs');
    expect(r?.brandFormat).toBe('prs_core_6digit');
    expect(r?.decodedYear).toBe(2006);
    expect(r?.confidenceTier).toBe('medium');
  });

  it('418292 on a 2025 listing = 2025', () => {
    const r = decode('418292', 'prs', { listingYear: 2025 });
    expect(r?.brandFormat).toBe('prs_core_6digit');
    expect(r?.decodedYear).toBe(2025);
  });
});

describe('prs_core_7digit year range', () => {
  it('a bare 0200001–0236147 sequence reads 2013–2016 from the set-neck table', () => {
    const m = matchSerial('0215000', 'prs', { listingYear: 2014, todayYear: 2026 });
    expect(m?.brandFormat).toBe('prs_core_7digit');
    expect(m?.decodedYear).toBe(2014);
    expect(m?.best.confidenceCap).toBe('medium');
  });
});

describe('gibson_cs_historic: when the rule claims', () => {
  it('on the Custom Shop brand it claims with no listing year or model hint', () => {
    const r = decode('991234', 'gibson custom shop');
    expect(r?.brandFormat).toBe('gibson_cs_historic');
    expect(r?.decodedYear).toBeNull();
    expect(r?.confidenceTier).toBe('high');
  });

  it('a listing year decodes the year', () => {
    expect(decode('991234', 'gibson custom shop', { listingYear: 2019 })?.decodedYear).toBe(2019);
  });

  it('on plain Gibson it needs a Historic Reissue model hint, not a listing year', () => {
    expect(decode('991234', 'gibson')?.brandFormat).not.toBe('gibson_cs_historic');
    const r = decode('991234', 'gibson', { modelHint: 'Les Paul Standard R9' });
    expect(r?.brandFormat).toBe('gibson_cs_historic');
    expect(r?.decodedYear).toBeNull();
  });
});

describe('gibson_cs_es_reissue: A2–A5 labels without a 1995+ listing', () => {
  it('on a 1995+ listing both brands read a reissue', () => {
    expect(decode('A23456', 'gibson custom shop', { listingYear: 2010 })?.brandFormat).toBe(
      'gibson_cs_es_reissue',
    );
    expect(decode('A23456', 'gibson', { listingYear: 2010 })?.brandFormat).toBe(
      'gibson_cs_es_reissue',
    );
  });

  it('the Custom Shop brand returns null', () => {
    expect(decode('A23456', 'gibson custom shop')).toBeNull();
    expect(decode('A23456', 'gibson custom shop', { listingYear: 1990 })).toBeNull();
  });

  it('plain Gibson decodes them with the A-series table', () => {
    const r = decode('A23456', 'gibson');
    expect(r?.brandFormat).toBe('gibson_a_series');
    expect(r?.decodedYear).toBe(1956);
  });
});

describe('Gretsch serials on a listing dated after 1966', () => {
  it('a 3-digit serial on a 1967–1980 listing returns null', () => {
    expect(decode('123', 'gretsch', { listingYear: 1970 })).toBeNull();
    expect(decode('123', 'gretsch')?.brandFormat).toBe('gretsch_pre1966_sequential');
  });

  it('a 4–5 digit serial on a 1967–1980 listing falls to gretsch_pre1981', () => {
    expect(decode('1234', 'gretsch', { listingYear: 1970 })?.brandFormat).toBe('gretsch_pre1981');
    expect(decode('45000', 'gretsch', { listingYear: 1975 })?.brandFormat).toBe('gretsch_pre1981');
  });

  it('a 1981 or later listing returns null', () => {
    expect(decode('1234', 'gretsch', { listingYear: 1990 })).toBeNull();
    expect(decode('45000', 'gretsch', { listingYear: 1985 })).toBeNull();
  });
});
