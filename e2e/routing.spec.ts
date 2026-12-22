import { expect, test } from '@playwright/test';

const ROUTES = ['/', '/squad', '/tactics', '/trophies', '/club', '/join'];

for (const route of ROUTES) {
  test(`route ${route} renders main landmark without console errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(route);
    await expect(page.locator('main')).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('unknown route shows the 404 page', async ({ page }) => {
  await page.goto('/definitely-not-a-page');
  await expect(page.getByRole('heading').first()).toBeVisible();
  await expect(page.getByRole('link', { name: /home|back/i }).first()).toBeVisible();
});

test('unknown player slug does not crash', async ({ page }) => {
  await page.goto('/player/does-not-exist');
  await expect(page.locator('main')).toBeVisible();
});
