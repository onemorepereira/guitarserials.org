#!/usr/bin/env node
/**
 * Post-build SEO audit of apps/web/dist. Node only, no dependencies.
 *
 *   pnpm --filter @guitarserials/web audit:seo   (after astro build)
 *
 * Exits non-zero, listing every failure, when a built page breaks the rules
 * in doc/seo-refresh/design.md ("Audit"). Redirect stubs (pages with a
 * zero-second meta refresh, i.e. the find-serial pages) only get the
 * every-page checks.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contentDateFor } from '../src/lib/pageDates.mjs';

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(webRoot, 'dist');

const SITE = 'https://guitarserials.org';
const failures = [];
const fail = (where, msg) => failures.push(`${where}: ${msg}`);

if (!existsSync(dist)) {
  console.error(`audit-dist: ${dist} not found; run astro build first.`);
  process.exit(1);
}

// ---------------------------------------------------------------- parsing

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\xa0' };
function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const hex = e[1] === 'x' || e[1] === 'X';
      return String.fromCodePoint(hex ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Attributes of every tag named `tag` in `html`, as plain objects. */
function tags(html, tag) {
  const out = [];
  const re = new RegExp(`<${tag}\\b([^>]*)>`, 'gi');
  for (const m of html.matchAll(re)) {
    const attrs = {};
    const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
    for (const a of m[1].matchAll(attrRe)) {
      attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? '');
    }
    out.push(attrs);
  }
  return out;
}

const metaName = (html, name) =>
  tags(html, 'meta').find((m) => m.name?.toLowerCase() === name)?.content;
const metaProp = (html, prop) => tags(html, 'meta').find((m) => m.property === prop)?.content;
const chars = (s) => [...s].length;

function parsePage(file) {
  const html = readFileSync(file, 'utf8');
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const rel = relative(dist, file).split(sep).join('/');
  const path = rel === '404.html' ? '/404.html' : `/${rel.replace(/index\.html$/, '')}`;
  return {
    file,
    path,
    html,
    title: titleMatch ? decode(titleMatch[1]).trim() : undefined,
    description: metaName(html, 'description'),
    noindex: /noindex/i.test(metaName(html, 'robots') ?? ''),
    redirectStub: tags(html, 'meta').some(
      (m) => m['http-equiv']?.toLowerCase() === 'refresh' && /^\s*0\s*;/.test(m.content ?? ''),
    ),
    canonicals: tags(html, 'link')
      .filter((l) => l.rel?.toLowerCase() === 'canonical')
      .map((l) => l.href),
    jsonLd: [
      ...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
    ].map((m) => m[1]),
  };
}

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name === 'index.html') out.push(p);
  }
  return out;
}

const pages = walk(dist).map(parsePage);
const notFoundFile = join(dist, '404.html');
const notFound = existsSync(notFoundFile) ? parsePage(notFoundFile) : undefined;
if (!notFound) fail('/404.html', 'missing');
const allPages = notFound ? [...pages, notFound] : pages;
const indexable = pages.filter((p) => !p.noindex && !p.redirectStub);

// ------------------------------------------------------- every-page checks

const URL_KEYS = new Set(['url', 'item', 'logo', 'image', '@id', 'sameAs', 'target']);
/** Every URL-valued string in a JSON-LD value that is not absolute. */
function relativeUrls(value, key = '') {
  if (Array.isArray(value)) return value.flatMap((v) => relativeUrls(v, key));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => relativeUrls(v, k));
  }
  if (typeof value === 'string' && URL_KEYS.has(key) && !/^https:\/\//.test(value)) {
    return [`${key}=${value}`];
  }
  return [];
}

