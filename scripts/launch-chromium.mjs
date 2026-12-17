/**
 * Launch Playwright's Chromium for the asset generators (generate-og.mjs,
 * generate-icons.mjs) without installing anything.
 *
 * The `playwright` package is a transitive of `@playwright/test` (installed
 * in apps/web); in the pnpm workspace it lives in the root .pnpm store, so it
 * is resolved from the repo root. If the browser build that Playwright
 * expects isn't installed, the newest Chromium under ~/.cache/ms-playwright
 * is used instead, or the one named by PLAYWRIGHT_CHROMIUM_PATH.
 */
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function loadPlaywright() {
  const direct = resolve(repoRoot, 'node_modules/playwright/index.mjs');
  if (existsSync(direct)) return import(pathToFileURL(direct).toString());
  const store = resolve(repoRoot, 'node_modules/.pnpm');
  const dir = readdirSync(store).find((d) => /^playwright@\d/.test(d));
  if (!dir) throw new Error('playwright is not installed; run pnpm install');
  return import(pathToFileURL(join(store, dir, 'node_modules/playwright/index.mjs')).toString());
}

function fallbackExecutable() {
  if (process.env.PLAYWRIGHT_CHROMIUM_PATH) return process.env.PLAYWRIGHT_CHROMIUM_PATH;
  const cache = join(homedir(), '.cache', 'ms-playwright');
  if (!existsSync(cache)) return undefined;
  const builds = readdirSync(cache)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
  for (const b of builds) {
    const exe = join(cache, b, 'chrome-linux64', 'chrome');
    if (existsSync(exe)) return exe;
  }
  return undefined;
}

export async function launchChromium() {
  const { chromium } = await loadPlaywright();
  try {
    return await chromium.launch();
  } catch (err) {
    const executablePath = fallbackExecutable();
    if (!executablePath) throw err;
    console.warn(`Default Chromium unavailable; using ${executablePath}`);
    return chromium.launch({ executablePath });
  }
}
