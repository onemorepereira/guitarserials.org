#!/usr/bin/env node
/**
 * Regenerate the Open Graph cards from scripts/og-card.html:
 *
 *   apps/web/public/og-default.png   the site-wide card
 *   apps/web/public/og/<slug>.png    one per brand (slugs and labels are
 *                                    read from apps/web/src/lib/brands.ts)
 *
 * Each is a 1200×630 screenshot at deviceScaleFactor 1, made with
 * Playwright's Chromium. The template loads Google Fonts, so run this with a
 * network connection. Exits non-zero if any file is over 300 KB; the fix is
 * to simplify the card (e.g. its gradients), not to switch formats.
 *
 *   pnpm og:generate     (or: node scripts/generate-og.mjs)
 */
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchChromium, repoRoot } from './launch-chromium.mjs';

const MAX_BYTES = 300 * 1024;
const template = resolve(repoRoot, 'scripts', 'og-card.html');
const publicDir = resolve(repoRoot, 'apps', 'web', 'public');
const brandsSrc = resolve(repoRoot, 'apps', 'web', 'src', 'lib', 'brands.ts');

if (!existsSync(template)) {
  console.error(`Template not found: ${template}`);
  process.exit(1);
}
mkdirSync(resolve(publicDir, 'og'), { recursive: true });

/** { slug, label } per brand: each BRANDS entry's slug plus seoLabel ?? label. */
function readBrands() {
  const src = readFileSync(brandsSrc, 'utf8');
  const body = src.slice(src.indexOf('export const BRANDS'));
  const str = (block, key) => block.match(new RegExp(`\\b${key}: '([^']*)'`))?.[1];
  return body
    .split(/\n\s*\{/)
    .slice(1)
    .map((block) => ({
      slug: str(block, 'slug'),
      label: str(block, 'seoLabel') ?? str(block, 'label'),
    }))
    .filter((b) => b.slug && b.label);
}

const cards = [
  { file: 'og-default.png', query: '' },
  ...readBrands().map(({ slug, label }) => ({
    file: `og/${slug}.png`,
    query: `?${new URLSearchParams({ title: label, subtitle: 'Serial numbers, decoded.' })}`,
  })),
];

const browser = await launchChromium();
const context = await browser.newContext({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();
const tooBig = [];
for (const { file, query } of cards) {
  await page.goto(pathToFileURL(template).toString() + query, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const output = resolve(publicDir, file);
  await page.screenshot({ path: output, type: 'png' });
  const bytes = statSync(output).size;
  console.log(`Wrote ${relative(repoRoot, output)} (${Math.round(bytes / 1024)} KB)`);
  if (bytes > MAX_BYTES) tooBig.push(`${file}: ${bytes} bytes`);
}
await browser.close();

if (tooBig.length > 0) {
  console.error(`Over the ${MAX_BYTES}-byte limit:\n  ${tooBig.join('\n  ')}`);
  process.exit(1);
}
