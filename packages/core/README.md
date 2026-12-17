# @guitarserials/core

Guitar serial-number decoder. Pure TypeScript, zero runtime dependencies. Ships as an ES module with full type declarations.

Powers the decoder at [guitarserials.org](https://guitarserials.org). Drop it into your own dealer tool, appraisal workflow, or listing-validation pipeline.

## Install

```sh
pnpm add @guitarserials/core
# or npm install @guitarserials/core
```

## Use

```ts
import { matchSerial } from '@guitarserials/core';

const result = matchSerial('CS500123', 'gibson custom shop', { listingYear: 2015 });
// result.decodedYear        → 2015
// result.brandFormat        → 'gibson_cs'
// result.confidenceTier     → 'high'
// result.candidates         → every structurally valid interpretation considered
```

`matchSerial(serial, brand, options?)` — where `brand` is one of the ids in `SUPPORTED_BRANDS`:

| Brand | ID |
|---|---|
| Gibson | `gibson` |
| Gibson Custom Shop | `gibson custom shop` |
| Fender | `fender` |
| PRS | `prs` |
| Heritage | `heritage` |
| Sire | `sire` |
| Ibanez | `ibanez` |
| Gretsch | `gretsch` |
| Rickenbacker | `rickenbacker` |
| Jackson | `jackson` |
| Charvel | `charvel` |
| Epiphone | `epiphone` |
| Squier | `squier` |
| G&L | `g&l` |
| Schecter | `schecter` |
| Martin | `martin` |
| ESP | `esp` |
| LTD | `ltd` |
| Ernie Ball Music Man | `music man` |
| Yamaha | `yamaha` |

Options:

- `listingYear?: number` — cross-validates the decoded year against context (e.g. from a Reverb listing). Drives the confidence tier: within 1 year = `high`, 2–5 off = `review`, >5 = `rejected`. Also used to resolve decade ambiguity for single-digit-year formats (Gibson CS, Rickenbacker 1996+, ESP pre-2000, G&L Tribute, etc.).
- `todayYear?: number` — the "current" year used as an upper bound when a decade has to be guessed (Gibson CS year digits, 9-digit Gibson, carved tops). Defaults to the current calendar year; pass a fixed value for reproducible results.
- `modelHint?: string` — free-form model string (e.g. `"Les Paul Reissue R9"`, `"American Vintage '52 Telecaster"`). Used to gate model-specific rules — the Gibson Custom Shop historic-reissue rule, for instance, only fires when the hint clearly names an R-series / Historic / Murphy Lab instrument.

The full `SerialMatch` shape is in [`src/types.ts`](./src/types.ts).

## Methodology

Every format rule traces to at least two independent published sources (manufacturer documentation where it exists, then reference books, registries, and long-running community wikis), or to field evidence (observed instruments, capped at medium confidence). Every rule has unit tests. See the [methodology page](https://guitarserials.org/methodology) for the confidence-tier model and the sourcing standard.

## Changes in 0.4.0

This release ports about 25 corrected or new rules from a decoder that has read tens of thousands of real listings. The API is unchanged (`matchSerial(serial, brand, options?)`) and no format ID is removed or renamed, but some inputs now return a different result. Under 1.0, a minor version can carry behaviour changes; every one is listed here.

```ts
import { matchSerial } from '@guitarserials/core';

matchSerial('IML134213', 'yamaha');
// → brandFormat 'yamaha_indonesia', 2026-05-13, confidenceTier 'high'

matchSerial('S2085000', 'prs', { listingYear: 2025, todayYear: 2026 });
// → brandFormat 'prs_s2', decodedYear 2025, confidenceTier 'medium'
//   (2025 rests on field evidence, so the tier is capped at medium)

matchSerial('521770239', 'gibson', { todayYear: 2026 });
// → null: 9-digit YDDDYBRRR serials are 2005 or later (0.3.0 said 1957)
```

### New

- **Brand `yamaha`** (2001+ serials): `yamaha_indonesia` (two year letters, a month letter, day, unit) and `yamaha_japan` (two year letters, a month letter, unit, factory letter). Typing 1 for I or 0 for O in the letters is tolerated.
- **New format IDs:** `gibson_1994_centennial`, `gibson_carved_top`, `gibson_memphis_es`, `gibson_heritage`, `gibson_cs_year_first`, `gibson_cs_y9`, `gibson_cs_g0`, `prs_core_6digit`, `prs_core_7digit`, `prs_ctc`, `fender_icf`, `fender_le_limited_edition`, `gretsch_pre1981`, `yamaha_indonesia`, `yamaha_japan`.
- **Field evidence.** Rules that rest on serials read from real instruments, rather than a published table, are capped at `medium` (`best.confidenceCap === 'medium'`). A far-off listing year still drops them to `review` or `rejected`. Capped: `gibson_memphis_es`, `gibson_heritage`, `gibson_cs_year_first`, `gibson_cs_y9`, `gibson_cs_g0`, R-prefixed `gibson_cs_historic`, the newer `gibson_cs_artist` sigils (and any 6-digit artist body), PRS S2 and Core years from the field ranges (the 2023 gaps, late 2024, 2025, 2026), `prs_core_6digit`, the bare form of `prs_core_7digit`, `prs_ctc`, `fender_le_limited_edition`, the `gibson_lp_classic_1989_1999` year digit, and Gretsch JT serials with month `00`.

### Behaviour changes

**Now `null`:**

- 9-digit Gibson serials whose year reads before 2005 or after `todayYear`: `521770239` used to give 1957.
- 8-digit Gibson serials that decode after 2005, unless the guitar is a Memphis build (sixth digit 7, through 2019), a carved top or a Bozeman acoustic named in `modelHint`. `20123456` with no model hint used to give 2023; with `modelHint: 'J-45'` it still does.
- Ibanez F + 6 digits with a model hint for a line that started after 1996 (Prestige, Genesis, AZ/AZS, PIA, RGA, RGD, signature models from 2014 on).
- A PRS S2 serial with an SE model hint.
- A Gibson A-number with a Flying V, Explorer or Moderne hint outside the 1980–1985 Heritage-series window: `A185` on a 2019 listing, `A071` on a 1947 listing.
- Gretsch 3–5 digit serials on a listing after 1966 no longer read as `gretsch_pre1966_sequential`. Unless the 1966–1972 date code fits, a 4–6 digit serial on a 1967–1980 listing gives `gretsch_pre1981` (no year), and a later listing gives `null`.

**Year dropped (format only):**

- `A07179` with no listing year: 1951 `high` → `gibson_memphis_es`, no year. With a listing year of 1961 or earlier the A-series decode is kept.
- `A185` with a Flying V hint: 1947 → `gibson_heritage`, no year.

**Changed year:**

- `A25123` on a 2010 listing: 1956 → `gibson_cs_es_reissue` (Historic ES reissue, no year).
- `Z12345` (Heritage) now decodes to 2009; 0.3.0 returned `null`.
- Decade snaps never pick a year after `todayYear` (they used to go up to 2030).
- PRS 6- and 7-digit Core serials follow the new rules when a listing year is given: `316000` on a 2021 listing → 2021 `prs_core_6digit` `medium`; on a 1993 listing → 1993 `prs_core_pre2008`. Strings that 0.3.0 read as YY + 4 digits now read as a Core sequence: `187123` → 2012 (was 2018), `120733` → 2007 (was 2012). `081234`, and `1712345` on a 2015 listing, keep their no-year `prs_core_pre2008` result.

**Now `review`:**

- PRS 6-digit Core serials starting 1–4 with no listing year, when the Core-sequence reading also has a year (for example `316000`): `high` → `review`. The published 1990s/2000s reading stays the best candidate and the Core-sequence reading is listed second in `candidates`: a 2006–2019 year for a leading 1 or 2 (`112000`), a 2020–2026 year for a leading 3 or 4 (`316000`). Serials whose sequence reading has no year (such as `482300`) keep the published reading at `high`.
- Gibson Custom Shop CS + 3–4 digits with no listing year, or on a listing after 2001: `CS943` goes from `gibson_cs` with no year to 2019 at `review`. This applies on the plain `gibson` brand too (`CS2024`, `CS943`). A listing year of 2001 or earlier resolves it.

**Now `medium`:** every field-evidence decode listed above, including the PRS 2023 gap ranges that 0.3.0 did not decode at all.

**Changed `brandFormat` only** (same input, a more specific ID; consumers that switch on `brandFormat` must handle the new IDs):

- `gibson_cs_historic` → `gibson_cs_year_first` or `gibson_cs_y9`.
- `gibson_a_series` → `gibson_memphis_es`, `gibson_heritage` or `gibson_cs_es_reissue`.
- `gibson_yddd_yrrr` → `gibson_carved_top`.

**Newly decoded:** every rule above, plus 8–9 digit numerics on the `gibson custom shop` brand, which returned `null` in 0.3.0 and now return the Gibson USA format (`82765501` → 1985 `gibson_yddd_yrrr`, `121450123` → 2015 `gibson_yddd_ybrrr`). Ibanez `C1234567` (C + 7 or 8 digits with no valid month) now gives `ibanez_korea` with no year instead of `null`.

### Site changes (guitarserials.org)

- **"Unsure — try all" dedup.** When `gibson` and `gibson custom shop` return the same format and year, the site keeps Gibson Custom Shop only if the format is a Custom Shop one (`gibson_cs*`); otherwise it keeps plain Gibson. Without this, every Gibson USA serial would have read "Gibson Custom Shop", since that brand now decodes 8–9 digit serials too.
- A **Field evidence** source badge on format cards, a Field evidence section on the methodology page, and a Yamaha brand page.

## License

MIT. Attribution appreciated but not required.
