/**
 * Declared content dates: the single source for sitemap `lastmod` values
 * (astro.config.mjs), brand-guide `lastReviewed` (brandGuides.ts) and the
 * post-build audit (scripts/audit-dist.mjs). Plain JS so the Astro config
 * and plain Node can import it.
 *
 * Bump a date by hand when that page's content changes. The audit can't tell
 * a forgotten bump, so CONTRIBUTING.md carries the reminder.
 */

/**
 * The "today" year every site-side decode uses (the interactive decoder,
 * build-time card decodes and format pages), so a card example and the same
 * serial pasted into the decoder always agree. Bump each January, together
 * with PARITY_TODAY_YEAR when the scraper-parity fixture is re-recorded.
 * siteDataYear.ts re-exports it for TS callers.
 */
export const SITE_DATA_YEAR = 2026;

/**
 * Last content change of each static page, keyed by URL path.
 * @type {Readonly<Record<string, string>>}
 */
export const PAGE_DATES = {
  '/': '2026-12-16',
  '/about/': '2026-12-16',
  '/methodology/': '2026-12-16',
};

/**
 * Last review of each brand guide, keyed by brand URL slug. Dates the brand
 * page and all of its format pages.
 * @type {Readonly<Record<string, string>>}
 */
export const LAST_REVIEWED = {
  gibson: '2026-12-16',
  'gibson-custom-shop': '2026-12-16',
  fender: '2026-12-16',
  prs: '2026-12-16',
  heritage: '2026-12-16',
  sire: '2026-12-16',
  ibanez: '2026-12-16',
  gretsch: '2026-12-16',
  rickenbacker: '2026-12-16',
  jackson: '2026-12-16',
  charvel: '2026-12-16',
  epiphone: '2026-12-16',
  squier: '2026-12-16',
  gandl: '2026-12-16',
  schecter: '2026-12-16',
  martin: '2026-12-16',
  esp: '2026-12-16',
  'music-man': '2026-12-16',
  yamaha: '2026-12-16',
};

/**
 * The declared content date for a site URL or path, or undefined when the
 * URL has none (the caller must treat that as an error, never fall back to
 * the build time).
 * @param {string} urlOrPath
 * @returns {string | undefined}
 */
export function contentDateFor(urlOrPath) {
  const path = urlOrPath.replace(/^https?:\/\/[^/]+/, '');
  if (Object.hasOwn(PAGE_DATES, path)) return PAGE_DATES[path];
  const brand = path.match(/^\/brands\/([^/]+)\//);
  if (brand && Object.hasOwn(LAST_REVIEWED, brand[1])) return LAST_REVIEWED[brand[1]];
  return undefined;
}
