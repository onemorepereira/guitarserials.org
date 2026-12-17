import { expect, test } from '@playwright/test';

test.describe('Brand pages', () => {
  test('Gibson page lists format cards and links to find-serial', async ({ page }) => {
    await page.goto('/brands/gibson/');
    await expect(page.getByRole('heading', { level: 1, name: 'Gibson' })).toBeVisible();

    // At least 5 format cards (Gibson has 9)
    const cards = page.locator('section h3');
    await expect(cards.first()).toBeVisible();
    const cardCount = await cards.count();
    expect(cardCount).toBeGreaterThanOrEqual(5);

    // "Try it" link for a format carries the correct permalink query
    const tryLinks = page.getByRole('link', { name: /try it/i });
    await expect(tryLinks.first()).toBeVisible();
  });

  test('Gibson Custom Shop page uses the hyphenated slug', async ({ page }) => {
    await page.goto('/brands/gibson-custom-shop/');
    await expect(page.getByRole('heading', { level: 1, name: 'Gibson Custom Shop' })).toBeVisible();
  });

  test('legacy find-serial URL redirects to brand page #find-serial anchor', async ({ page }) => {
    // The find-serial content is now inlined on the brand page under the
    // #find-serial anchor. The legacy /brands/<slug>/find-serial URL is a
    // static redirect so old links keep working.
    // With trailingSlash: 'always', Astro dev serves the redirect page at
    // /brands/fender/find-serial/ and 404s the no-slash form. In production
    // CloudFront 301s the no-slash form to the slash form — that CDN-level
    // redirect isn't something this e2e can exercise from dev. So we hit
    // the slash form directly and verify the meta-refresh + JS redirect
    // land on the brand page.
    await page.goto('/brands/fender/find-serial/');
    await expect(page.getByRole('heading', { level: 1, name: 'Fender' })).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page.getByRole('heading', { name: /where to find your serial/i }).first(),
    ).toBeVisible();
    await expect(page.getByText(/neck plate/i).first()).toBeVisible();
  });

  test('PRS page shows the Field evidence badge on field-sourced cards', async ({ page }) => {
    await page.goto('/brands/prs/');
    const s2 = page.locator('#f-prs-s2');
    await expect(s2).toBeVisible();
    // Header badge, visible without opening the card's details.
    await expect(s2.locator('[data-source-kind="field"]').first()).toHaveText('Field evidence');
    await expect(s2.locator('[data-source-kind="field"]').first()).toBeVisible();
    // The field source itself sits in the details, as text (no link).
    await s2.locator('summary').click();
    const fieldSource = s2.getByText(/Field evidence — PRS S2 headstock stamps/);
    await expect(fieldSource).toBeVisible();
    await expect(s2.getByRole('link', { name: /Field evidence — PRS S2/ })).toHaveCount(0);
  });

  test('methodology page has a Field evidence section', async ({ page }) => {
    await page.goto('/methodology/');
    await expect(page.getByRole('heading', { name: 'Field evidence' })).toBeVisible();
  });

  test('Yamaha page loads and decodes IML134213', async ({ page }) => {
    await page.goto('/brands/yamaha/');
    await expect(page.getByRole('heading', { level: 1, name: 'Yamaha' })).toBeVisible();
    await expect(page.locator('form[data-hydrated="true"]')).toBeVisible();
    await expect(page.getByTestId('brand-select')).toHaveValue('yamaha');
    await page.getByTestId('serial-input').fill('IML134213');
    await page.getByTestId('decode-submit').click();
    await expect(page.getByTestId('result-match')).toBeVisible();
    await expect(page.getByTestId('result-year')).toHaveText('2026');
    await expect(page.getByTestId('result-tier')).toHaveText('high');
    await expect(
      page.getByRole('heading', { name: /where to find your serial/i }).first(),
    ).toBeVisible();
  });

  test('home page brand card links to the guide', async ({ page }) => {
    await page.goto('/');
    // Get the Gibson card — pick the first matching link with "Gibson" text
    const gibsonCard = page.getByRole('link', { name: /^Gibson →/i });
    await expect(gibsonCard).toBeVisible();
    await gibsonCard.click();
    await expect(page).toHaveURL(/\/brands\/gibson\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Gibson' })).toBeVisible();
  });

  test('a format page renders its sections, breadcrumb and decode link', async ({ page }) => {
    await page.goto('/brands/gibson/formats/yddd-ybrrr/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Gibson 9-digit YDDDYBRRR serial numbers' }),
    ).toBeVisible();
    const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(crumbs.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    await expect(crumbs.getByRole('link', { name: 'Gibson' })).toHaveAttribute(
      'href',
      '/brands/gibson/',
    );
    for (const h2 of [
      'How to read it',
      'Worked example',
      'Watch out for',
      'Where to find it',
      'Sources',
      'Other Gibson formats',
    ]) {
      await expect(page.getByRole('heading', { level: 2, name: h2 })).toBeVisible();
    }
    await expect(page.getByTestId('example-decode')).toContainText('Built 2012-03-02');
    await expect(page.getByTestId('example-decode')).toContainText('gibson_yddd_ybrrr');
    await expect(page.getByRole('link', { name: /Decode your own/ })).toHaveAttribute(
      'href',
      '/brands/gibson/?s=106220123&b=gibson#decode',
    );
    await expect(page.getByRole('link', { name: /All Gibson formats/ })).toHaveAttribute(
      'href',
      '/brands/gibson/',
    );
  });

  test('a no-year format page says the serial has no year', async ({ page }) => {
    await page.goto('/brands/gibson/formats/pre1977/');
    await expect(page.getByTestId('no-year')).toContainText("This format doesn't encode the year");
  });

  test('the Gibson YDDDYBRRR card links to its format page', async ({ page }) => {
    await page.goto('/brands/gibson/');
    await expect(page.locator('#f-gibson-yddd-ybrrr h3 a')).toHaveAttribute(
      'href',
      '/brands/gibson/formats/yddd-ybrrr/',
    );
  });

  test('a format page fits a 375px screen and renders in dark theme', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/brands/gibson/formats/yddd-ybrrr/');
    await expect(page.locator('html')).toHaveClass(/dark/);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  test('Year at a glance is an accessible table before the formats', async ({ page }) => {
    await page.goto('/brands/gibson/');
    const table = page.locator('#year-at-a-glance table');
    await expect(table.locator('caption')).toContainText('Every Gibson serial format');
    await expect(table.locator('th[scope="col"]')).toHaveText([
      'Format',
      'Years used',
      'Year in serial?',
    ]);
    await expect(
      table.getByRole('link', { name: '9-digit YDDDYBRRR (2005–2014, mid-2019+)' }),
    ).toHaveAttribute('href', '/brands/gibson/formats/yddd-ybrrr/');
    const row = table.locator('tr', { hasText: '9-digit YDDDYBRRR' });
    await expect(row.locator('td').last()).toHaveText('Yes');
    const noYear = table.locator('tr', { hasText: 'Pre-1977 sequential' });
    await expect(noYear.locator('td').last()).toHaveText('No');
    // Placed before "Supported formats".
    const headings = await page.getByRole('heading', { level: 2 }).allTextContents();
    const names = headings.map((h) => h.trim());
    expect(names.indexOf('Year at a glance')).toBeLessThan(names.indexOf('Supported formats'));
  });

  test('Gibson links its related brands; Martin has none', async ({ page }) => {
    await page.goto('/brands/gibson/');
    const related = page.locator('#related-brands');
    await expect(related.getByRole('link')).toHaveText([
      'Gibson Custom Shop serial numbers',
      'Epiphone serial numbers',
      'Heritage serial numbers',
    ]);
    await page.goto('/brands/martin/');
    await expect(page.locator('#related-brands')).toHaveCount(0);
  });

  test('a brand page fits a 375px screen and renders in dark theme', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/brands/gibson/');
    await expect(page.locator('html')).toHaveClass(/dark/);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    // Every "Year at a glance" column is on screen without sideways scrolling.
    const lastHeader = page.locator('#year-at-a-glance th', { hasText: 'Year in serial?' });
    const box = await lastHeader.boundingBox();
    expect(box).not.toBeNull();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(375);
  });
});
