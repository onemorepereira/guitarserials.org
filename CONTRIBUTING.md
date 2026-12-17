# Contributing to guitarserials.org

Thanks for wanting to help. This project lives or dies on the accuracy of its brand data, so the bar for contributions is "cite your sources and write a test."

## Ways to contribute

- **Fix an incorrect decode** — open an issue using the "Incorrect decode" template and include the serial, the brand, what it returned, and what you believe is correct with sources.
- **Add support for a new brand** — see below.
- **Improve a brand's format coverage** — add new formats to an existing brand, again with sources + tests.
- **Improve the site / docs** — copy fixes, accessibility, dark mode, performance.

## Ground rules

- **Conventional Commits** for commit messages: `type(scope): description`. Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `build`, `ci`.
- **Branch naming**: `type/short-description` (e.g. `feat/martin-serials`, `fix/heritage-regex`).
- **No direct pushes to `main`.** Open a pull request.
- **No AI attribution in commit messages or PR descriptions.**
- **Don't commit secrets.** `.gitignore` already excludes `.env*`, `*.key`, `*.pem`, and kubeconfigs. If you think you need to commit a credential, open an issue instead.

## Adding a new brand

Every new-brand PR must include all three of the following. PRs missing any of these will be asked to complete them before review:

1. **At least two independent published sources per format claim, or field evidence.** Published means the brand itself, a published reference book, a reputable museum/registry, or multiple corroborating expert accounts. Forum posts alone don't cut it. A rule with fewer than two published sources may instead rest on **field evidence** (observed instruments, capped at medium confidence); see [Sourcing standard](#sourcing-standard). Link the sources in the matcher file as comments and in the brand guide.
2. **Test cases for every format claim.** For each format/era, add at least one positive test case with a known correct decode, and negative test cases for edge conditions (short serials, wrong prefix, ambiguous year). The same confidence-tier framework from the Python source applies: `review`, `low`, `medium`, `high`, `hybrid`, `verified`. Tests that depend on "today" pass `todayYear` explicitly.
3. **A brand guide entry in `apps/web/src/lib/brandGuides.ts`** describing the formats, example serials, year ranges, gotchas and sources, plus "where to find your serial" locations. Each card's example must decode to the card's own format ID (`packages/core/tests/cardExamples.test.ts` checks this). Keep it factual and short.

Files you'll touch:

```
packages/core/src/patterns/<brand>.ts       — the matcher
packages/core/src/matcher.ts                — register the brand in SUPPORTED_BRANDS
packages/core/tests/<brand>.test.ts          — the tests
apps/web/src/lib/brands.ts                  — brand id, slug and label (generates /brands/<slug>/)
apps/web/src/lib/brandGuides.ts             — the guide: format cards, sources, find-serial locations
apps/web/src/lib/formatDescriptions.ts      — one sentence per format ID
```

`formatIdParity.test.ts` fails until every format ID the matcher emits has a card and a description, and `docCounts.test.ts` fails until the brand and format counts in the READMEs, the package description and `scripts/og-card.html` match the code.

## Sourcing standard

Every format rule rests on one of:

- **Two independent published sources** (manufacturer documentation, a reference book, a reputable registry, or corroborating expert accounts). The rule decodes normally.
- **Field evidence**: serials read on photographed or otherwise observed instruments, where independent readings agree. Use it only when fewer than two published sources exist. The decode is capped at `medium` confidence: return it through `fieldEvidenceMatch` (`packages/core/src/buildMatch.ts`), and don't add a `high` override, which would hide the cap. When a published source and field evidence disagree, the published source wins.

A field-evidence rule's card in `brandGuides.ts` carries a `field` source. It has no URL; its note gives the date the evidence was gathered and the instrument count, or "count not recorded":

```ts
{
  label: 'Field evidence — PRS S2 headstock stamps',
  kind: 'field',
  note: '2026-11-22, rescanned 2026-12-05: 825 agreed "YY S2DDDDDD" S2 headstock stamps read on Reverb listing photos (reverb-scrapper docs/research/prs-s2-serial-years.md).',
}
```

Add the card's ID to `FIELD_FORMATS` in `apps/web/e2e/guides.spec.ts`, which checks that the list matches the cards with a `field` source.

## Content dates

When you change a brand's guide content (`apps/web/src/lib/brandGuides.ts`), bump that brand's `LAST_REVIEWED` date in `apps/web/src/lib/pageDates.mjs`; for the home, about or methodology page, bump its `PAGE_DATES` entry. These dates are the sitemap `lastmod`, and nothing can detect a forgotten bump. `SITE_DATA_YEAR`, in the same file, is bumped yearly (below).

## Yearly maintenance

Each January, bump `SITE_DATA_YEAR` in `apps/web/src/lib/pageDates.mjs` (the pinned "today" year for card examples and tests; the interactive decoder uses the later of it and the visitor's current year, so it keeps decoding new serials if the bump is late) and the default `PARITY_TODAY_YEAR` in `scripts/parity/record_plugin.py`. Then re-record the scraper parity fixture with `scripts/parity/record.sh /path/to/reverb-scrapper`, which writes `packages/core/tests/fixtures/scraper-parity.json`, and run `pnpm --filter @guitarserials/core test`.

## Local development

```sh
pnpm install
pnpm -C packages/core test --watch
pnpm -C apps/web dev
```

All PRs must pass `pnpm lint`, `pnpm typecheck`, and `pnpm test` in CI.

## Code of conduct

By participating, you agree to abide by the [Code of Conduct](./CODE_OF_CONDUCT.md).
