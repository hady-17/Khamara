import { choose, expect, fillCheckout, t, test } from './helpers';

const ar = t('ar');
const PRODUCT = '/ar/products/ivory-panel-abaya';

/** Pages a visitor sees, in Arabic: they must read right to left and fit the screen. */
const PAGES = [
  '/ar',
  '/ar/products',
  PRODUCT,
  '/ar/cart',
  '/ar/checkout',
  '/ar/auth/login',
  '/ar/auth/register',
  '/ar/auth/forgot-password',
];

test.describe('Arabic reads right to left', () => {
  for (const path of PAGES) {
    test(`${path} is RTL, in Arabic, and fits the screen`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
      await expect(page.locator('h1, h2').first()).toBeVisible();
      // Nothing may push the page wider than the screen (a sign of a layout that isn't mirrored).
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, 'the page scrolls sideways').toBeLessThanOrEqual(1);
      // No English left over: the main heading has Arabic letters in it.
      expect(await page.locator('h1, h2').first().innerText()).toMatch(/[؀-ۿ]/);
    });
  }

  test('the language switch goes both ways and keeps the page', async ({ page }) => {
    await page.goto(PRODUCT);
    await page.getByRole('link', { name: 'English' }).first().click();
    await expect(page).toHaveURL(/\/en\/products\/ivory-panel-abaya$/);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await page.getByRole('link', { name: 'العربية' }).first().click();
    await expect(page).toHaveURL(/\/ar\/products\/ivory-panel-abaya$/);
  });

  test('a guest can buy in Arabic', async ({ page }) => {
    await page.goto(PRODUCT);
    await choose(page, '56');
    await page.getByRole('button', { name: ar.Product.add }).click();
    await page.getByRole('dialog').getByRole('link', { name: ar.Cart.checkout }).click();
    await expect(page).toHaveURL(/\/ar\/checkout$/);
    await fillCheckout(page, 'ar');
    await page.getByRole('button', { name: ar.Checkout.place }).click();
    await expect(page.getByRole('heading', { name: /^شكراً/ })).toBeVisible();
  });

  test('form problems are shown in Arabic', async ({ page }) => {
    await page.goto(PRODUCT);
    await choose(page, '56');
    await page.getByRole('button', { name: ar.Product.add }).click();
    await page.goto('/ar/checkout');
    await page.getByRole('button', { name: ar.Checkout.place }).click();
    await expect(page.getByText(ar.Checkout.errorSummary)).toBeVisible();
    await expect(page.getByText(ar.Forms.errors.required).first()).toBeVisible();
  });
});

test.describe('the same words exist in both languages', () => {
  /** Every key in English must be in Arabic and the other way round, with the same placeholders. */
  const keys = (value: unknown, prefix = ''): string[] =>
    typeof value === 'object' && value !== null
      ? Object.entries(value).flatMap(([k, v]) => keys(v, `${prefix}${k}.`))
      : [prefix.slice(0, -1)];
  const text = (value: unknown, path: string): string =>
    String(path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], value));
  /** The variables and tags a message uses, reading {count, plural, one {…} other {{n} …}} properly. */
  const placeholders = (message: string): string => {
    const found = new Set<string>();
    for (const tag of message.matchAll(/<(\w+)>/g)) found.add(`<${tag[1]}>`);
    /** The text between the braces that open at `start`, and where they close. */
    const group = (text: string, start: number) => {
      let depth = 1;
      let end = start + 1;
      while (end < text.length && depth > 0) {
        depth += text[end] === '{' ? 1 : text[end] === '}' ? -1 : 0;
        end++;
      }
      return { inner: text.slice(start + 1, end - 1), end };
    };
    const scan = (text: string) => {
      for (let i = 0; i < text.length; i++) {
        if (text[i] !== '{') continue;
        const { inner, end } = group(text, i);
        const comma = inner.indexOf(',');
        found.add((comma < 0 ? inner : inner.slice(0, comma)).trim());
        if (comma >= 0) {
          // A plural or select: `one {…} other {…}`. Each branch is text that may use more variables.
          const branches = inner.slice(inner.indexOf(',', comma + 1) + 1);
          for (let k = 0; k < branches.length; k++) {
            if (branches[k] !== '{') continue;
            const branch = group(branches, k);
            scan(branch.inner);
            k = branch.end - 1;
          }
        }
        i = end - 1;
      }
    };
    scan(message);
    return [...found].sort().join(',');
  };

  test('no key is missing from either language', () => {
    const english = keys(t('en')).sort();
    const arabic = keys(t('ar')).sort();
    expect(
      english.filter((k) => !arabic.includes(k)),
      'in English only',
    ).toEqual([]);
    expect(
      arabic.filter((k) => !english.includes(k)),
      'in Arabic only',
    ).toEqual([]);
  });

  test('every Arabic message uses the same {placeholders} as the English one', () => {
    const mismatched = keys(t('en')).filter(
      (k) => placeholders(text(t('en'), k)) !== placeholders(text(t('ar'), k)),
    );
    expect(mismatched).toEqual([]);
  });

  test('no Arabic message is left as the English text', () => {
    const same = keys(t('en')).filter((k) => {
      const e = text(t('en'), k);
      return e.length > 12 && /[a-z]{4}/i.test(e) && e === text(t('ar'), k);
    });
    expect(same).toEqual([]);
  });
});
