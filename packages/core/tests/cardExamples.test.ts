import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { matchSerial } from '../src/index.js';

/**
 * Every brand-guide card's example serial must decode to the card's own
 * format ID (design AC6). The site's build-time card decodes pass the same
 * inputs: the card's exampleYear and exampleModelHint, and a fixed today
 * year (apps/web/src/lib/siteDataYear.ts, SITE_DATA_YEAR = 2026).
 *
 * Like formatIdParity.test.ts, this regex-reads apps/web/src/lib/brandGuides.ts
 * instead of importing it, so the npm package gets no cross-workspace import.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..', '..');
const TODAY_YEAR = 2026;

interface CardExample {
  brand: string;
  id: string;
  example: string;
  exampleYear?: number;
  exampleModelHint?: string;
}

/** A single- or double-quoted string literal value (no escaped quotes inside). */
const STR = `(?:'([^']*)'|"([^"]*)")`;

function field(block: string, name: string): string | undefined {
  const m = block.match(new RegExp(`\\b${name}:\\s*${STR}`));
  return m ? (m[1] ?? m[2]) : undefined;
}

/**
 * Walk the file's `id:` keys in order. An ID without an underscore is a
 * brand guide ('gibson', 'g&l', 'gibson custom shop'); one with an underscore
 * is a format card belonging to the last brand seen. A card's fields are read
 * from the text between its `id:` and the next one.
 */
function scanCards(): CardExample[] {
  const src = readFileSync(resolve(REPO_ROOT, 'apps/web/src/lib/brandGuides.ts'), 'utf8');
  const ids = [...src.matchAll(new RegExp(`\\bid:\\s*${STR}`, 'g'))];
  const cards: CardExample[] = [];
  let brand: string | null = null;
  ids.forEach((m, i) => {
    const id = (m[1] ?? m[2]) as string;
    if (!id.includes('_')) {
      brand = id;
      return;
    }
    const block = src.slice(m.index, ids[i + 1]?.index ?? src.length);
    const example = field(block, 'example');
    if (brand === null || example === undefined) {
      throw new Error(`card ${id}: no brand or example found`);
    }
    const year = block.match(/\bexampleYear:\s*(\d{4})/);
    const hint = field(block, 'exampleModelHint');
    cards.push({
      brand,
      id,
      example,
      ...(year ? { exampleYear: parseInt(year[1] as string, 10) } : {}),
      ...(hint !== undefined ? { exampleModelHint: hint } : {}),
    });
  });
  return cards;
}

describe('brand-guide card examples decode to their own format', () => {
  const cards = scanCards();

  it('scan found a plausible number of cards', () => {
    expect(cards.length).toBeGreaterThan(100);
  });

  it.each(cards.map((c) => [c.id, c] as const))('%s', (_id, card) => {
    const r = matchSerial(card.example, card.brand, {
      todayYear: TODAY_YEAR,
      ...(card.exampleYear !== undefined ? { listingYear: card.exampleYear } : {}),
      ...(card.exampleModelHint !== undefined ? { modelHint: card.exampleModelHint } : {}),
    });
    expect(
      r?.brandFormat ?? null,
      `${card.brand} card ${card.id}: example ${card.example} decodes to ${r?.brandFormat ?? 'null'}`,
    ).toBe(card.id);
  });
});
