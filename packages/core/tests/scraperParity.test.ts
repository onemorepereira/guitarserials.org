import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { matchSerial } from '../src/index.js';
import type { SerialMatch } from '../src/types.js';

/**
 * Parity with the reverb-scrapper decoder.
 *
 * fixtures/scraper-parity.json is recorded from the scraper's own pytest
 * suite (scripts/parity/record.sh): every match_serial input its tests make,
 * with the scraper's decoded year / month / day / format / tier.
 *
 * Every vector must decode identically here, unless it is listed in
 * fixtures/scraper-parity-exclusions.json with a reason. Excluded vectors
 * must still differ — an exclusion that starts matching is stale and fails.
 *
 * Tier is compared too, except where core deliberately caps a field-evidence
 * rule at 'medium' (best.confidenceCap === 'medium').
 */

const here = dirname(fileURLToPath(import.meta.url));

interface VectorIn {
  text: string;
  brand: string;
  listingYear: number | null;
  modelHint: string | null;
  todayYear: number;
}
interface VectorOut {
  year: number | null;
  month: number | null;
  day: number | null;
  format: string;
  tier: string;
}
interface Fixture {
  scraperSha: string;
  recordedAt: string;
  vectors: { in: VectorIn; out: VectorOut | null }[];
}
type Reason =
  | 'scraper_only_guard'
  | 'unsupported_brand'
  | 'public_richer'
  | 'sourced_deviation'
  | 'field_evidence_cap';
interface Exclusion extends Omit<VectorIn, 'todayYear'> {
  reason: Reason;
  note: string;
}

const fixture: Fixture = JSON.parse(
  readFileSync(resolve(here, 'fixtures/scraper-parity.json'), 'utf8'),
);
const exclusions: Exclusion[] = JSON.parse(
  readFileSync(resolve(here, 'fixtures/scraper-parity-exclusions.json'), 'utf8'),
);

const keyOf = (v: Omit<VectorIn, 'todayYear'>) =>
  JSON.stringify([v.text, v.brand, v.listingYear, v.modelHint]);
const excluded = new Map(exclusions.map((e) => [keyOf(e), e]));

/**
 * PARITY_BRAND=prs (comma-separated) narrows the agreement check to those
 * brands, so a port can be worked one brand at a time. CI never sets it.
 */
const brandFilter = process.env.PARITY_BRAND?.toLowerCase().split(',').map((b) => b.trim());
const inScope = (v: VectorIn) => !brandFilter || brandFilter.includes(v.brand.toLowerCase());

function decode(v: VectorIn): SerialMatch | null {
  return matchSerial(v.text, v.brand, {
    ...(v.listingYear !== null ? { listingYear: v.listingYear } : {}),
    ...(v.modelHint !== null ? { modelHint: v.modelHint } : {}),
    todayYear: v.todayYear,
  });
}

/** Returns a description of the first difference, or null when they agree. */
function difference(expected: VectorOut | null, actual: SerialMatch | null): string | null {
  if (expected === null && actual === null) return null;
  if (expected === null) return `scraper: no match; core: ${actual!.brandFormat}/${actual!.decodedYear}`;
  if (actual === null) return `scraper: ${expected.format}/${expected.year}; core: no match`;
  const got = {
    year: actual.decodedYear,
    month: actual.decodedMonth ?? null,
    day: actual.decodedDay ?? null,
    format: actual.brandFormat,
  };
  for (const k of ['year', 'month', 'day', 'format'] as const) {
    if (got[k] !== expected[k]) return `${k}: scraper ${expected[k]}, core ${got[k]}`;
  }
  if (actual.confidenceTier !== expected.tier) {
    const capped = actual.best.confidenceCap === 'medium' && expected.tier === 'high';
    if (!capped) return `tier: scraper ${expected.tier}, core ${actual.confidenceTier}`;
  }
  return null;
}

describe(`scraper parity (reverb-scrapper ${fixture.scraperSha}, recorded ${fixture.recordedAt})`, () => {
  it('has a non-trivial fixture', () => {
    expect(fixture.vectors.length).toBeGreaterThan(500);
  });

  it('every exclusion names a recorded vector', () => {
    const recorded = new Set(fixture.vectors.map((v) => keyOf(v.in)));
    const orphans = exclusions.filter((e) => !recorded.has(keyOf(e)));
    expect(orphans).toEqual([]);
  });

  it('core agrees with the scraper on every non-excluded vector', () => {
    const failures: string[] = [];
    for (const v of fixture.vectors) {
      if (excluded.has(keyOf(v.in)) || !inScope(v.in)) continue;
      const diff = difference(v.out, decode(v.in));
      if (diff) failures.push(`${keyOf(v.in)} → ${diff}`);
    }
    expect(failures).toEqual([]);
  });

  it('every excluded vector still differs (no stale exclusions)', () => {
    const stale: string[] = [];
    for (const v of fixture.vectors) {
      const ex = excluded.get(keyOf(v.in));
      if (!ex) continue;
      if (difference(v.out, decode(v.in)) === null) stale.push(`${keyOf(v.in)} (${ex.reason})`);
    }
    expect(stale).toEqual([]);
  });
});
