# guitarserials.org

A reference for guitar serial numbers — 19 makers and a century of manufacturing, decoded in the browser.

The goal is to replace scattered forum posts and thin printed references with one well-researched, source-cited tool. The matcher is pure TypeScript with zero runtime dependencies. The site is a static Astro build. Every decode runs in your browser; nothing is uploaded, nothing is logged.

- **Live:** [guitarserials.org](https://guitarserials.org)
- **Library:** [`@guitarserials/core`](./packages/core) — drop the decoder into your own dealer tool or appraisal workflow
- **License:** MIT

## Supported brands

Gibson · Gibson Custom Shop · Fender · PRS · Heritage · Sire · Ibanez · Gretsch · Rickenbacker · Jackson · Charvel · Epiphone · Squier · G&L · Schecter · Martin · ESP / LTD · Ernie Ball Music Man · Yamaha.

Across these 19 makers the decoder ships 139 distinct format rules covering 1902–present. Each rule traces to at least two independent published sources (manufacturer docs where available, then reference books, registries, and curated community wikis), or to field evidence (observed instruments, capped at medium confidence). See [`/methodology`](https://guitarserials.org/methodology) for the confidence-tier model and the sourcing standard.

## Repo layout

```
packages/core   — @guitarserials/core: the decoder library (TS, zero runtime deps)
apps/web        — Astro + React islands, the static site at guitarserials.org
doc/            — plan, audits, launch notes (gitignored; private workspace)
```

## Quick start

Requires Node 22 and pnpm 10.

```sh
pnpm install
pnpm test         # vitest (core) + playwright (web e2e)
pnpm typecheck
pnpm lint
pnpm --filter @guitarserials/web dev
```

## Maintaining the site

Generated assets are committed, so CI and deploys need no browser. Rerun the generators when their inputs change. Both drive Playwright's Chromium, which `pnpm install` does not download; fetch it once with `pnpm --filter @guitarserials/web exec playwright install chromium`. On Linux, if the build Playwright expects is missing, `scripts/launch-chromium.mjs` falls back to the newest one under `~/.cache/ms-playwright`; elsewhere, set `PLAYWRIGHT_CHROMIUM_PATH` to a Chromium executable.

```sh
node scripts/generate-icons.mjs                # favicon.ico, touch and manifest icons, from favicon.svg
node scripts/generate-og.mjs                   # og-default.png + one OG card per brand; fails over 300 KB
pnpm --filter @guitarserials/web build
pnpm --filter @guitarserials/web audit:seo     # titles, descriptions, sitemap dates, icons, OG images, format URLs
pnpm --filter ./infra/aws test                 # CloudFront function and CSP unit tests
```

Format pages (`/brands/<slug>/formats/<format>/`) are frozen in `apps/web/src/lib/formatUrls.ts`: when a format newly qualifies (40+ words of rule and gotchas), add its URL there, and never remove one without a redirect. Sitemap dates come from `apps/web/src/lib/pageDates.mjs`.

## Using the library

```ts
import { matchSerial } from '@guitarserials/core';

const result = matchSerial('CS500123', 'gibson custom shop', { listingYear: 2015 });
// result.decodedYear        → 2015
// result.brandFormat        → 'gibson_cs'
// result.confidenceTier     → 'high'
// result.candidates         → every structurally valid interpretation considered
```

The signature is `matchSerial(serial, brand, options?)` where `brand` is one of the brand ids in `SUPPORTED_BRANDS`. Options cover `listingYear` (for cross-validation and single-digit-year disambiguation) and `modelHint` (for format gating — e.g. "Les Paul Reissue R9" unlocks the historic-reissue rule under plain "Gibson"). See [`packages/core/src/types.ts`](./packages/core/src/types.ts) for the full `SerialMatch` shape.

## Privacy

No analytics, no tracking, no cookies — by design. The site does not ship JavaScript that contacts third-party analytics providers. Every decode is a pure function of the text you paste into the input.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the sourcing standard. Every new format rule needs:

1. At least two independent published sources, cited in both the brand guide (`apps/web/src/lib/brandGuides.ts`) and as a unit test comment — or field evidence (observed instruments), recorded as a `field` source and capped at medium confidence.
2. Unit tests covering the rule and at least one plausible collision case (the test suite prevents regressions when new rules are added).
3. A human-readable entry in `apps/web/src/lib/formatDescriptions.ts`.

If the decoder got a specific serial wrong, the fastest path to a fix is an [incorrect-decode report](https://github.com/onemorepereira/guitarserials.org/issues/new?template=incorrect_decode.md).

## License

[MIT](./LICENSE). Use it, fork it, embed the decoder anywhere — attribution appreciated but not required.
