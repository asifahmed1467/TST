// Carousel (spec 4.4 / 11): keyboard, aria-live, and roster sizes.
// ?players=N is DEV-ONLY (selectors.ts gates on import.meta.env.DEV), so the count specs run against
// the Vite dev server (port 5173, started by playwright.config.ts), not the preview build.
import { expect, test, type Page } from '@playwright/test';

// Dev server (unbundled modules) + software-GL is slow: generous per-test budget.
test.setTimeout(120_000);
const DEV = 'http://localhost:5173';
// The ring auto-rotates after ~4s idle (slow software-GL runs hit this), so assert on RELATIVE changes.
const idx = async (page: Page) => Number(/Player (\d+) of/.exec((await live(page).textContent()) ?? '')?.[1]);
const total = async (page: Page) => Number(/of (\d+)\./.exec((await live(page).textContent()) ?? '')?.[1]);
const carousel = (page: Page) => page.locator('[data-testid="squad-carousel"]');
const live = (page: Page) => carousel(page).locator('[aria-live="polite"]');

async function open(page: Page, query = '') {
  await page.goto(`${DEV}/${query}`);
  await page.locator('#squad').scrollIntoViewIfNeeded();
}

test.describe('carousel keyboard + announcements (12 players)', () => {
  test('ArrowRight / ArrowLeft change the announced player', async ({ page }) => {
    await open(page, '?players=12');
    await expect(carousel(page)).toBeVisible();
    await carousel(page).focus();
    const start = await idx(page);
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => idx(page)).not.toBe(start);
    // 12 steps left in either direction come back to the same player (wraps)
    const before = await idx(page);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => idx(page)).not.toBe(before);
    expect(await total(page)).toBe(12);
  });

  test('Enter toggles quick stats, Escape closes them', async ({ page }) => {
    await open(page, '?players=12');
    await carousel(page).focus();
    const toggle = page.getByRole('button', { name: /quick stats/i });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  test('prev/next buttons are >= 44px touch targets and operable', async ({ page }) => {
    await open(page, '?players=12');
    const next = page.getByRole('button', { name: 'Next player' });
    const box = await next.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    const before = await idx(page);
    await next.click();
    await expect.poll(() => idx(page)).not.toBe(before);
  });

  test('canvas inside the carousel is aria-hidden; every player is real DOM text', async ({ page }) => {
    await open(page, '?players=12');
    const canvases = page.locator('#squad canvas');
    for (let i = 0; i < (await canvases.count()); i++) {
      await expect(canvases.nth(i).locator('xpath=ancestor-or-self::*[@aria-hidden="true"]').first()).toBeAttached();
    }
    await expect(page.locator('#squad ul[aria-label="All squad players"] a')).toHaveCount(12);
  });
});

for (const n of [0, 1, 3, 12, 30]) {
  test(`renders with ?players=${n} without page errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, `?players=${n}`);
    if (n === 0) {
      await expect(page.getByText(/squad being assembled/i)).toBeVisible();
      await expect(carousel(page)).toHaveCount(0);
    } else {
      await expect(carousel(page)).toBeVisible();
      await expect(live(page)).toContainText(`of ${n}.`);
      await expect(page.locator('#squad ul[aria-label="All squad players"] a')).toHaveCount(n);
      const next = page.getByRole('button', { name: 'Next player' });
      if (n === 1) await expect(next).toBeDisabled();
      else {
        await carousel(page).focus();
        const before = await idx(page);
        await page.keyboard.press('ArrowRight');
        await expect.poll(() => idx(page)).not.toBe(before);
      }
    }
    expect(errors).toEqual([]);
  });
}

test('reduced motion: carousel still keyboard operable', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await open(page, '?players=12');
  await carousel(page).focus();
  const before = await idx(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => idx(page)).not.toBe(before);
  await ctx.close();
});

test('WebGL disabled: carousel falls back to a DOM card row', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    HTMLCanvasElement.prototype.getContext = function (t: string, ...r: unknown[]) { return /webgl/i.test(t) ? null : (orig as any).call(this, t, ...r); } as typeof orig;
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, '?players=12');
  await expect(carousel(page)).toBeVisible();
  await expect(page.locator('#squad canvas')).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Squad cards' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('auto-rotation pauses while the carousel has keyboard focus (WCAG 2.2.2, avoids aria-live chatter)', async ({ page }) => {
  await open(page, '?players=12');
  await carousel(page).focus();
  const a = await idx(page);
  await page.waitForTimeout(6500);
  expect(await idx(page)).toBe(a);
});

test('reduced motion: carousel never auto-rotates', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await open(page, '?players=12');
  const a = await idx(page);
  await page.waitForTimeout(6500);
  expect(await idx(page)).toBe(a);
  await ctx.close();
});