for (const p of allPages) {
  for (const href of p.canonicals) {
    if (!/^https:\/\//.test(href)) fail(p.path, `canonical is not absolute: ${href}`);
    if (href.includes('#')) fail(p.path, `canonical has a fragment: ${href}`);
  }
  for (const block of p.jsonLd) {
    let data;
    try {
      data = JSON.parse(block);
    } catch (e) {
      fail(p.path, `JSON-LD does not parse: ${e.message}`);
      continue;
    }
    for (const r of relativeUrls(data)) fail(p.path, `JSON-LD URL is not absolute: ${r}`);
    if (data['@type'] === 'WebSite' && data.potentialAction) {
      fail(p.path, 'WebSite JSON-LD still has potentialAction');
    }
  }
  if (/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(p.html)) {
    fail(p.path, 'references a Google Fonts host');
  }
}

// -------------------------------------------------- title and description

function checkUnique(field) {
  const seen = new Map();
  for (const p of indexable) {
    const v = p[field];
    if (v === undefined) continue;
    if (seen.has(v)) fail(p.path, `${field} duplicates ${seen.get(v)}: "${v}"`);
    else seen.set(v, p.path);
  }
}

for (const p of indexable) {
  if (!p.title) fail(p.path, 'no <title>');
  else if (chars(p.title) < 30 || chars(p.title) > 60) {
    fail(p.path, `title is ${chars(p.title)} chars (30–60): "${p.title}"`);
  }
  if (!p.description) fail(p.path, 'no meta description');
  else {
    const n = chars(p.description);
    if (n < 70 || n > 160) fail(p.path, `description is ${n} chars (70–160): "${p.description}"`);
    if (p.description.includes('…')) fail(p.path, 'description contains "…"');
  }
}
checkUnique('title');
checkUnique('description');

const home = pages.find((p) => p.path === '/');
if (!home) fail('/', 'home page missing');
if (notFound) {
  const n = chars(notFound.description ?? '');
  if (n < 70 || n > 160) fail('/404.html', `description is ${n} chars (70–160)`);
  if (home && notFound.description === home.description) {
    fail('/404.html', 'description is the same as the home description');
  }
}

// ------------------------------------------------------------ format URLs

// The built format pages must equal the frozen snapshot, read from the TS
// source by regex (plain Node can't import it).
const snapshotSrc = readFileSync(join(webRoot, 'src', 'lib', 'formatUrls.ts'), 'utf8');
const snapshot = new Set(
  [...snapshotSrc.matchAll(/'(\/brands\/[^']+\/formats\/[^']+\/)'/g)].map((m) => m[1]),
);
const builtFormats = new Set(
  pages.map((p) => p.path).filter((path) => /^\/brands\/[^/]+\/formats\/[^/]+\/$/.test(path)),
);
if (snapshot.size === 0) fail('formatUrls.ts', 'no URLs found');
for (const u of builtFormats) if (!snapshot.has(u)) fail(u, 'built but not in formatUrls.ts');
for (const u of snapshot) if (!builtFormats.has(u)) fail(u, 'in formatUrls.ts but not built');

// ------------------------------------------------------------------- icons

/** Width and height from a PNG's IHDR chunk, or undefined if not a PNG. */
function pngSize(buf) {
  if (buf.length < 24 || buf.toString('latin1', 1, 4) !== 'PNG') return undefined;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const ICON_LINKS = [
  ['icon', '/favicon.ico'],
  ['icon', '/favicon.svg'],
  ['apple-touch-icon', '/apple-touch-icon.png'],
  ['manifest', '/site.webmanifest'],
];
for (const p of allPages.filter((p) => !p.redirectStub)) {
  const links = tags(p.html, 'link');
  for (const [rel, href] of ICON_LINKS) {
    if (!links.some((l) => l.rel === rel && l.href === href)) {
      fail(p.path, `no <link rel="${rel}" href="${href}">`);
    }
  }
}

const asset = (name) => {
  const f = join(dist, name);
  if (!existsSync(f)) {
    fail(`/${name}`, 'missing');
    return undefined;
  }
  return readFileSync(f);
};
const ico = asset('favicon.ico');
if (ico) {
  const sizes = [];
  for (let i = 0; i < ico.readUInt16LE(4); i++) sizes.push(ico.readUInt8(6 + 16 * i) || 256);
  if (ico.readUInt16LE(2) !== 1 || sizes.join() !== '16,32,48') {
    fail('/favicon.ico', `expected an ICO with 16/32/48 images, got [${sizes}]`);
  }
}
for (const [name, size] of [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  const buf = asset(name);
  const dim = buf && pngSize(buf);
  if (buf && (!dim || dim.width !== size || dim.height !== size)) {
    fail(`/${name}`, `expected a ${size}x${size} PNG`);
  }
}
const manifestBuf = asset('site.webmanifest');
if (manifestBuf) {
  const srcs = (JSON.parse(manifestBuf.toString('utf8')).icons ?? []).map((i) => i.src);
  for (const src of ['/icon-192.png', '/icon-512.png']) {
    if (!srcs.includes(src)) fail('/site.webmanifest', `does not list ${src}`);
  }
}
const homeLd = home?.jsonLd.map((b) => JSON.parse(b)) ?? [];
const org = homeLd.find((d) => d['@type'] === 'Organization');
if (org?.logo !== 'https://guitarserials.org/icon-512.png') {
  fail('/', `Organization logo is ${org?.logo}, expected the 512 PNG`);
}

// --------------------------------------------------------- social images

const OG_MAX_BYTES = 300 * 1024;
function checkOgImage(name) {
  const buf = asset(name);
  if (!buf) return;
  const dim = pngSize(buf);
  if (!dim || dim.width !== 1200 || dim.height !== 630) {
    fail(
      `/${name}`,
      `expected a 1200x630 PNG, got ${dim ? `${dim.width}x${dim.height}` : 'not a PNG'}`,
    );
  }
  if (buf.length > OG_MAX_BYTES) fail(`/${name}`, `${buf.length} bytes, over 300 KB`);
}
checkOgImage('og-default.png');

// Brand labels (seoLabel ?? label) by slug, read from brands.ts by regex.
const brandsSrc = readFileSync(join(webRoot, 'src', 'lib', 'brands.ts'), 'utf8');
const brandLabels = new Map();
for (const block of brandsSrc
  .slice(brandsSrc.indexOf('export const BRANDS'))
  .split(/\n\s*\{/)
  .slice(1)) {
  const str = (key) => block.match(new RegExp(`\\b${key}: '([^']*)'`))?.[1];
  if (str('slug')) brandLabels.set(str('slug'), str('seoLabel') ?? str('label'));
}
if (brandLabels.size === 0) fail('brands.ts', 'no brands found');
for (const slug of brandLabels.keys()) checkOgImage(`og/${slug}.png`);

for (const p of allPages.filter((p) => !p.redirectStub)) {
  const slug = p.path.match(/^\/brands\/([^/]+)\//)?.[1];
  if (!slug) continue;
  const image = metaProp(p.html, 'og:image');
  const alt = metaProp(p.html, 'og:image:alt') ?? '';
  if (image !== `${SITE}/og/${slug}.png`) fail(p.path, `og:image is ${image}`);
  const label = brandLabels.get(slug);
  if (!label || !alt.startsWith(label))
    fail(p.path, `og:image:alt "${alt}" does not start with "${label}"`);
}

// ----------------------------------------------------------------- sitemap

const sitemapFile = join(dist, 'sitemap-0.xml');
if (!existsSync(sitemapFile)) fail('sitemap-0.xml', 'missing');
else {
  const xml = readFileSync(sitemapFile, 'utf8');
  if (/<priority>/.test(xml)) fail('sitemap-0.xml', 'has <priority>');
  if (/<changefreq>/.test(xml)) fail('sitemap-0.xml', 'has <changefreq>');
  const urls = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => ({
    loc: decode(m[1].match(/<loc>([^<]*)<\/loc>/)?.[1] ?? ''),
    lastmod: m[1].match(/<lastmod>([^<]*)<\/lastmod>/)?.[1],
  }));
  for (const { loc, lastmod } of urls) {
    const declared = contentDateFor(loc);
    if (!declared) fail(loc, 'sitemap URL has no declared content date');
    // sitemap@9 normalises dates to ISO timestamps; compare the date part.
    else if (lastmod?.slice(0, 10) !== declared) {
      fail(loc, `sitemap lastmod ${lastmod} is not the declared date ${declared}`);
    }
  }
  const inSitemap = new Set(urls.map((u) => u.loc));
  const expected = new Set(indexable.map((p) => SITE + p.path));
  for (const u of inSitemap) if (!expected.has(u)) fail(u, 'in the sitemap but not indexable');
  for (const u of expected) if (!inSitemap.has(u)) fail(u, 'indexable but not in the sitemap');
}

// ------------------------------------------------------------------ report

if (failures.length > 0) {
  console.error(`audit-dist: ${failures.length} failure(s)`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`audit-dist: OK (${allPages.length} pages, ${indexable.length} indexable)`);
