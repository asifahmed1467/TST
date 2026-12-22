import { expect, test } from '@playwright/test';

test('canvases are aria-hidden and keyboard focus is visible', async ({ page }) => {
  await page.goto('/');
  const canvases = page.locator('canvas');
  const n = await canvases.count();
  for (let i = 0; i < n; i++) {
    await expect(canvases.nth(i).locator('xpath=ancestor-or-self::*[@aria-hidden="true"]').first()).toBeAttached();
  }
  await page.keyboard.press('Tab');
  const focused = page.locator(':focus-visible');
  await expect(focused).toHaveCount(1);
});

test('no horizontal overflow at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});
