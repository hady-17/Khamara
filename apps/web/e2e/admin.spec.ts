import { type Page } from '@playwright/test';
import { expect, signInAsOwner, t, test } from './helpers';

const en = t('en');
const a = en.Admin;
const PIN = '1234'; // the demo PIN the mock accepts

/** The PIN dialog: a reason first (when it asks for one), then the PIN. */
async function confirmWithPin(
  page: Page,
  { reason, pin = PIN }: { reason?: string; pin?: string },
) {
  const dialog = page.getByRole('dialog');
  if (reason !== undefined) await dialog.getByLabel(a.pin.reasonLabel).fill(reason);
  await dialog.getByLabel(a.pin.label, { exact: true }).fill(pin);
  await dialog.getByRole('button', { name: a.pin.confirm }).click();
}

test.describe('signing in to the admin', () => {
  test('a customer is told they have no access', async ({ page }) => {
    await page.goto('/en/auth/login?next=/admin');
    await page.getByLabel(en.Auth.email).fill('demo@khamara.test');
    await page.getByLabel(en.Auth.password, { exact: true }).fill('any-password-1');
    await page.locator('form').getByRole('button', { name: en.Auth.signIn }).click();
    await expect(page).toHaveURL(/\/en\/admin$/);
    await expect(page.getByRole('heading', { name: a.noAccessTitle })).toBeVisible();
  });

  test('the owner sees the whole menu', async ({ page, isMobile }) => {
    await signInAsOwner(page);
    // On a phone the menu is a drawer.
    if (isMobile) await page.getByRole('button', { name: en.Nav.menu }).click();
    const menu = page.getByRole('navigation', { name: a.title });
    for (const item of [a.nav.products, a.nav.orders, a.nav.inventory, a.nav.roles, a.nav.audit]) {
      await expect(menu.getByRole('link', { name: item })).toBeVisible();
    }
  });
});

test.describe('adding a product with stock for each colour and size', () => {
  test('red in 56 with 100 and yellow in 55 with 50, and nothing else', async ({ page }) => {
    await signInAsOwner(page);
    await page.goto('/en/admin/products/new');

    const p = a.products;
    await page.getByLabel(p.nameEn).fill('E2E Test Abaya');
    await page.getByLabel(p.nameAr).fill('عباية اختبار');
    await page.getByLabel(p.category).selectOption({ index: 1 });
    await page.getByLabel(p.priceLabel).fill('55');

    // Colours: two known ones; sizes: one known, one typed in.
    for (const color of ['Red', 'Yellow']) {
      await page.locator('label', { hasText: color }).first().click();
    }
    await page.locator('label', { has: page.getByRole('checkbox', { name: '56' }) }).click();
    await page.getByRole('textbox', { name: p.otherSize }).fill('55');
    await page.getByRole('button', { name: p.addOther }).nth(1).click();

    // The grid shows a box for every colour and size; fill only the two that are made.
    await expect(page.getByText(p.quantitiesHint)).toBeVisible();
    await page.getByLabel(`${p.piecesIn} Red 56`).fill('100');
    await page.getByLabel(`${p.piecesIn} Yellow 55`).fill('50');

    await page.getByRole('button', { name: p.create }).click();
    await expect(page).toHaveURL(/\/en\/admin\/products\/[0-9a-f-]+$/);

    const variants = page.locator('table').last();
    await expect(variants.getByRole('row', { name: /Red.*56.*100/ })).toBeVisible();
    await expect(variants.getByRole('row', { name: /Yellow.*55.*50/ })).toBeVisible();
    await expect(variants.getByRole('row', { name: /Red.*55/ })).toHaveCount(0);
    await expect(variants.getByRole('row', { name: /Yellow.*56/ })).toHaveCount(0);
  });

  test('asks for at least one number, and points at a bad one', async ({ page }) => {
    await signInAsOwner(page);
    await page.goto('/en/admin/products/new');
    const p = a.products;
    await page.getByLabel(p.nameEn).fill('E2E Test');
    await page.getByLabel(p.nameAr).fill('اختبار');
    await page.getByLabel(p.category).selectOption({ index: 1 });
    await page.getByLabel(p.priceLabel).fill('55');
    await page.getByRole('button', { name: p.create }).click();
    await expect(page.getByText(p.pickOne)).toBeVisible();

    await page.locator('label', { hasText: 'Red' }).first().click();
    await page.locator('label', { has: page.getByRole('checkbox', { name: '56' }) }).click();
    await page.getByRole('button', { name: p.create }).click();
    await expect(page.getByText(p.noQuantities)).toBeVisible();

    await page.getByLabel(`${p.piecesIn} Red 56`).fill('ten');
    await page.getByRole('button', { name: p.create }).click();
    await expect(page.getByText(p.badQuantity)).toBeVisible();
    await expect(page.getByLabel(`${p.piecesIn} Red 56`)).toBeFocused();
  });
});

