import type { BrandFormat, BrandGuide } from './brandGuides';
import { FORMAT_URLS } from './formatUrls';

/**
 * A format gets its own page when its own text (rule plus gotchas) is at
 * least this many words, or when its URL is already in the FORMAT_URLS
 * snapshot (published URLs never disappear silently). Design ADR-5.
 */
export const OWN_TEXT_MIN_WORDS = 40;

/**
 * Year ranges that are placeholders, not ranges ("Any", "Varies", "Rare", or
 * starting with one, like "Any (A2–A5: 1995+)"); left out of descriptions.
 */
const PLACEHOLDER_YEAR_RANGE = /^(Any|Varies|Rare|Unknown|Current)\b/;

const SITE_SUFFIX = ' — guitarserials.org';

/**
 * Format-id prefix per brand id. Every other brand's prefix is `<id>_`.
 * Format ids are `<prefix><rest>`, and the URL slug is `<rest>` with
 * underscores turned into hyphens.
 */
const FORMAT_PREFIX: Record<string, string> = {
  gibson: 'gibson_',
  'gibson custom shop': 'gibson_cs_',
  'g&l': 'gandl_',
  'music man': 'musicman_',
  esp: 'esp_',
  ltd: 'esp_',
};

/**
 * URL slug of a format within its brand. Throws, naming the id, when the id
 * doesn't carry the brand's prefix: URLs are a public contract, so the build
 * fails rather than inventing one.
 */
export function formatSlug(id: string, brandId: string): string {
  const prefix = FORMAT_PREFIX[brandId] ?? `${brandId}_`;
  let rest: string;
  if (id === prefix.slice(0, -1)) {
    // The bare id, e.g. gibson_cs → "cs".
    rest = id.slice(id.lastIndexOf('_') + 1);
  } else if (id.startsWith(prefix)) {
    rest = id.slice(prefix.length);
  } else {
    throw new Error(`formatSlug: format id "${id}" does not start with "${prefix}" (${brandId})`);
  }
  return rest.replace(/_/g, '-');
}

export function formatPath(guide: BrandGuide, format: BrandFormat): string {
  return `/brands/${guide.slug}/formats/${formatSlug(format.id, guide.id)}/`;
}

/** Word count of the format's own text: rule plus gotchas, split on whitespace. */
export function ownTextWords(format: BrandFormat): number {
  const text = [format.rule, ...(format.gotchas ?? [])].join(' ').trim();
  return text ? text.split(/\s+/).length : 0;
}

const SNAPSHOT = new Set<string>(FORMAT_URLS);

/** Whether the format has its own page (in the snapshot, or enough own text). */
export function qualifies(guide: BrandGuide, format: BrandFormat): boolean {
  return SNAPSHOT.has(formatPath(guide, format)) || ownTextWords(format) >= OWN_TEXT_MIN_WORDS;
}

/** The guide's formats that have their own page, in guide order. */
export function formatPagesFor(guide: BrandGuide): BrandFormat[] {
  return guide.formats.filter((f) => qualifies(guide, f));
}

/** Format name without a trailing parenthetical: "9-digit YDDDYBRRR (2005–…)" → "9-digit YDDDYBRRR". */
export function shortName(format: BrandFormat): string {
  return format.h1Name ?? format.name.replace(/\s*\([^()]*\)\s*$/, '');
}

/** h1 of the format page; `label` is the brand's `seoLabel ?? label`. */
export function formatH1(label: string, format: BrandFormat): string {
  return `${label} ${shortName(format)} serial numbers`;
}

/** <title>: the hand-written seoTitle or the default, plus the site suffix when it fits in 60. */
export function formatTitle(label: string, format: BrandFormat): string {
  const base = format.seoTitle ?? `${label} ${format.name} serial numbers`;
  return [...(base + SITE_SUFFIX)].length <= 60 ? base + SITE_SUFFIX : base;
}

export function formatDescription(label: string, format: BrandFormat): string {
  if (format.metaDescription) return format.metaDescription;
  const range = PLACEHOLDER_YEAR_RANGE.test(format.yearRange) ? '' : ` (${format.yearRange})`;
  return `${label} ${shortName(format)} serials${range}: how to read each digit, a worked example and sources. Decode yours free.`;
}
