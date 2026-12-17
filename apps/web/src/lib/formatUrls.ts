/**
 * Frozen snapshot of every published format-page URL. Once indexed, these
 * URLs are a public contract:
 *
 * - scripts/audit-dist.mjs fails when the built format pages
 *   (dist/brands/<slug>/formats/<format>/) differ from this list, so any URL
 *   change is a deliberate edit here;
 * - a URL listed here keeps its page even if its format later falls under
 *   the own-text threshold (formatPages.ts `qualifies`);
 * - removing a format for good needs a 301 in infra/aws/lib/viewer-request.js
 *   in the same PR.
 *
 * Add the URL of every newly qualifying format here.
 */
export const FORMAT_URLS: readonly string[] = [
  '/brands/gibson/formats/yddd-yrrr/',
  '/brands/gibson/formats/yddd-ybrrr/',
  '/brands/gibson/formats/yy-sequential/',
  '/brands/gibson/formats/pre1977/',
  '/brands/gibson/formats/a-series/',
  '/brands/gibson/formats/1994-centennial/',
  '/brands/gibson/formats/carved-top/',
  '/brands/gibson/formats/memphis-es/',
  '/brands/gibson/formats/heritage/',
  '/brands/gibson/formats/fon-letter/',
  '/brands/gibson/formats/pre1961/',
  '/brands/gibson/formats/1975-1977/',
  '/brands/gibson/formats/lp-classic-1989-1999/',
  '/brands/gibson-custom-shop/formats/cs/',
  '/brands/gibson-custom-shop/formats/yyrrrr/',
  '/brands/gibson-custom-shop/formats/historic/',
  '/brands/gibson-custom-shop/formats/year-first/',
  '/brands/gibson-custom-shop/formats/y9/',
  '/brands/gibson-custom-shop/formats/g0/',
  '/brands/gibson-custom-shop/formats/artist/',
  '/brands/gibson-custom-shop/formats/es-reissue/',
  '/brands/gibson-custom-shop/formats/murphy-lab/',
  '/brands/fender/formats/mij-vintage-reissue/',
  '/brands/fender/formats/icf/',
  '/brands/fender/formats/le-limited-edition/',
  '/brands/fender/formats/avri-v-prefix/',
  '/brands/fender/formats/cs-masterbuilt/',
  '/brands/fender/formats/pre1976-neckplate/',
  '/brands/fender/formats/neckplate/',
  '/brands/fender/formats/avri-bridge/',
  '/brands/prs/formats/core-pre2008/',
  '/brands/prs/formats/core/',
  '/brands/prs/formats/core-7digit/',
  '/brands/prs/formats/core-6digit/',
  '/brands/prs/formats/s2/',
  '/brands/prs/formats/ce/',
  '/brands/prs/formats/ctc/',
  '/brands/prs/formats/se-korea/',
  '/brands/heritage/formats/single/',
  '/brands/heritage/formats/double/',
  '/brands/heritage/formats/cs/',
  '/brands/ibanez/formats/japan-letter-month/',
  '/brands/ibanez/formats/japan-f/',
  '/brands/ibanez/formats/indonesia/',
  '/brands/ibanez/formats/indonesia-kwo-hsiao/',
  '/brands/ibanez/formats/korea/',
  '/brands/ibanez/formats/korea-samick/',
  '/brands/ibanez/formats/korea-world/',
  '/brands/ibanez/formats/indonesia-samick/',
  '/brands/gretsch/formats/modern/',
  '/brands/gretsch/formats/date-coded-1966-1972/',
  '/brands/gretsch/formats/pre1966-sequential/',
  '/brands/gretsch/formats/pre1981/',
  '/brands/rickenbacker/formats/pre1961/',
  '/brands/rickenbacker/formats/1960-jk-jl/',
  '/brands/rickenbacker/formats/1961-1986/',
  '/brands/rickenbacker/formats/1996-plus/',
  '/brands/jackson/formats/modern-import/',
  '/brands/jackson/formats/mij-professional/',
  '/brands/jackson/formats/mij-1996-plus/',
  '/brands/charvel/formats/san-dimas/',
  '/brands/epiphone/formats/factory/',
  '/brands/martin/formats/sequential/',
  '/brands/esp/formats/import/',
  '/brands/esp/formats/pre2000-japan/',
  '/brands/yamaha/formats/indonesia/',
  '/brands/yamaha/formats/japan/',
];
