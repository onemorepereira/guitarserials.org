import { expect, test } from '@playwright/test';
import { BRAND_COUNT } from '../src/lib/stats';

test.describe('SEO / social metadata', () => {
  test('home page has canonical + OG + JSON-LD', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://guitarserials.org/',
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    );

    // Home ships two JSON-LD blocks: WebSite (no SearchAction) and Organization.
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    const parsed = blocks.map((b) => JSON.parse(b));
    const types = parsed.map((p) => p['@type']);
    expect(types).toContain('WebSite');
    expect(types).toContain('Organization');
    const website = parsed.find((p) => p['@type'] === 'WebSite');
    expect(website.potentialAction).toBeUndefined();
    expect(website.url).toBe('https://guitarserials.org/');
    const org = parsed.find((p) => p['@type'] === 'Organization');
    expect(org.logo).toBe('https://guitarserials.org/icon-512.png');
    expect(org.sameAs.some((s: string) => s.includes('github.com'))).toBe(true);
  });

  test('home and 404 carry their own descriptions, with computed counts', async ({ page }) => {
    await page.goto('/');
    const home = await page.locator('meta[name="description"]').getAttribute('content');
    expect(home).toContain(`for ${BRAND_COUNT} brands`);
    await page.goto('/404/');
    const notFound = await page.locator('meta[name="description"]').getAttribute('content');
    expect(notFound).toBeTruthy();
    expect(notFound).not.toBe(home);
  });

  test('brand page has BreadcrumbList JSON-LD', async ({ page }) => {
    await page.goto('/brands/fender/');

    const ld = await page.locator('script[type="application/ld+json"]').textContent();
    const parsed = JSON.parse(ld ?? '{}');
    expect(parsed['@type']).toBe('BreadcrumbList');
    expect(parsed.itemListElement).toHaveLength(2);
    expect(parsed.itemListElement[1].name).toBe('Fender');
  });

  test('self-hosted fonts resolve to the Astro-registered families', async ({ page }) => {
    // The Fonts API registers hashed family names (e.g. "Inter-d933a152…").
    // A literal 'Inter' in the theme would silently fall back to a system
    // font, so check the computed family list starts with the hashed name.
    await page.goto('/brands/gibson/');
    const families = await page.evaluate(() => {
      const fam = (sel: string) => {
        const el = document.querySelector(sel);
        return el ? getComputedStyle(el).fontFamily : '';
      };
      return { body: fam('body'), h1: fam('h1'), code: fam('code') };
    });
    expect(families.body).toMatch(/^"?Inter-[0-9a-f]+"?,/);
    expect(families.h1).toMatch(/^"?EB Garamond-[0-9a-f]+"?,/);
    expect(families.code).toMatch(/^"?JetBrains Mono-[0-9a-f]+"?,/);
    const html = await page.content();
    expect(html).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });

  test('icons and the web manifest are linked and served', async ({ page, request }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="icon"][href="/favicon.ico"]')).toHaveAttribute(
      'sizes',
      '48x48',
    );
    await expect(page.locator('link[rel="icon"][href="/favicon.svg"]')).toHaveCount(1);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      'href',
      '/apple-touch-icon.png',
    );
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/site.webmanifest');
    for (const path of [
      '/favicon.ico',
      '/apple-touch-icon.png',
      '/icon-192.png',
      '/icon-512.png',
    ]) {
      expect((await request.get(path)).status(), path).toBe(200);
    }
    const manifest = await (await request.get('/site.webmanifest')).json();
    const srcs = manifest.icons.map((i: { src: string }) => i.src);
    expect(srcs).toEqual(expect.arrayContaining(['/icon-192.png', '/icon-512.png']));
  });

  test('find-serial stubs are noindex with no canonical', async ({ request }) => {
    const res = await request.get('/brands/fender/find-serial/');
    const html = await res.text();
    expect(html).toMatch(/<meta name="robots" content="noindex"/);
    expect(html).not.toMatch(/rel="canonical"/);
    expect(html).toMatch(/http-equiv="refresh"/);
  });

  test('format page carries a 3-level BreadcrumbList with absolute URLs', async ({ page }) => {
    await page.goto('/brands/gibson/formats/yddd-ybrrr/');
    const ld = await page.locator('script[type="application/ld+json"]').textContent();
    const parsed = JSON.parse(ld ?? '{}');
    expect(parsed['@type']).toBe('BreadcrumbList');
    expect(parsed.itemListElement.map((i: { item: string }) => i.item)).toEqual([
      'https://guitarserials.org/',
      'https://guitarserials.org/brands/gibson/',
      'https://guitarserials.org/brands/gibson/formats/yddd-ybrrr/',
    ]);
  });

  test('brand and format pages use the brand OG image with brand alt text', async ({ page }) => {
    const cases = [
      ['/brands/music-man/', 'music-man', 'Music Man'],
      ['/brands/gibson/formats/yddd-ybrrr/', 'gibson', 'Gibson'],
    ];
    for (const [path, slug, label] of cases) {
      await page.goto(path);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
        'content',
        `https://guitarserials.org/og/${slug}.png`,
      );
      await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
        'content',
        `${label} serial number decoder — guitarserials.org`,
      );
    }
  });

  test('methodology + about pages carry BreadcrumbList JSON-LD', async ({ page }) => {
    for (const path of ['/methodology/', '/about/']) {
      await page.goto(path);
      const ld = await page.locator('script[type="application/ld+json"]').textContent();
      const parsed = JSON.parse(ld ?? '{}');
      expect(parsed['@type']).toBe('BreadcrumbList');
      expect(parsed.itemListElement).toHaveLength(2);
      expect(parsed.itemListElement[0].name).toBe('Home');
    }
  });
});
