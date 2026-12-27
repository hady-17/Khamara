import { choose, expect, fillCheckout, t, test } from './helpers';

const en = t('en');
const PRODUCT = '/en/products/ivory-panel-abaya'; // size 56: 2 in stock, 58: sold out

test.describe('buying as a guest', () => {
  test('a piece goes into the cart, through checkout, and the cart empties', async ({ page }) => {
    await page.goto(PRODUCT);
    await choose(page, '56');
    await page.getByRole('button', { name: en.Product.add }).click();

    const cart = page.getByRole('dialog');
    await expect(cart.getByRole('heading', { name: en.Cart.title })).toBeVisible();
    await expect(cart.getByText('Ivory Panel Abaya')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cart, 1 item' })).toBeVisible();

    await cart.getByRole('link', { name: en.Cart.checkout }).click();
    await expect(page).toHaveURL(/\/en\/checkout$/);
    await fillCheckout(page, 'en');
    await page.getByRole('button', { name: en.Checkout.place }).click();

    await expect(page.getByRole('heading', { name: 'Thank you, Test Buyer' })).toBeVisible();
    await expect(page.getByText(/Your order number is/)).toBeVisible();
    await page.goto('/en');
    await expect(page.getByRole('button', { name: 'Cart, empty' })).toBeVisible();
  });

  test('asks which size before adding, and offers no sold-out size', async ({ page }) => {
    await page.goto(PRODUCT);
    await page.getByRole('button', { name: en.Product.add }).click();
    await expect(page.getByText(en.Product.chooseSize)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('radio', { name: '58, sold out' })).toBeDisabled();
  });

  test('stops at what is in stock', async ({ page }) => {
    await page.goto(PRODUCT);
    await choose(page, '56'); // 2 in stock
    const add = page.getByRole('button', { name: en.Product.add });
    await add.click();
    await page.getByRole('dialog').getByRole('button', { name: en.Nav.close }).click();
    await add.click();
    await page.getByRole('dialog').getByRole('button', { name: en.Nav.close }).click();
    await expect(page.getByText(en.Product.maxInCart)).toBeVisible();
    await expect(add).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Cart, 2 items' })).toBeVisible();
  });

  test('the cart page changes quantity and removes a piece', async ({ page }) => {
    await page.goto(PRODUCT);
    await choose(page, '54');
    await page.getByRole('button', { name: en.Product.add }).click();
    await page.getByRole('dialog').getByRole('button', { name: en.Nav.close }).click();

    await page.goto('/en/cart');
    await expect(page.getByRole('heading', { name: en.Cart.title })).toBeVisible();
    await page.getByRole('button', { name: en.Cart.increase }).first().click();
    await expect(page.getByRole('button', { name: 'Cart, 2 items' })).toBeVisible();
    await page.getByRole('button', { name: en.Cart.decrease }).first().click();
    await expect(page.getByRole('button', { name: 'Cart, 1 item' })).toBeVisible();

    await page
      .getByRole('button', { name: /Remove Ivory Panel Abaya/ })
      .first()
      .click();
    await expect(page.getByRole('heading', { name: en.Cart.emptyTitle })).toBeVisible();
  });

  test('keeps the cart when the page is reloaded', async ({ page }) => {
    await page.goto(PRODUCT);
    await choose(page, '52');
    await page.getByRole('button', { name: en.Product.add }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Cart, 1 item' })).toBeVisible();
  });
});

test.describe('checkout checks the form', () => {
  test('shows what to fix and moves to the first problem', async ({ page }) => {
    await page.goto(PRODUCT);
    await choose(page, '56');
    await page.getByRole('button', { name: en.Product.add }).click();
    await page.goto('/en/checkout');
    await page.getByRole('button', { name: en.Checkout.place }).click();

    await expect(page.getByText(en.Checkout.errorSummary)).toBeVisible();
    await expect(page.getByLabel(en.Checkout.fullName)).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel(en.Checkout.fullName)).toBeFocused();
    await expect(page.getByText(en.Forms.errors.required).first()).toBeVisible();
  });

  test('refuses a phone number that is not a Lebanese mobile', async ({ page }) => {
    await page.goto(PRODUCT);
    await choose(page, '56');
    await page.getByRole('button', { name: en.Product.add }).click();
    await page.goto('/en/checkout');
    await fillCheckout(page, 'en');
    await page.getByLabel(en.Checkout.phone).fill('12345');
    await page.getByRole('button', { name: en.Checkout.place }).click();
    await expect(page.getByText(en.Forms.errors.phone)).toBeVisible();
  });

  test('an empty cart says so instead of showing the form', async ({ page }) => {
    await page.goto('/en/checkout');
    await expect(page.getByRole('heading', { name: en.Cart.emptyTitle })).toBeVisible();
    await expect(page.getByLabel(en.Checkout.fullName)).toHaveCount(0);
  });
});

test.describe('finding things', () => {
  test('the listing links to a product, and an unknown product is a proper 404', async ({
    page,
  }) => {
    await page.goto('/en/products');
    await page
      .getByRole('link', { name: /Navy Satin Abaya/ })
      .first()
      .click();
    await expect(page).toHaveURL(/navy-satin-abaya/);
    await expect(page.getByRole('heading', { name: 'Navy Satin Abaya' })).toBeVisible();

    const missing = await page.goto('/en/products/no-such-abaya');
    expect(missing?.status()).toBe(404);
  });

  test('search finds a product by name', async ({ page, isMobile }) => {
    await page.goto('/en');
    // On a phone the search box is inside the menu.
    if (isMobile) await page.getByRole('button', { name: en.Nav.menu }).click();
    const box = page.getByRole('searchbox', { name: en.Search.label }).first();
    await box.fill('navy');
    await box.press('Enter');
    await expect(page.getByRole('link', { name: /Navy Satin Abaya/ }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Ivory Panel Abaya/ })).toHaveCount(0);
  });
});

test.describe('every screen width can reach search', () => {
  // Between the phone menu and the full header there used to be a gap with neither.
  for (const width of [360, 412, 768, 1023, 1024, 1100, 1180, 1279, 1280, 1440]) {
    test(`at ${width}px wide`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/en');
      const search = page.getByRole('searchbox', { name: en.Search.label }).first();
      const menu = page.getByRole('button', { name: en.Nav.menu });
      expect((await search.isVisible()) || (await menu.isVisible()), 'no way to search').toBe(true);
    });
  }
});
