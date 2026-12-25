import type { Locator, Page } from '@playwright/test';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { words } from '../src/ui/words.ts';
import { finishRound, game, isPaused, round } from './game.ts';
import { expect, named, openAndPlay, settled, test } from './site.ts';

/** The colour on screen at a point, as #rrggbb. */
async function colorAt(page: Page, x: number, y: number): Promise<string> {
  const picture = (await page.screenshot({ clip: { x, y, width: 1, height: 1 } })).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const context = document.createElement('canvas').getContext('2d')!;
    context.drawImage(image, 0, 0);
    return `#${[...context.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((part) => part.toString(16).padStart(2, '0')).join('')}`;
  }, picture);
}

test('one change to the primary colour changes the menus and the game', async ({ page, site }) => {
  const changed = '#a0307f';
  await page.route('**/assets/*.js', async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    expect(body).toContain(game.primary);
    await route.fulfill({ response, body: body.replaceAll(game.primary, changed) });
  });
  await openAndPlay(page, site);
  await expect
    .poll(async () => {
      const { playerX } = await round(page);
      return colorAt(page, Math.round(playerX + game.primarySpot.x), game.primarySpot.y);
    })
    .toBe(changed);
  await finishRound(page, game.losingScore);
  await expect(named(page, words.bonus)).toHaveCSS('background-color', 'rgb(160, 48, 127)');
});

test('every button is at least 64 by 64 at 1024x576', async ({ page, site }) => {
  await page.setViewportSize({ width: 1024, height: 576 });
  const check = async (atLeast: number) => {
    await settled(page);
    const buttons = await page.locator('button:visible').all();
    expect(buttons.length).toBeGreaterThanOrEqual(atLeast);
    for (const one of buttons) {
      const box = (await one.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(64);
      expect(box.height).toBeGreaterThanOrEqual(64);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(1024);
      expect(box.y + box.height).toBeLessThanOrEqual(576);
    }
  };
  await page.goto(site.url('my-game'));
  await check(3);
  await named(page, words.play).click();
  await expect(named(page, words.pause)).toBeVisible();
  await check(2);
  await named(page, words.pause).click();
  await check(5);
  await named(page, words.carryOn).click();
  await finishRound(page, game.losingScore);
  await expect(named(page, words.bonus)).toBeVisible();
  await check(5);
  await named(page, words.bonus).click();
  await check(8);
});

test('nothing on any screen overlaps, is cut off or runs off the edge', async ({ page, site }) => {
  const check = async (name: string) => {
    await settled(page);
    await page.waitForTimeout(300);
    const wrong = await page.evaluate(() => {
      const found: string[] = [];
      const stage = document.querySelector('.stage')!.getBoundingClientRect();
      const dialog = document.querySelector('[role=dialog]');
      const describe = (element: Element) =>
        `${element.tagName} "${element.getAttribute('aria-label') ?? element.textContent}"`;
      // Only what can be reached: behind a dialog, overlapping is fine.
      const things = [...(dialog ?? document).querySelectorAll('h1, h2, p, button, .score, .progress, .end-score')]
        .filter((element) => element.closest('.stage') && element.getClientRects().length > 0)
        .map((element) => ({ element, box: element.getBoundingClientRect() }));
      for (const { element, box } of things) {
        const inside =
          box.left >= stage.left && box.top >= stage.top && box.right <= stage.right && box.bottom <= stage.bottom;
        if (!inside) found.push(`${describe(element)} runs off the edge`);
        if (element.scrollWidth > element.clientWidth + 1) found.push(`${describe(element)} is cut off`);
      }
      things.forEach((one, index) => {
        for (const two of things.slice(index + 1)) {
          if (one.element.contains(two.element) || two.element.contains(one.element)) continue;
          const across = Math.min(one.box.right, two.box.right) - Math.max(one.box.left, two.box.left);
          const down = Math.min(one.box.bottom, two.box.bottom) - Math.max(one.box.top, two.box.top);
          if (across > 1 && down > 1) found.push(`${describe(one.element)} overlaps ${describe(two.element)}`);
        }
      });
      return found;
    });
    expect(wrong, name).toEqual([]);
  };
  // Everything the title screen can say at once: a best score, and no storage.
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.endsWith('.save')) throw new DOMException('full', 'QuotaExceededError');
      setItem.call(this, key, value);
    };
  });
  await openAndPlay(page, site);
  await check('playing');
  await named(page, words.pause).click();
  await check('paused');
  await named(page, words.carryOn).click();
  await finishRound(page, game.losingScore);
  await expect(named(page, words.playAgain)).toBeVisible();
  await check('the end');
  await named(page, words.bonus).click();
  await check('a question');
  const sum = (await page.locator('.quiz-sum').textContent())!.match(/\d+/g)!.map(Number);
  const choices = await page.locator('.quiz-choice').allTextContents();
  await page.getByRole('dialog').getByRole('button', { name: choices.find((one) => Number(one) !== sum[0]! + sum[1]!)!, exact: true }).click();
  await check('a wrong answer');
  await page.keyboard.press('Escape');
  await named(page, words.leave).click();
  await expect(page.getByText(words.notKept)).toBeVisible();
  await expect(page.getByText(words.best(game.losingScore))).toBeVisible();
  await check('the title');
});

