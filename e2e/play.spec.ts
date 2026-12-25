import { words } from '../src/ui/words.ts';
import { finishRound, game, isPaused, round, setTheScene, spots, walkedPast } from './game.ts';
import { expect, named, openAndPlay, settled, test } from './site.ts';

test('can be played with only a mouse', async ({ page, site }) => {
  await page.goto(site.url('my-game'));
  await expect(page).toHaveTitle(game.title);
  await expect(page.getByRole('heading', { name: game.title })).toBeVisible();
  await named(page, words.play).click();
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);

  await setTheScene(page);
  await page.mouse.click(spots.item.x, spots.item.y);
  await expect.poll(async () => (await round(page)).holding).toBe('pie');
  expect((await round(page)).items).toEqual([]);
  await page.mouse.click(spots.target.x, spots.target.y);
  await expect(page.getByRole('img', { name: `${words.score}: 1` })).toBeVisible();

  await finishRound(page, game.winningScore);
  await expect(page.getByRole('heading', { name: words.won })).toBeVisible();
  await settled(page);
  await named(page, words.playAgain).click();
  await expect(page.getByRole('img', { name: `${words.score}: 0` })).toBeVisible();
});

test('can be played with only a keyboard', async ({ page, site }) => {
  await page.goto(site.url('my-game'));
  await expect(named(page, words.play)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);

  await setTheScene(page);
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await round(page)).holding).toBe('pie');
  await page.keyboard.up('ArrowLeft');
  // Walk until under the person, then throw straight up.
  await page.keyboard.down('ArrowRight');
  await walkedPast(page, spots.target.x - 45);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('img', { name: `${words.score}: 1` })).toBeVisible();

  // Pausing with a key held down must not leave the player running afterwards.
  await page.keyboard.down('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: words.paused })).toBeVisible();
  await page.keyboard.up('ArrowRight');
  await expect(named(page, words.carryOn)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => isPaused(page)).toBe(false);
  const { playerX } = await round(page);
  await page.waitForTimeout(200);
  expect((await round(page)).playerX).toBe(playerX);

  await finishRound(page, game.losingScore);
  await expect(page.getByRole('heading', { name: words.lost })).toBeVisible();
  await settled(page);
  await expect(named(page, words.playAgain)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(named(page, words.pause)).toBeVisible();
});

test('playing ten times leaves one canvas and no errors', async ({ page, site }) => {
  await openAndPlay(page, site);
  for (let time = 1; time <= 10; time += 1) {
    await finishRound(page, time);
    await expect(named(page, words.playAgain)).toBeVisible();
    await settled(page);
    await named(page, words.playAgain).click();
    await expect(named(page, words.pause)).toBeVisible();
    await settled(page);
    await expect.poll(() => isPaused(page)).toBe(false);
    expect((await round(page)).score).toBe(0);
    await expect(page.locator('canvas')).toHaveCount(1);
  }
});

test('keeps the whole game in view, undistorted, at any window size', async ({ page, site }) => {
  await openAndPlay(page, site);
  for (const [width, height] of [
    [1920, 1080],
    [1024, 576],
    [900, 900],
    [1600, 500],
    [700, 1100],
  ] as const) {
    await page.setViewportSize({ width, height });
    const canvas = page.locator('canvas');
    await expect
      .poll(async () => {
        const box = (await canvas.boundingBox())!;
        return Math.min(Math.abs(box.width - width), Math.abs(box.height - height));
      })
      .toBeLessThan(1.5);
    const box = (await canvas.boundingBox())!;
    expect(box.width / box.height).toBeCloseTo(16 / 9, 1);
    expect(box.x).toBeGreaterThanOrEqual(-0.5);
    expect(box.y).toBeGreaterThanOrEqual(-0.5);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(height + 0.5);

    // The score sits 24 game units in from the corner of the picture.
    const score = (await page.locator('.score').boundingBox())!;
    const unit = box.width / 1280;
    expect(Math.abs(score.x - (box.x + 24 * unit))).toBeLessThan(1.5);
    expect(Math.abs(score.y - (box.y + 24 * unit))).toBeLessThan(1.5);

    // The mouse still points at the right place in the game.
    await page.mouse.click(box.x + 400 * unit, box.y + 600 * unit);
    await expect.poll(async () => Math.abs((await round(page)).playerX - 400)).toBeLessThan(3);
    await page.mouse.click(box.x + 900 * unit, box.y + 600 * unit);
    await expect.poll(async () => Math.abs((await round(page)).playerX - 900)).toBeLessThan(3);
  }
});

test.describe('on a Retina screen', () => {
  test.use({ deviceScaleFactor: 2 });

  test('draws every pixel of the screen and still uses 1280x720 positions', async ({ page, site }) => {
    await openAndPlay(page, site);
    const size = await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => ({
      width: canvas.width,
      height: canvas.height,
      shown: canvas.getBoundingClientRect().width,
    }));
    expect(size).toEqual({ width: 2560, height: 1440, shown: 1280 });
    await page.mouse.click(850, 600);
    await expect.poll(async () => (await round(page)).playerX).toBeCloseTo(850, 0);
  });
});
