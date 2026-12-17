import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { matchSerial } from '../src/index.js';
import { tierRank } from '../src/tierRank.js';
import type { ConfidenceTier, SerialMatch } from '../src/types.js';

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
 * Tier is compared too. Where core deliberately caps a field-evidence decode
 * at 'medium' and the scraper says 'high', the vector carries an explicit
 * field_evidence_cap exclusion (field evidence is decided per range, so no
 * blanket allowance).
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
interface Exclusion extends VectorIn {
  reason: Reason;
  note: string;
}

const fixture: Fixture = JSON.parse(
  readFileSync(resolve(here, 'fixtures/scraper-parity.json'), 'utf8'),
);
const exclusions: Exclusion[] = JSON.parse(
  readFileSync(resolve(here, 'fixtures/scraper-parity-exclusions.json'), 'utf8'),
);

const keyOf = (v: VectorIn) =>
  JSON.stringify([v.text, v.brand, v.listingYear, v.modelHint, v.todayYear]);
const excluded = new Map(exclusions.map((e) => [keyOf(e), e]));

/** Scraper IDs that core emits under a stable public name (design ADR-5). */
const FORMAT_ALIASES: Record<string, string> = { gretsch_pro_jt: 'gretsch_modern' };

/**
 * PARITY_BRAND=prs (comma-separated) narrows the agreement check to those
 * brands, so a port can be worked one brand at a time. CI never sets it.
 */
const brandFilter = process.env.PARITY_BRAND?.toLowerCase()
  .split(',')
  .map((b) => b.trim());
const inScope = (v: VectorIn) => !brandFilter || brandFilter.includes(v.brand.toLowerCase());

function decode(v: VectorIn): SerialMatch | null {
  return matchSerial(v.text, v.brand, {
    ...(v.listingYear !== null ? { listingYear: v.listingYear } : {}),
    ...(v.modelHint !== null ? { modelHint: v.modelHint } : {}),
    todayYear: v.todayYear,
  });
}

/** First difference in year / month / day / format (or null-ness); null when they agree. */
function decodeDifference(expected: VectorOut | null, actual: SerialMatch | null): string | null {
  if (expected === null && actual === null) return null;
  if (expected === null)
    return `scraper: no match; core: ${actual!.brandFormat}/${actual!.decodedYear}`;
  if (actual === null) return `scraper: ${expected.format}/${expected.year}; core: no match`;
  const got = {
    year: actual.decodedYear,
    month: actual.decodedMonth ?? null,
    day: actual.decodedDay ?? null,
    format: actual.brandFormat,
  };
  const want = { ...expected, format: FORMAT_ALIASES[expected.format] ?? expected.format };
  for (const k of ['year', 'month', 'day', 'format'] as const) {
    if (got[k] !== want[k]) return `${k}: scraper ${want[k]}, core ${got[k]}`;
  }
  return null;
}

function tierDifference(expected: VectorOut | null, actual: SerialMatch | null): string | null {
  if (!expected || !actual || actual.confidenceTier === expected.tier) return null;
  return `tier: scraper ${expected.tier}, core ${actual.confidenceTier}`;
}

const difference = (e: VectorOut | null, a: SerialMatch | null) =>
  decodeDifference(e, a) ?? tierDifference(e, a);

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
      if (!ex || ex.reason === 'field_evidence_cap') continue;
      if (difference(v.out, decode(v.in)) === null) stale.push(`${keyOf(v.in)} (${ex.reason})`);
    }
    expect(stale).toEqual([]);
  });

  it('field_evidence_cap exclusions match the decode, with a capped, lower core tier', () => {
    const bad: string[] = [];
    for (const v of fixture.vectors) {
      const ex = excluded.get(keyOf(v.in));
      if (ex?.reason !== 'field_evidence_cap') continue;
      const got = decode(v.in);
      const dd = decodeDifference(v.out, got);
      if (dd) bad.push(`${keyOf(v.in)} → ${dd}`);
      else if (
        got?.best.confidenceCap !== 'medium' ||
        !v.out ||
        tierRank(got.confidenceTier) >= tierRank(v.out.tier as ConfidenceTier)
      )
        bad.push(
          `${keyOf(v.in)} → expected a capped core tier below ${v.out?.tier}, got ${got?.confidenceTier}`,
        );
    }
    expect(bad).toEqual([]);
  });
});