test('buttons look different when hovered, pressed, focused and disabled, and sliding off cancels', async ({
  page,
  site,
}) => {
  await page.goto(site.url('my-game'));
  const play = named(page, words.play);
  const look = (element: Locator) =>
    element.evaluate((button) => {
      const { backgroundColor, transform, outlineStyle, opacity } = getComputedStyle(button);
      return JSON.stringify({ backgroundColor, transform, outlineStyle, opacity });
    });
  const focused = await look(play);
  await play.evaluate((button) => button.blur());
  const normal = await look(play);
  await play.hover();
  await page.waitForTimeout(200);
  const hovered = await look(play);
  await page.mouse.down();
  await page.waitForTimeout(200);
  const pressed = await look(play);
  expect(new Set([focused, normal, hovered, pressed]).size).toBe(4);

  await page.mouse.move(20, 20);
  await page.mouse.up();
  await page.waitForTimeout(600);
  await expect(play).toBeVisible();
  await play.evaluate((button: HTMLButtonElement) => (button.disabled = true));
  expect(await look(play)).not.toBe(normal);
});

test('a dialog pauses the game and takes keyboard focus; closing gives both back', async ({ page, site }) => {
  await openAndPlay(page, site);
  await named(page, words.pause).focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: words.paused });
  await expect(dialog).toBeVisible();
  expect(await isPaused(page)).toBe(true);
  await expect(named(page, words.carryOn)).toBeFocused();
  for (let press = 0; press < 8; press += 1) {
    await page.keyboard.press('Tab');
    const outside = await page.evaluate(() => {
      const active = document.activeElement;
      return active !== document.body && !active?.closest('[role=dialog]');
    });
    expect(outside).toBe(false);
  }
  await named(page, words.carryOn).click();
  await expect(dialog).toHaveCount(0);
  expect(await isPaused(page)).toBe(false);
  await expect(named(page, words.pause)).toBeFocused();
});

test('leaving from the pause dialog goes to the start', async ({ page, site }) => {
  await openAndPlay(page, site);
  await named(page, words.pause).click();
  await named(page, words.leave).click();
  await expect(named(page, words.play)).toBeVisible();
  await settled(page);
  await named(page, words.play).click();
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);
  await expect.poll(() => isPaused(page)).toBe(false);
});

test('the showcase opens while developing and is not in the built game', async ({ page }, info) => {
  const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
  try {
    await server.listen();
    await page.goto(new URL('showcase.html', server.resolvedUrls!.local[0]).href);
    await expect(page.getByRole('heading', { name: 'Interface parts' })).toBeVisible();
    await expect(page.getByText('Keyboard focus')).toHaveCount(5);
    await page.screenshot({ path: info.outputPath('showcase.png'), fullPage: true });
    await named(page, 'Open a dialog').click();
    await expect(page.getByText('The game is paused.', { exact: true })).toBeVisible();
    await named(page, 'Close').click();
    await expect(page.getByText('The game is running.', { exact: true })).toBeVisible();
  } finally {
    await server.close();
  }
  expect(existsSync('dist/index.html')).toBe(true);
  const built = globSync('dist/**/*.{html,js,css}');
  expect(built.filter((file) => file.includes('showcase'))).toEqual([]);
  for (const file of built) {
    const content = readFileSync(file, 'utf8');
    expect(content).not.toContain('Interface parts');
    expect(content).not.toContain('__test');
  }
});
