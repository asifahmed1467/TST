import { expect, test } from '@playwright/test';

test('WebGL enabled: hero canvas renders, aria-hidden, no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
  const hasGL = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  test.skip(!hasGL, 'no WebGL in this browser (headless without swiftshader)');
  const canvas = page.locator('section canvas').first();
  await expect(canvas).toBeAttached({ timeout: 20_000 });
  await expect(canvas.locator('xpath=ancestor-or-self::*[@aria-hidden="true"]').first()).toBeAttached();
  expect(errors).toEqual([]);
});

test('works with WebGL disabled (static fallback)', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (/webgl/i.test(type)) return null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (orig as any).call(this, type, ...rest);
    } as typeof orig;
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('main')).toBeVisible();
  // Every player must still be reachable as real DOM links with no WebGL (sr-only list under the carousel).
  await expect(page.locator('#squad a[href^="/player/"]').first()).toBeAttached();
  await expect(page.locator('#squad [data-testid="squad-carousel"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('site renders and content is visible', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('#squad a[href^="/player/"]').first()).toBeAttached();
  });
  test('/squad renders the full roster', async ({ page }) => {
    await page.goto('/squad');
    await expect(page.locator('a[href^="/player/"]').first()).toBeVisible();
  });
});

test('missing photo falls back (no broken images)', async ({ page }) => {
  await page.goto('/squad');
  await page.waitForLoadState('networkidle');
  const broken = await page.$$eval('img', (imgs) => imgs.filter((i) => i.complete && i.naturalWidth === 0).length);
  expect(broken).toBe(0);
});
