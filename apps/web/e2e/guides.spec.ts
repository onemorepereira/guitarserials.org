import { expect, test } from '@playwright/test';
import { BRAND_GUIDES, type BrandFormat, type Source } from '../src/lib/brandGuides';

/**
 * Brand-guide data checks (no page). Design AC3, AC4 and AC5.
 *
 * FIELD_FORMATS is the card-level list of formats whose card carries a
 * `field` source: every rule that rests on field evidence (capped at medium),
 * or that has a branch that does. A card may carry a field source for one
 * branch while its other branches stay uncapped (e.g. R-prefixed Historic
 * Reissues on gibson_cs_historic, the newer sigils on gibson_cs_artist, JT
 * month 00 on gretsch_modern).
 */
const FIELD_FORMATS = [
  'gibson_memphis_es',
  'gibson_heritage',
  'gibson_lp_classic_1989_1999',
  'gibson_cs_year_first',
  'gibson_cs_y9',
  'gibson_cs_g0',
  'gibson_cs_historic',
  'gibson_cs_artist',
  'prs_s2',
  'prs_core_6digit',
  'prs_core_7digit',
  'prs_ctc',
  'fender_le_limited_edition',
  'gretsch_modern',
].sort();

const allCards: BrandFormat[] = Object.values(BRAND_GUIDES).flatMap((g) => g.formats);
const card = (id: string): BrandFormat => {
  const found = allCards.find((f) => f.id === id);
  if (!found) throw new Error(`no brand-guide card ${id}`);
  return found;
};
const nonField = (sources: Source[] | undefined) =>
  (sources ?? []).filter((s) => s.kind !== 'field');

test.describe('Brand-guide sourcing', () => {
  test('FIELD_FORMATS equals the set of cards with a field source', () => {
    const withField = allCards
      .filter((f) => f.sources?.some((s) => s.kind === 'field'))
      .map((f) => f.id)
      .sort();
    expect(withField).toEqual(FIELD_FORMATS);
  });

  test('every field source has a date and a count (or "count not recorded"), and no URL', () => {
    const fieldSources = Object.values(BRAND_GUIDES).flatMap((g) => [
      ...g.sources.map((s) => ({ where: g.id, s })),
      ...g.formats.flatMap((f) => (f.sources ?? []).map((s) => ({ where: f.id, s }))),
    ]);
    const field = fieldSources.filter(({ s }) => s.kind === 'field');
    expect(field.length).toBeGreaterThanOrEqual(FIELD_FORMATS.length);
    for (const { where, s } of field) {
      const note = s.note ?? '';
      expect(note, `${where}: field note needs a YYYY-MM-DD date`).toMatch(
        /\b20\d{2}-\d{2}-\d{2}\b/,
      );
      expect(
        note,
        `${where}: field note needs an instrument count or "count not recorded"`,
      ).toMatch(
        /count not recorded|\b\d[\d,]*\+?\s+(?:verified|agreed|serials?|rows?|stamps?|instruments?|[A-Z0-9]+ serials)\b/,
      );
      expect(s.url, `${where}: a field source has no URL`).toBeUndefined();
    }
  });

  test('every non-field source has a URL', () => {
    for (const g of Object.values(BRAND_GUIDES)) {
      for (const s of [...g.sources, ...g.formats.flatMap((f) => f.sources ?? [])]) {
        if (s.kind !== 'field') expect(s.url, `${g.id}: ${s.label}`).toMatch(/^https?:\/\//);
      }
    }
  });

  test('AC3: Centennial and Heritage Z each cite at least two published sources', () => {
    expect(nonField(card('gibson_1994_centennial').sources).length).toBeGreaterThanOrEqual(2);
    // Heritage Z = 2009 lives on the single-letter card.
    const heritageZ = card('heritage_single');
    expect(heritageZ.rule).toMatch(/Z = 2009/);
    expect(nonField(heritageZ.sources).length).toBeGreaterThanOrEqual(2);
  });

  test('AC3: gibson_heritage cites the Blue Book plus field evidence', () => {
    const sources = card('gibson_heritage').sources ?? [];
    expect(sources.some((s) => s.kind === 'book' && /Blue Book/.test(s.label))).toBe(true);
    expect(sources.some((s) => s.kind === 'field')).toBe(true);
  });

  test('AC5: the Yamaha guide has two published sources and a find-serial location', () => {
    const yamaha = BRAND_GUIDES.yamaha;
    expect(yamaha).toBeDefined();
    expect(nonField(yamaha?.sources).length).toBeGreaterThanOrEqual(2);
    expect(yamaha?.findSerial.locations.length).toBeGreaterThanOrEqual(1);
  });
});
