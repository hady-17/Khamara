import { expect, test } from '@playwright/test';

// What the browser is told about the site, checked on the production build.
test.describe('security headers', () => {
  for (const path of [
    '/en',
    '/ar',
    '/en/products/ivory-panel-abaya',
    '/en/checkout',
    '/en/admin',
  ]) {
    test(`${path} is served with them`, async ({ request }) => {
      const res = await request.get(path);
      const h = res.headers();
      expect(res.status()).toBeLessThan(400);
      expect(h['x-content-type-options']).toBe('nosniff');
      expect(h['referrer-policy']).toBeTruthy();
      expect(h['x-powered-by'], 'the framework is not announced').toBeUndefined();
      const csp = h['content-security-policy'] ?? '';
      // Nobody may put the shop in a frame, add plug-ins, or change where relative links go.
      expect(csp).toMatch(/frame-ancestors 'none'/);
      expect(csp).toMatch(/object-src 'none'/);
      expect(csp).toMatch(/base-uri/);
      expect(csp).toMatch(/form-action/);
      expect(csp, 'scripts only from the shop itself').toMatch(/script-src[^;]*'self'/);
      expect(csp).not.toMatch(/script-src[^;]*\*/);
    });
  }
});

test.describe('private pages stay out of search engines', () => {
  for (const path of [
    '/en/checkout',
    '/en/cart',
    '/en/auth/login',
    '/en/auth/reset-password',
    '/en/admin',
    '/en/account',
  ]) {
    test(`${path} says noindex`, async ({ page }) => {
      await page.goto(path);
      // A page may have more than one robots tag (the section's and its own); all must say noindex.
      const rules = await page
        .locator('meta[name="robots"]')
        .evaluateAll((tags) => tags.map((t) => t.getAttribute('content') ?? ''));
      expect(rules.length).toBeGreaterThan(0);
      for (const rule of rules) expect(rule).toMatch(/noindex/);
    });
  }

  test('the password reset page does not send its address (it holds a one-time code) to other sites', async ({
    page,
  }) => {
    await page.goto('/en/auth/reset-password?token_hash=secret-code');
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
  });
});

test.describe('the shop does not leak', () => {
  test('a product page contains no keys or tokens', async ({ request }) => {
    const html = await (await request.get('/en/products/ivory-panel-abaya')).text();
    expect(html).not.toMatch(
      /sb_secret_|service_role|SUPABASE_SECRET|DATABASE_URL|postgres(ql)?:\/\//i,
    );
  });

  test('the client code does not contain server secrets', async ({ page }) => {
    const scripts: string[] = [];
    page.on('response', async (response) => {
      if (response.url().includes('/_next/static/') && response.url().endsWith('.js')) {
        scripts.push(await response.text().catch(() => ''));
      }
    });
    await page.goto('/en');
    await page.waitForLoadState('networkidle');
    expect(scripts.length).toBeGreaterThan(0);
    expect(scripts.join('\n')).not.toMatch(
      /sb_secret_|service_role|SUPABASE_SECRET_KEY|DATABASE_URL/,
    );
  });

  test('an unknown page is a plain 404 that does not show the framework or a stack', async ({
    request,
  }) => {
    const res = await request.get('/en/no/such/page');
    expect(res.status()).toBe(404);
    expect(await res.text()).not.toMatch(/node_modules|at .*\.(ts|js):\d+|webpack/);
  });
});
