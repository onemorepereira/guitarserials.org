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

- **Brand `yamaha`** (2001+ serials): `yamaha_indonesia` (two year letters, a month letter, day, unit) and `yamaha_japan` (two year letters, a month letter, unit, factory letter). Typing 1 for I in any letter position, or 0 for O in the month letter, is tolerated. A date that can't exist (a year after `todayYear`, or a day past the end of its month, such as `HPI310112` for 31 February) returns `null`.
- **New format IDs:** `gibson_1994_centennial`, `gibson_carved_top`, `gibson_memphis_es`, `gibson_heritage`, `gibson_cs_year_first`, `gibson_cs_y9`, `gibson_cs_g0`, `prs_core_6digit`, `prs_core_7digit`, `prs_ctc`, `fender_icf`, `fender_le_limited_edition`, `gretsch_pre1981`, `yamaha_indonesia`, `yamaha_japan`.
- **Field evidence.** Rules that rest on serials read from real instruments, rather than a published table, are capped at `medium` (`best.confidenceCap === 'medium'`). A far-off listing year still drops them to `review` or `rejected`. Capped: `gibson_memphis_es`, `gibson_heritage`, `gibson_cs_year_first`, `gibson_cs_y9`, `gibson_cs_g0`, R-prefixed `gibson_cs_historic`, the newer `gibson_cs_artist` sigils (and any 6-digit artist body), PRS S2 and Core years from the field ranges (the 2023 gaps, late 2024, 2025, 2026), `prs_core_6digit`, the bare form of `prs_core_7digit`, `prs_ctc`, `fender_le_limited_edition`, the `gibson_lp_classic_1989_1999` year digit, and Gretsch JT serials with month `00`.

### Behaviour changes

Of the 968 inputs in the scraper-parity fixture (`tests/fixtures/scraper-parity.json`, each with its own `listingYear`, `modelHint` and `todayYear: 2026`), 411 decode differently from 0.3.0. Each is counted once, in the first category below that applies; the counts are for that fixture, not for all possible serials.

**Newly decoded** (116; 0.3.0 returned `null`):

- 25 on the new `yamaha` brand: `IML134213` → `yamaha_indonesia` 2026-05-13, `IKZ401E` → `yamaha_japan` December 2024.
- 52 by the other new format IDs: `CTCF14833` (PRS) → 2022 `prs_ctc` at `medium`; `LE05270` (Fender, 2019 listing) → `fender_le_limited_edition`, no year, `medium`.
- 15 newer Gibson Custom Shop artist sigils: `KH058`, `ZW909` → `gibson_cs_artist`, no year, `medium`.
- 8 numerics of 8–9 digits on the `gibson custom shop` brand, which now fall back to the Gibson USA formats: `82765501` → 1985 `gibson_yddd_yrrr`, `121450123` → 2015 `gibson_yddd_ybrrr`.
- 7 R-prefixed Historic Reissues on the `gibson custom shop` brand: `R860062` on a 2016 listing → 2016 `gibson_cs_historic` at `medium`.
- 7 Gretsch: serials whose prefix has no year rule now fall back to `gretsch_modern` with no year (`KS12345678`, `US20034512`), and JT serials with month `00` decode at `medium` (`JT25000004` → 2025).
- 1 Heritage: `Z12345` → 2009 `heritage_single`.
- 1 Ibanez: `C1234567` (C + 7 or 8 digits with no valid month) → `ibanez_korea`, no year.

**Now `null`** (138):

- 102 Ibanez F + 6 digits with a model hint for a line that started after 1996 (Prestige, Genesis, AZ/AZS, PIA, RGA, RGD, signature models from 2014 on): `F232414` with `AZ Prestige AZ2204N` on a 1992 listing used to give 1992 `ibanez_japan_f`; `F816277` with `RG Prestige RG2550` used to give 1981 `ibanez_japan_letter_month`.
- 20 8-digit Gibson serials that decode after 2005, unless the guitar is a Memphis build (sixth digit 7, through 2019), a carved top or a Bozeman acoustic named in `modelHint`: `00136484` (Les Paul Standard, 2006 listing) used to give 2006; `20123456` with no model hint used to give 2023, and with `modelHint: 'J-45'` it still does.
- 5 9-digit Gibson serials whose year reads before 2005 or after `todayYear`: `521770239` used to give 1957, `212370001` 2027.
- 8 PRS S2 serials with an SE model hint: `S2043798` with `SE Custom 24` used to give 2020.
- 2 Gibson A-numbers with a Flying V, Explorer or Moderne hint outside the 1980–1985 Heritage-series window: `A185` on a 2019 listing, `A071` on a 1947 listing.
- 1 Gretsch: `12345` on a 2024 listing used to give `gretsch_pre1966_sequential`. 3–5 digit serials on a listing after 1966 no longer read as `gretsch_pre1966_sequential`: on a 1967–1980 listing a 4–6 digit serial gives `gretsch_pre1981` (no year) unless the 1966–1972 date code fits, a 3-digit serial gives `null` (`123` on a 1970 listing), and a later listing gives `null`.

**Format ID changed** (114; consumers that switch on `brandFormat` must handle the new IDs):

