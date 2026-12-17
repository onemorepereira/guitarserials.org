import { BRANDS } from './brands';
import { FORMAT_DESCRIPTIONS } from './formatDescriptions';

/**
 * Site-wide counts, computed so copy never goes stale. A "format rule" is one
 * distinct brandFormat ID; formatIdParity.test.ts ties the FORMAT_DESCRIPTIONS
 * keys to the IDs the decoder emits, and docCounts.test.ts checks that the
 * READMEs, package description and OG card quote these same numbers.
 */
export const BRAND_COUNT = BRANDS.length;
export const FORMAT_COUNT = Object.keys(FORMAT_DESCRIPTIONS).length;

/** Home page meta description (and Base's default); the count is computed. */
export const HOME_DESCRIPTION = `Free guitar serial number decoder for ${BRAND_COUNT} brands — Gibson, Fender, PRS, Ibanez and more. Paste a serial to get the year, factory and format, with sources.`;
