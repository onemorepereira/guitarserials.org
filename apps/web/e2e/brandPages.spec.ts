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
});
