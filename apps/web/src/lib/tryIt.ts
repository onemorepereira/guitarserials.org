import type { BrandFormat } from './brandGuides';

/**
 * Permalink that opens the brand page's decoder pre-filled with a format's
 * example (s = serial, b = brand id, y = listing year, m = model hint).
 */
export function tryItHref(brandSlug: string, brandId: string, format: BrandFormat): string {
  const p = new URLSearchParams();
  p.set('s', format.example);
  p.set('b', brandId);
  if (format.exampleYear) p.set('y', String(format.exampleYear));
  if (format.exampleModelHint) p.set('m', format.exampleModelHint);
  return `/brands/${brandSlug}/?${p.toString()}#decode`;
}
