import { readFileSync } from 'node:fs';
import { expect, test as base, type Page } from '@playwright/test';
import type en from '../src/messages/en.json';

// The words on the screen come from the app's own message files, so a change of wording
// doesn't break the tests, and a missing Arabic word does.
type Messages = typeof en;
const load = (locale: string) =>
  JSON.parse(
    readFileSync(new URL(`../src/messages/${locale}.json`, import.meta.url), 'utf8'),
  ) as Messages;

export const messages = { en: load('en'), ar: load('ar') };
export type Locale = keyof typeof messages;

/** Console errors and uncaught exceptions that a visitor's browser would show. */
const IGNORED = [/Failed to load resource.*(404|net::ERR)/i, /favicon/i];

/** Every test fails if the page logged an error: hydration mismatches show up here. */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('console', (message) => {
        const text = message.text();
        if (message.type() === 'error' && !IGNORED.some((pattern) => pattern.test(text))) {
          problems.push(`console: ${text.slice(0, 200)}`);
        }
      });
      page.on('pageerror', (error) => problems.push(`exception: ${error.message.slice(0, 200)}`));
      await use(problems);
      expect(problems, 'the page logged errors').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** The text of "{count, plural, …}" style messages isn't needed here; plain ones are. */
export const t = (locale: Locale) => messages[locale];

/** The size and colour choices are hidden radio buttons inside labels, so click the label. */
export async function choose(page: Page, name: string) {
  await page.locator('label', { has: page.getByRole('radio', { name, exact: true }) }).click();
}

/** Fills the checkout form as a guest with a Beirut address. */
export async function fillCheckout(page: Page, locale: Locale) {
  const c = t(locale).Checkout;
  await page.getByLabel(c.fullName).fill('Test Buyer');
  await page.getByLabel(c.phone).fill('03 123 456');
  await page.getByLabel(c.region).selectOption({ index: 1 });
  await page.getByLabel(c.city).fill('Beirut');
  await page.getByLabel(c.line1).fill('Hamra Street, building 4');
}

/** A demo staff sign-in: the mock accepts any password for the owner's address. */
export async function signInAsOwner(page: Page, locale: Locale = 'en') {
  const a = t(locale).Auth;
  await page.goto(`/${locale}/auth/login?next=/admin`);
  await page.getByLabel(a.email).fill('owner@khamara.test');
  await page.getByLabel(a.password, { exact: true }).fill('any-password-1');
  await page.locator('form').getByRole('button', { name: a.signIn }).click();
  await page.waitForURL(`**/${locale}/admin`);
}
