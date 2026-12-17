import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';
import { contentDateFor } from './src/lib/pageDates.mjs';

export default defineConfig({
  site: 'https://guitarserials.org',
  trailingSlash: 'always',
  /*
   * Self-hosted fonts through the Astro 6 Fonts API: the Google provider
   * downloads the files at build time and serves them from /_astro/fonts,
   * so pages make no third-party font requests. Each family registers a
   * hashed name behind its cssVariable; global.css points the Tailwind
   * --font-serif/--font-sans/--font-mono theme variables at these.
   */
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'EB Garamond',
      cssVariable: '--font-garamond',
      weights: [400, 500, 600, 700],
      styles: ['normal', 'italic'],
      fallbacks: ['Georgia', 'serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'Inter',
      cssVariable: '--font-inter',
      weights: [400, 500, 600, 700],
      styles: ['normal'],
      fallbacks: ['system-ui', 'sans-serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'JetBrains Mono',
      cssVariable: '--font-jbmono',
      weights: [400, 500],
      styles: ['normal'],
      fallbacks: ['ui-monospace', 'monospace'],
    },
  ],
  integrations: [
    react(),
    sitemap({
      filter: (page) => !page.endsWith('/find-serial/'),
      /*
       * lastmod is the page's declared content date (src/lib/pageDates.mjs):
       * PAGE_DATES for static pages, LAST_REVIEWED[slug] for a brand page and
       * its format pages. A URL with no declared date fails the build rather
       * than getting the build time. No priority or changefreq: Google
       * ignores both.
       */
      serialize(item) {
        const date = contentDateFor(item.url);
        if (!date) {
          throw new Error(
            `No declared content date for ${item.url}; add it to src/lib/pageDates.mjs`,
          );
        }
        item.lastmod = date;
        return item;
      },
    }),
  ],
});