test.describe('changing what exists needs the PIN and a reason', () => {
  async function openFirstProduct(page: Page) {
    await signInAsOwner(page);
    await page.goto('/en/admin/products');
    await page
      .getByRole('link', { name: /Ivory Panel Abaya/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/admin\/products\/[0-9a-f-]+$/);
  }

  test('saving the details: needs a reason, a wrong PIN stays in the dialog, the right one saves', async ({
    page,
  }) => {
    await openFirstProduct(page);
    await page.getByLabel(a.products.nameEn).fill('Ivory Panel Abaya (edited)');
    await page.getByRole('button', { name: en.Forms.save }).first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: a.products.guard.saveTitle })).toBeVisible();
    await expect(dialog.getByLabel(a.pin.reasonLabel)).toBeVisible();

    await confirmWithPin(page, { reason: 'ok' }); // too short
    await expect(dialog.getByText(a.pin.reasonInvalid)).toBeVisible();
    await confirmWithPin(page, { reason: 'Fixing the title', pin: '0000' });
    await expect(dialog.getByText(a.pin.wrong)).toBeVisible();
    await expect(dialog).toBeVisible();

    await confirmWithPin(page, { reason: 'Fixing the title' });
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(en.Forms.saved)).toBeVisible();
    await page.reload();
    await expect(page.getByLabel(a.products.nameEn)).toHaveValue('Ivory Panel Abaya (edited)');
  });

  test('cancelling the dialog changes nothing', async ({ page }) => {
    await openFirstProduct(page);
    await page.getByLabel(a.products.nameEn).fill('Should not be saved');
    await page.getByRole('button', { name: en.Forms.save }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: a.pin.cancel }).click();
    await page.reload();
    await expect(page.getByLabel(a.products.nameEn)).toHaveValue('Ivory Panel Abaya');
  });

  test('taking a size off sale asks too, and cancelling puts the box back', async ({ page }) => {
    await openFirstProduct(page);
    const box = page.getByRole('checkbox', { name: new RegExp(`${a.products.onSale}, `) }).first();
    await expect(box).toBeChecked();
    await box.click();
    const dialog = page.getByRole('dialog');
    await expect(
      dialog.getByRole('heading', { name: a.products.guard.variantTitle }),
    ).toBeVisible();
    await dialog.getByRole('button', { name: a.pin.cancel }).click();
    await expect(box).toBeChecked();

    await box.click();
    await confirmWithPin(page, { reason: 'Not made any more' });
    await expect(page.getByText(en.Forms.saved)).toBeVisible();
    await expect(box).not.toBeChecked();
  });

  test('deleting a size or colour asks twice: are you sure, then the PIN', async ({ page }) => {
    await openFirstProduct(page);
    const rows = page.locator('table').last().getByRole('row');
    const before = await rows.count();
    await page
      .getByRole('button', { name: /Delete/ })
      .last()
      .click()
      .catch(() => undefined);
    await page.locator('table').last().getByRole('button', { name: a.remove }).first().click();
    await page.locator('table').last().getByRole('button', { name: a.remove }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(
      dialog.getByRole('heading', { name: a.products.guard.variantRemoveTitle }),
    ).toBeVisible();
    await confirmWithPin(page, { reason: 'Wrong size added by mistake' });
    await expect(rows).toHaveCount(before - 1);
  });

  test('deleting the product needs the PIN and a reason', async ({ page }) => {
    await openFirstProduct(page);
    await page.getByRole('button', { name: a.remove }).last().click();
    await page.getByRole('button', { name: a.remove }).last().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: a.products.guard.deleteTitle })).toBeVisible();
    await confirmWithPin(page, { reason: 'Discontinued' });
    await expect(page).toHaveURL(/\/en\/admin\/products$/);
    await expect(page.getByRole('link', { name: /Ivory Panel Abaya/ })).toHaveCount(0);
  });

  test('changing a stock count needs only the PIN', async ({ page }) => {
    await signInAsOwner(page);
    await page.goto('/en/admin/inventory');
    await page.getByRole('button', { name: a.inventory.change }).first().click();
    await page.getByLabel(a.inventory.amount).fill('5');
    await page.getByRole('button', { name: en.Forms.save }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: a.inventory.pinTitle })).toBeVisible();
    await expect(dialog.getByLabel(a.pin.reasonLabel)).toHaveCount(0);
    await confirmWithPin(page, {});
    await expect(dialog).toHaveCount(0);
  });
});
