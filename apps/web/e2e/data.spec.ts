import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { BRAND_GUIDES } from '../src/lib/brandGuides';
import { BRANDS } from '../src/lib/brands';
import {
  formatH1,
  formatPagesFor,
  formatPath,
  formatSlug,
  qualifies,
} from '../src/lib/formatPages';
import { FORMAT_URLS } from '../src/lib/formatUrls';

const guides = BRANDS.map((b) => {
  const guide = BRAND_GUIDES[b.id];
  if (!guide) throw new Error(`no guide for ${b.id}`);
  return { brand: b, guide };
});

test.describe('Site data', () => {
  test('every guide has a metaDescription and a lastReviewed date', () => {
    for (const { guide } of guides) {
      expect(guide.metaDescription.length, guide.id).toBeGreaterThanOrEqual(70);
      expect(guide.metaDescription.length, guide.id).toBeLessThanOrEqual(160);
      expect(guide.lastReviewed, guide.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  test('related brands are known, never the brand itself, and symmetric', () => {
    const ids = new Set(BRANDS.map((b) => b.id));
    for (const b of BRANDS) {
      for (const r of b.related) {
        expect(ids.has(r), `${b.id} → ${r}`).toBe(true);
        expect(r, b.id).not.toBe(b.id);
        const other = BRANDS.find((x) => x.id === r);
        expect(other?.related, `${r} should list ${b.id}`).toContain(b.id);
      }
    }
  });

  test('every brand has its OG image', () => {
    for (const b of BRANDS) {
      const png = new URL(`../public/og/${b.slug}.png`, import.meta.url);
      expect(existsSync(png), b.slug).toBe(true);
    }
  });

  test('format slugs are unique within each brand', () => {
    for (const { guide } of guides) {
      const slugs = guide.formats.map((f) => formatSlug(f.id, guide.id));
      expect(new Set(slugs).size, guide.id).toBe(slugs.length);
    }
  });

  test('format page h1s are unique within a brand and never just a year range', () => {
    for (const { brand, guide } of guides) {
      const label = brand.seoLabel ?? brand.label;
      const h1s = formatPagesFor(guide).map((f) => formatH1(label, f));
      expect(new Set(h1s).size, guide.id).toBe(h1s.length);
      for (const h1 of h1s) {
        const name = h1.slice(label.length + 1, -' serial numbers'.length);
        expect(name, h1).not.toMatch(/^[\d\s–+-]+$/);
      }
    }
  });

  test('the format-page set equals the URL snapshot', () => {
    const built = guides.flatMap(({ guide }) =>
      formatPagesFor(guide).map((f) => formatPath(guide, f)),
    );
    expect([...built].sort()).toEqual([...FORMAT_URLS].sort());
  });

  test('every format URL answers 200 exactly when the format qualifies', async ({ request }) => {
    test.setTimeout(180_000);
    for (const { guide } of guides) {
      for (const format of guide.formats) {
        const path = formatPath(guide, format);
        const res = await request.get(path);
        expect(res.status(), path).toBe(qualifies(guide, format) ? 200 : 404);
      }
    }
  });
});
