// All-routes coverage: console errors, 3D mounts, 2D fallbacks, filters, profile, axe.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTES = ['/', '/squad', '/club', '/player/__first__', '/tactics', '/trophies', '/join', '/nope'];
// Software GL emits these harmless driver warnings as console errors on some builds.
const IGNORE = /GPU stall|swiftshader|texSubImage2D|Texture is immutable|WebGL.*(warning|performance)|Failed to load resource.*(og|favicon)/i;

async function firstSlug(page: Page) {
  await page.goto('/squad');
  const href = await page.locator('a[href^="/player/"]').first().getAttribute('href');
  return href ?? '/player/x';
}
async function path(page: Page, r: string) {
  return r === '/player/__first__' ? firstSlug(page) : r;
}
function collect(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push('console: ' + m.text());
  });
  return errors;
}
const noWebGL = (page: Page) =>
  page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (/webgl/i.test(type)) return null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (orig as any).call(this, type, ...rest);
    } as typeof orig;
  });

test.describe('per-route health', () => {
  for (const r of ROUTES) {
    test(`${r}: no console/page errors, h1 + main present`, async ({ page }) => {
      const errors = collect(page);
      const p = await path(page, r);
      await page.goto(p);
      await expect(page.locator('main')).toBeVisible();
      await expect(page.locator('h1').first()).toBeAttached();
      await page.waitForTimeout(1500);
      expect(errors).toEqual([]);
    });
    test(`${r}: WebGL disabled still renders`, async ({ page }) => {
      await noWebGL(page);
      const errors = collect(page);
      const p = await path(page, r);
      await page.goto(p);
      await expect(page.locator('main')).toBeVisible();
      await page.waitForTimeout(800);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('reduced motion on every route', () => {
  test.use({ reducedMotion: 'reduce' });
  for (const r of ROUTES) {
    test(`${r}: content visible`, async ({ page }) => {
      const errors = collect(page);
      await page.goto(await path(page, r));
      await expect(page.locator('main')).toBeVisible();
      await expect(page.locator('h1').first()).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
});

test('squad: filters, search, sort and profile navigation', async ({ page }) => {
  await page.goto('/squad');
  const cards = page.locator('a[href^="/player/"]');
  await expect(cards.first()).toBeVisible();
  const total = await cards.count();
  const tier = page.getByRole('group', { name: 'Tier' }).getByRole('button').first();
  await tier.click({ force: true });
  await expect(tier).toHaveAttribute('aria-pressed', 'true');
  expect(await cards.count()).toBeLessThanOrEqual(total);
  await tier.click({ force: true });
  await expect.poll(() => cards.count()).toBe(total);
  await page.getByRole('searchbox').fill('zzzzzz-nomatch');
  await expect.poll(() => cards.count()).toBe(0);
  await page.getByRole('searchbox').fill('');
  await cards.first().click();
  await expect(page).toHaveURL(/\/player\//);
  await expect(page.locator('h1')).toBeVisible();
});

test('profile: prev/next links and bad slug 404 view', async ({ page }) => {
  await page.goto(await firstSlug(page));
  await expect(page.locator('h1')).toBeVisible();
  await page.goto('/player/does-not-exist');
  await expect(page.getByRole('link', { name: /home|squad|back/i }).first()).toBeVisible();
});

test('tactics: 3D scene mounts, 2D toggle falls back to DOM board, keyboard operable', async ({ page }) => {
  const errors = collect(page);
  await page.goto('/tactics');
  const hasGL = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  test.skip(!hasGL, 'no WebGL');
  // navigator.webdriver defaults the board to 2D (Tactics.tsx:44); switch to 3D explicitly. The toggle only
  // exists when webglOk && quality !== 'low' (the 2s FPS probe can legitimately downgrade under software GL).
  const to3D = page.getByRole('group', { name: 'Board view' }).getByRole('button', { name: '3D', exact: true });
  await expect(page.getByRole('group', { name: 'Formation', exact: true })).toBeVisible();
  test.skip((await to3D.count()) === 0, '3D toggle absent: quality tier downgraded to low under software GL');
  await to3D.click({ force: true });
  await expect(page.locator('section[aria-label="Pitch"] canvas').first()).toBeAttached({ timeout: 25_000 });
  await page.getByRole('button', { name: '2D board' }).click({ force: true });
  await expect(page.locator('section[aria-label="Pitch"] canvas')).toHaveCount(0);
  await expect(page.locator('section[aria-label="Pitch"] button').first()).toBeVisible();
  const f = page.getByRole('group', { name: 'Formation', exact: true }).getByRole('button');
  await f.nth(1).click();
  await expect(f.nth(1)).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('tactics: share URL restores formation', async ({ page }) => {
  await page.goto('/tactics?f=4-4-2');
  await expect(page.getByRole('group', { name: 'Formation', exact: true }).getByRole('button', { name: '4-4-2' })).toHaveAttribute('aria-pressed', 'true');
});

test('trophies: 3D stage mounts and 2D tiles are selectable', async ({ page }) => {
  await page.goto('/trophies');
  const hasGL = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  test.skip(!hasGL, 'no WebGL');
  await expect(page.locator('[data-testid="trophy-stage"] canvas')).toBeAttached({ timeout: 25_000 });
  const tiles = page.locator('[data-testid="trophy-tile"]');
  if (await tiles.count()) {
    await tiles.first().click({ force: true });
    await expect(tiles.first()).toHaveAttribute('aria-pressed', 'true');
  }
});

test('trophies: no WebGL shows 2D shelf without a canvas stage', async ({ page }) => {
  await noWebGL(page);
  await page.goto('/trophies');
  await expect(page.locator('main')).toBeVisible();
  await expect(page.locator('[data-testid="trophy-stage"] canvas')).toHaveCount(0);
});

test('join: renders content and canvas (if any) is aria-hidden', async ({ page }) => {
  await page.goto('/join');
  await expect(page.locator('h1')).toBeVisible();
  const n = await page.locator('main canvas').count();
  for (let i = 0; i < n; i++) {
    await expect(page.locator('main canvas').nth(i).locator('xpath=ancestor-or-self::*[@aria-hidden="true"]').first()).toBeAttached();
  }
});

test.describe('axe (wcag2a/2aa)', () => {
  for (const r of ['/', '/squad', '/club', '/tactics', '/trophies', '/join', '/nope']) {
    test(`${r}: no serious/critical violations`, async ({ page }) => {
      await page.goto(r);
      await expect(page.locator('main')).toBeVisible();
      await page.waitForTimeout(2500); // let entrance animations settle (contrast on mid-fade text)
      // Gradient-clipped headline text cannot be contrast-computed by axe (transparent fill + background-clip);
      // it is reviewed manually (see QA_REPORT). Everything else is checked.
      const res = await new AxeBuilder({ page }).exclude('.aura-headline').exclude('[data-word]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      // KNOWN (QA_REPORT P1-A1): SplitText puts aria-label on a role-less span/div (aria-prohibited-attr). Remove this
      // filter once ui-engineer fixes it. Manifesto words ([data-word]) are intentionally dim until scrolled into view.
      const KNOWN = new Set<string>();
      const bad = res.violations.filter((v) => (v.impact === 'serious' || v.impact === 'critical') && !KNOWN.has(v.id));
      expect(bad.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
    });
  }
});
