import { matchSerial } from '@guitarserials/core';
import type { BrandFormat, BrandGuide } from './brandGuides';
import { SITE_DATA_YEAR } from './siteDataYear';

export type YearInSerial = 'Yes' | 'Needs listing year' | 'No';

export interface GlanceRow {
  format: BrandFormat;
  yearInSerial: YearInSerial;
}

/**
 * "Year at a glance" for a brand page: does each card's serial carry the
 * year? Two build-time decodes of the card example, both pinned to
 * SITE_DATA_YEAR with the card's model hint:
 *
 * - B (canonical) also passes the card's exampleYear as the listing year and
 *   must decode to the card's own format, or the build throws;
 * - A passes no listing year.
 *
 * Yes when A decodes to the card's own format with a year; otherwise "Needs
 * listing year" when B has a year; otherwise No. A may land on another
 * format: that is exactly the needs-a-listing-year case, so it never fails.
 */
export function yearAtAGlance(guide: BrandGuide, brandId: string): GlanceRow[] {
  return guide.formats.map((format) => {
    const hint =
      format.exampleModelHint !== undefined ? { modelHint: format.exampleModelHint } : {};
    const b = matchSerial(format.example, brandId, {
      todayYear: SITE_DATA_YEAR,
      ...hint,
      ...(format.exampleYear !== undefined ? { listingYear: format.exampleYear } : {}),
    });
    if (!b || b.brandFormat !== format.id) {
      throw new Error(
        `Year at a glance, ${format.id}: example ${format.example} decodes to ${b?.brandFormat ?? 'nothing'}`,
      );
    }
    const a = matchSerial(format.example, brandId, { todayYear: SITE_DATA_YEAR, ...hint });
    let yearInSerial: YearInSerial = 'No';
    if (a && a.brandFormat === format.id && a.decodedYear !== null) yearInSerial = 'Yes';
    else if (b.decodedYear !== null) yearInSerial = 'Needs listing year';
    return { format, yearInSerial };
  });
}