- 55 PRS Core serials:
  - 21 `prs_core_pre2008` → `prs_core_7digit`: `0265664` on a 2018 listing went from no year to 2018 at `medium`.
  - 12 `prs_core_pre2008` → `prs_core_6digit` when a listing year is given: `316000` on a 2021 listing → 2021 at `medium` (was 1993, `rejected`); on a 1993 listing it stays 1993 `prs_core_pre2008`.
  - 10 `prs_core` → `prs_core_6digit`: strings 0.3.0 read as YY + 4 digits now read as a Core sequence: `187123` → 2012 (was 2018), `120733` → 2007 (was 2012), both at `medium`.
  - 11 `prs_core` → `prs_core_pre2008`: 0.3.0 read these as YY + 4–5 digits. `081234` and `1712345` on a 2015 listing gave `prs_core` 2008 (`rejected`) and 2017 (`review`); 0.4.0 gives `prs_core_pre2008` with no year at `high`. `112000` with no listing year gave `prs_core` 2011 at `high`; 0.4.0 gives `prs_core_pre2008` 1991 at `review`, with the Core-sequence reading (`prs_core_6digit` 2006) as a second candidate.
  - 1 `prs_ce` → `prs_ctc`: `CTCE25101` (S2 McCarty 594, 2025 listing) was 2002 `prs_ce` at `high`, now 2021 `prs_ctc` at `review`.
- 33 Gibson Custom Shop 5–6 digit numerics, `gibson_cs_historic` → `gibson_cs_y9` (17) or `gibson_cs_year_first` (16), now with a year: `59274` (Les Paul Classic Premium Plus, 1995 listing) → 1995 `gibson_cs_y9` at `medium`; `601753` (Les Paul Custom, 2016 listing) → 2016 `gibson_cs_year_first` at `medium`.
- 13 Gibson A-numbers, `gibson_a_series` → `gibson_heritage` (5), `gibson_memphis_es` (5) or `gibson_cs_es_reissue` (3), all with no year: `A05640` on a 2013 listing was 1950 (`rejected`), now `gibson_memphis_es`; `A25123` on a 2010 listing was 1956, now `gibson_cs_es_reissue`. `A07179` with no listing year goes from 1951 `high` to `gibson_memphis_es` (with a listing year of 1961 or earlier the A-series decode is kept), and `A185` with a Flying V hint from 1947 to `gibson_heritage`.
- 8 `gibson_yddd_yrrr` → `gibson_carved_top`: `21650002` (ES-295, 2000 listing) → 2000 (was 2020, `rejected`).
- 3 `gibson_fon_letter` → `gibson_cs_historic`: `R860062` (Les Paul Standard R9 Historic, 2016 listing) → 2016 at `medium` (was FON 1960, `rejected`).
- 1 `gibson_pre1977` → `gibson_lp_classic_2000_2014`: `004811` with `Les Paul Classic` and no listing year → 2000.
- 1 `gretsch_pre1966_sequential` → `gretsch_pre1981`: `12345` on a 1975 listing.

**Year changed** (22; same format):

- 14 PRS S2 serials in the field-evidence ranges (the 2023 gap, late 2024, 2025, 2026) now get a year, at `medium`: `S2067489` → 2023, `S2081574` → 2025 (0.3.0: no year, `high`).
- 4 Les Paul Classic 1989–1999 serials now read the year digit: `59239` (Les Paul Classic, 1995 listing) → 1995 at `medium`; `04759` on the same listing → 1990 at `review` (0.3.0: no year).
- 2 decade snaps that picked a year after `todayYear`: `97170` and `CS702511` on the `gibson custom shop` brand with a 2026 listing went from 2027 (`high`) to 2017 (`rejected`). Decade snaps never pick a year after `todayYear` (they used to go up to 2030).
- 2 PRS pre-2008 serials lose a year 0.3.0 gave them: `4375043` (was 2024) and `0165202` on a 2026 listing (was 2010) are `prs_core_pre2008` with no year.

**Tier changed** (16; same format and year):

- 14 Gibson Custom Shop CS + 3–4 digits with no listing year, or on a listing after 2001: `high` → `review`. `CS943` with no listing year stays 2019 but at `review`; `CS2024` on a 2002 listing stays 2002 at `review`. This applies on the plain `gibson` brand too. A listing year of 2001 or earlier resolves it.
- 2 PRS 6-digit Core serials starting 1–4 with no listing year, when the Core-sequence reading also has a year: `high` → `review`. The published 1990s/2000s reading stays the best candidate and the Core-sequence reading is listed second in `candidates`: a 2006–2019 year for a leading 1 or 2 (`112000`), a 2020–2026 year for a leading 3 or 4 (`316000` 1993, second candidate 2021; `418292` 1994, second 2025). Serials whose sequence reading has no year (such as `482300`) keep the published reading at `high`.

**Second candidate added** (5; same best result): `316000` on a 1993 listing and `482300` on a 2004 listing now also list the Core-sequence reading in `candidates`; Les Paul Classic `040344` on a 2004 listing lists the 1989–1999 reading next to its 2004 `gibson_lp_classic_2000_2014` result.

**Now `medium`:** every field-evidence decode listed above, including the PRS 2023 gap ranges that 0.3.0 did not decode at all.

### Site changes (guitarserials.org)

- **"Unsure — try all" dedup.** When `gibson` and `gibson custom shop` return the same format and year, the site keeps Gibson Custom Shop only if the format is a Custom Shop one (`gibson_cs*`); otherwise it keeps plain Gibson. Without this, every Gibson USA serial would have read "Gibson Custom Shop", since that brand now decodes 8–9 digit serials too.
- The interactive decoder passes `todayYear` as the later of the site's pinned data year and the visitor's current year, so new serials keep decoding after New Year; build-time card decodes keep the pinned year.
- A **Field evidence** source badge on format cards, a Field evidence section on the methodology page, and a Yamaha brand page.

## License

MIT. Attribution appreciated but not required.
