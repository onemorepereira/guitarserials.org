import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Brand and format counts quoted in docs must match the code (design AC7).
 *
 * A "format rule" is one distinct brandFormat ID, which equals the number of
 * FORMAT_DESCRIPTIONS keys (formatIdParity.test.ts ties those keys to the
 * pattern files). The brand count is the number of entries in BRANDS.
 *
 * The READMEs, the package description and the OG card source may quote the
 * numbers, and must quote the right ones. Site pages compute them
 * (apps/web/src/lib/stats.ts), so an .astro file may not contain a literal
 * count at all. Files are regex-read so the npm package gets no
 * cross-workspace import.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..', '..');
const read = (p: string) => readFileSync(resolve(REPO_ROOT, p), 'utf8');

const FORMAT_ID = /[a-z][a-z0-9_]*_[a-z0-9_]+/;

function brandCount(): number {
  const src = read('apps/web/src/lib/brands.ts');
  const body = src.slice(src.indexOf('export const BRANDS'));
  return [...body.matchAll(/\bid:\s*['"][^'"]+['"]/g)].length;
}

function formatCount(): number {
  const src = read('apps/web/src/lib/formatDescriptions.ts');
  return new Set(
    [...src.matchAll(new RegExp(`^\\s+(${FORMAT_ID.source}):`, 'gm'))].map((m) => m[1]),
  ).size;
}

/** "19 makers", "19 brands", "139 format rules", "139 distinct format rules". */
const CLAIM = /\b(\d+)\s+(?:distinct\s+)?(brands|makers|format rules)\b/gi;

interface Claim {
  file: string;
  n: number;
  kind: 'brands' | 'formats';
  text: string;
}

function claims(file: string): Claim[] {
  return [...read(file).matchAll(CLAIM)].map((m) => ({
    file,
    n: parseInt(m[1] as string, 10),
    kind: /format/i.test(m[2] as string) ? 'formats' : 'brands',
    text: m[0],
  }));
}

function astroFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return astroFiles(p);
    return e.name.endsWith('.astro') ? [relative(REPO_ROOT, p)] : [];
  });
}

const DOC_FILES = [
  'README.md',
  'packages/core/README.md',
  'packages/core/package.json',
  'scripts/og-card.html',
];

describe('brand and format counts in docs match the code', () => {
  const brands = brandCount();
  const formats = formatCount();

  it('counted a plausible number of brands and formats', () => {
    expect(brands).toBeGreaterThan(15);
    expect(formats).toBeGreaterThan(100);
  });

  it('the docs quote counts at all (so the scan is not vacuous)', () => {
    const all = DOC_FILES.flatMap(claims);
    expect(all.some((c) => c.kind === 'brands')).toBe(true);
    expect(all.some((c) => c.kind === 'formats')).toBe(true);
  });

  it.each(DOC_FILES)('%s quotes the real counts', (file) => {
    const wrong = claims(file).filter((c) => c.n !== (c.kind === 'brands' ? brands : formats));
    expect(
      wrong.map((c) => c.text),
      `${file}: expected ${brands} brands/makers and ${formats} format rules`,
    ).toEqual([]);
  });

  it('the OG card "& N more" makers line adds up to the brand count', () => {
    const html = read('scripts/og-card.html');
    const m = html.match(/<div class="makers">\s*([\s\S]*?)\s*<\/div>/);
    expect(m, 'makers line not found in scripts/og-card.html').not.toBeNull();
    const parts = (m?.[1] as string).split('·').map((s) => s.trim());
    const more = (parts.pop() as string).match(/&amp;\s*(\d+)\s+more/);
    expect(more, 'makers line should end in "& N more"').not.toBeNull();
    expect(parts.length + parseInt(more?.[1] as string, 10)).toBe(brands);
  });

  it('no .astro page hard-codes a brand or format count', () => {
    const files = astroFiles(resolve(REPO_ROOT, 'apps/web/src'));
    expect(files.length).toBeGreaterThan(5);
    const literal = files.flatMap(claims).map((c) => `${c.file}: "${c.text}"`);
    expect(literal, 'use BRAND_COUNT / FORMAT_COUNT from apps/web/src/lib/stats.ts').toEqual([]);
  });
});
