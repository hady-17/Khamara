import AxeBuilder from '@axe-core/playwright';
import { type Page } from '@playwright/test';
import { choose, expect, signInAsOwner, t, test } from './helpers';

/**
 * Automated checks against WCAG 2.1 A and AA. They find the mechanical problems (missing
 * names, contrast, headings, landmarks); they don't replace trying the shop with a screen reader.
 */
async function scan(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const report = results.violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(' '))
        .join('\n    ')}`,
  );
  expect(report, `${page.url()} has accessibility problems`).toEqual([]);
}

for (const locale of ['en', 'ar'] as const) {
  const m = t(locale);

  test.describe(`${locale}: the shop`, () => {
    test('home, listing and a product', async ({ page }) => {
      for (const path of [
        `/${locale}`,
        `/${locale}/products`,
        `/${locale}/products/ivory-panel-abaya`,
      ]) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        await scan(page);
      }
    });

    test('the cart, the open cart drawer and checkout', async ({ page }) => {
      await page.goto(`/${locale}/products/ivory-panel-abaya`);
      await choose(page, '56');
      await page.getByRole('button', { name: m.Product.add }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await scan(page);
      await page.goto(`/${locale}/cart`);
      await page.waitForLoadState('networkidle');
      await scan(page);
      await page.goto(`/${locale}/checkout`);
      await page.waitForLoadState('networkidle');
      await scan(page);
    });

    test('sign in, register and password reset', async ({ page }) => {
      for (const path of [
        'auth/login',
        'auth/register',
        'auth/forgot-password',
        'auth/reset-password',
      ]) {
        await page.goto(`/${locale}/${path}`);
        await page.waitForLoadState('networkidle');
        await scan(page);
      }
    });

    test('an empty cart and checkout', async ({ page }) => {
      for (const path of ['cart', 'checkout']) {
        await page.goto(`/${locale}/${path}`);
        await page.waitForLoadState('networkidle');
        await scan(page);
      }
    });
  });
}

test.describe('the admin', () => {
  test('main screens', async ({ page }) => {
    // Twelve screens, each loaded and scanned.
    test.setTimeout(150_000);
    await signInAsOwner(page);
    for (const path of [
      '',
      '/orders',
      '/products',
      '/products/new',
      '/inventory',
      '/customers',
      '/shipping',
      '/settings',
      '/audit-log',
      '/staff',
      '/roles',
      '/security',
    ]) {
      await page.goto(`/en/admin${path}`);
      await page.waitForLoadState('networkidle');
      await scan(page);
    }
  });

  test('the PIN and reason dialog', async ({ page }) => {
    await signInAsOwner(page);
    await page.goto('/en/admin/products');
    await page
      .getByRole('link', { name: /Ivory Panel Abaya/ })
      .first()
      .click();
    await page.getByLabel(t('en').Admin.products.nameEn).fill('Ivory Panel Abaya 2');
    await page
      .getByRole('button', { name: t('en').Forms.save })
      .first()
      .click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await scan(page);
  });
});
