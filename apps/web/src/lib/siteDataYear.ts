/**
 * The pinned "today" year for build-time decodes (card examples) and tests,
 * so their output doesn't change with the calendar. The value lives in
 * pageDates.mjs with the other declared dates, so the Astro config and the
 * dist audit (plain Node) can read it too; bump it there each January,
 * together with PARITY_TODAY_YEAR when the scraper-parity fixture is
 * re-recorded.
 */
import { SITE_DATA_YEAR } from './pageDates.mjs';

export { SITE_DATA_YEAR };

/**
 * The "today" year for the interactive decoder: never earlier than
 * SITE_DATA_YEAR, and the visitor's current year once the calendar passes it,
 * so serials made after New Year keep decoding before the yearly bump.
 */
export function decoderTodayYear(now: Date = new Date()): number {
  return Math.max(SITE_DATA_YEAR, now.getFullYear());
}
