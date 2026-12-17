export interface BrandMeta {
  /** Normalized brand id passed to @guitarserials/core. */
  id: string;
  /** URL-safe slug (no spaces). */
  slug: string;
  /** Human display label. */
  label: string;
  /**
   * Shorter label for titles, h1s and image alt text when `label` is too
   * long for a 60-character title (e.g. "Music Man").
   */
  seoLabel?: string;
  /** One-line blurb shown on the home page brand card. */
  blurb: string;
  /**
   * Ids of related brands (same maker, family or founder), linked from the
   * foot of the brand page. Must be symmetric: data.spec.ts checks that A
   * lists B exactly when B lists A.
   */
  related: string[];
}

/** v1 brands the decoder supports — order determines UI display order. */
export const BRANDS: BrandMeta[] = [
  {
    id: 'gibson',
    slug: 'gibson',
    label: 'Gibson',
    blurb: '8/9-digit + CS + artist runs',
    related: ['gibson custom shop', 'epiphone', 'heritage'],
  },
  {
    id: 'gibson custom shop',
    slug: 'gibson-custom-shop',
    label: 'Gibson Custom Shop',
    blurb: 'CS, historic reissues, R-series',
    related: ['gibson', 'epiphone', 'heritage'],
  },
  {
    id: 'fender',
    slug: 'fender',
    label: 'Fender',
    blurb: 'US/MX/JD + decade prefixes',
    related: ['squier', 'g&l', 'music man'],
  },
  { id: 'prs', slug: 'prs', label: 'PRS', blurb: 'Core, CE, S2, CTI Indonesia', related: [] },
  {
    id: 'heritage',
    slug: 'heritage',
    label: 'Heritage',
    blurb: 'Single/double letter + HC',
    related: ['gibson', 'gibson custom shop', 'epiphone'],
  },
  { id: 'sire', slug: 'sire', label: 'Sire', blurb: 'Gen 1 & Gen 2', related: [] },
  {
    id: 'ibanez',
    slug: 'ibanez',
    label: 'Ibanez',
    blurb: 'Fujigen F, letter-month, Korea/Indonesia',
    related: [],
  },
  {
    id: 'gretsch',
    slug: 'gretsch',
    label: 'Gretsch',
    blurb: 'Modern JT/KS factory codes, 1966-72 date-coded era',
    related: [],
  },
  {
    id: 'rickenbacker',
    slug: 'rickenbacker',
    label: 'Rickenbacker',
    blurb: 'Letter-month + year-digit (1987+)',
    related: [],
  },
  {
    id: 'jackson',
    slug: 'jackson',
    label: 'Jackson',
    blurb: 'ICJ/CYJ modern imports, MIJ Professional',
    related: ['charvel'],
  },
  {
    id: 'charvel',
    slug: 'charvel',
    label: 'Charvel',
    blurb: 'JC Japan modern, San Dimas USA 1981-86',
    related: ['jackson'],
  },
  {
    id: 'epiphone',
    slug: 'epiphone',
    label: 'Epiphone',
    blurb: 'Factory + YY + MM + seq (1993-2008); all-numeric since 2008',
    related: ['gibson', 'gibson custom shop', 'heritage'],
  },
  {
    id: 'squier',
    slug: 'squier',
    label: 'Squier',
    blurb: 'ICS/ISS/CGS/CN/CY factory prefixes + Fender-shared formats',
    related: ['fender'],
  },
  {
    id: 'g&l',
    slug: 'gandl',
    label: 'G&L',
    blurb: 'CLF YY MM (1998+), legacy G/B prefixes, Placentia China',
    related: ['fender', 'music man'],
  },
  {
    id: 'schecter',
    slug: 'schecter',
    label: 'Schecter',
    blurb: 'First two digits of YY + optional factory prefix',
    related: [],
  },
  {
    id: 'martin',
    slug: 'martin',
    label: 'Martin',
    blurb: 'Sequential since 1898; official year-end chart lookup',
    related: [],
  },
  {
    id: 'esp',
    slug: 'esp',
    label: 'ESP / LTD',
    blurb: 'E/U/I/L/W/IS/IR/IW/IX factory letter prefixes',
    related: [],
  },
  {
    id: 'music man',
    slug: 'music-man',
    label: 'Ernie Ball Music Man',
    seoLabel: 'Music Man',
    blurb: 'B-prefix, 5-digit 8xxx/9xxx; database lookup for dating',
    related: ['fender', 'g&l'],
  },
  {
    id: 'yamaha',
    slug: 'yamaha',
    label: 'Yamaha',
    blurb: 'Year and month letters (2001+), Japan and Indonesia',
    related: [],
  },
];

export function findBrand(idOrSlug: string): BrandMeta | undefined {
  return BRANDS.find((b) => b.id === idOrSlug || b.slug === idOrSlug);
}
