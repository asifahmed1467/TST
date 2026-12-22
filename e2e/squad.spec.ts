// Squad list, filters and profile navigation are covered in e2e/pages.spec.ts.
// Carousel keyboard / aria-live / roster-size specs live in e2e/carousel.spec.ts.
import { expect, test } from '@playwright/test';

test('squad page lists players that link to profiles', async ({ page }) => {
  await page.goto('/squad');
  const link = page.locator('a[href^="/player/"]').first();
  await expect(link).toBeVisible();
  const href = await link.getAttribute('href');
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(page.locator('h1')).toBeVisible();
});
