#!/usr/bin/env node
/**
 * Generate the site icons from apps/web/public/favicon.svg:
 *
 *   favicon.ico           16, 32 and 48 px PNGs packed into one ICO
 *   apple-touch-icon.png  180 px, square corners (iOS rounds them itself)
 *   icon-192.png          listed in site.webmanifest
 *   icon-512.png          listed in site.webmanifest; the Organization logo
 *   site.webmanifest
 *
 * Chromium (Playwright's, already installed) rasterises the SVG, so no image
 * library is needed. Outputs are committed; rerun when favicon.svg changes:
 *
 *   node scripts/generate-icons.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { launchChromium, repoRoot } from './launch-chromium.mjs';

const publicDir = resolve(repoRoot, 'apps', 'web', 'public');
const svg = readFileSync(resolve(publicDir, 'favicon.svg'), 'utf8');
// Full-bleed variant for the Apple touch icon: no transparent corners.
const squareSvg = svg.replace(/\srx="[^"]*"/, '');

const browser = await launchChromium();
const page = await browser.newPage();

async function render(source, size) {
  await page.setViewportSize({ width: size, height: size });
  const sized = source.replace('<svg ', `<svg width="${size}" height="${size}" `);
  await page.setContent(
    `<!doctype html><html><body style="margin:0;background:transparent">${sized}</body></html>`,
  );
  return page.screenshot({
    type: 'png',
    omitBackground: true,
    clip: { x: 0, y: 0, width: size, height: size },
  });
}

/**
 * Pack PNG images into an ICO: a 6-byte ICONDIR, one 16-byte ICONDIRENTRY
 * per image, then the PNG payloads (PNG-in-ICO, supported since Vista).
 */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, e); // width
    header.writeUInt8(size >= 256 ? 0 : size, e + 1); // height
    header.writeUInt8(0, e + 2); // palette colours
    header.writeUInt8(0, e + 3); // reserved
    header.writeUInt16LE(1, e + 4); // colour planes
    header.writeUInt16LE(32, e + 6); // bits per pixel
    header.writeUInt32LE(png.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.png)]);
}

const write = (name, data) => {
  writeFileSync(resolve(publicDir, name), data);
  console.log(`Wrote apps/web/public/${name} (${data.length} bytes)`);
};

const icoImages = [];
for (const size of [16, 32, 48]) icoImages.push({ size, png: await render(svg, size) });
write('favicon.ico', ico(icoImages));
write('apple-touch-icon.png', await render(squareSvg, 180));
write('icon-192.png', await render(svg, 192));
write('icon-512.png', await render(svg, 512));
await browser.close();

const manifest = {
  name: 'guitarserials.org',
  short_name: 'guitarserials',
  description: 'A free guitar serial number decoder.',
  start_url: '/',
  display: 'browser',
  background_color: '#faf6ec',
  theme_color: '#14100a',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
  ],
};
write('site.webmanifest', `${JSON.stringify(manifest, null, 2)}\n`);
