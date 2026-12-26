import { words } from '../src/ui/words.ts';
import { groundAt } from '../src/logic/view.ts';
import { finishRound, game, isPaused, personSpot, round, setTheScene, stick, toySpot, turnToPerson } from './game.ts';
import { expect, named, openAndPlay, settled, test } from './site.ts';

test('can be played with only a mouse', async ({ page, site }) => {
  await page.goto(site.url('my-game'));
  await expect(page).toHaveTitle(game.title);
  await expect(page.getByRole('heading', { name: game.title })).toBeVisible();
  await named(page, words.play).click();
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);

  await setTheScene(page);
  await page.mouse.click(toySpot.x, toySpot.y);
  await expect.poll(async () => (await round(page)).holding).toBe('robot');
  expect((await round(page)).items).toEqual([]);
  // Drag to look around: the park moves with the mouse.
  const before = (await round(page)).player.heading;
  await page.mouse.move(700, 300);
  await page.mouse.down();
  await page.mouse.move(600, 300, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await round(page)).player.heading).toBeGreaterThan(before + 0.1);
  expect((await round(page)).holding).toBe('robot');
  const person = await personSpot(page);
  await page.mouse.click(person.x, person.y);
  await expect(page.getByRole('img', { name: `${words.score}: 1` })).toBeVisible();

  await finishRound(page, game.winningScore);
  await expect(page.getByRole('heading', { name: words.won })).toBeVisible();
  await settled(page);
  await named(page, words.playAgain).click();
  await expect(page.getByRole('img', { name: `${words.score}: 0` })).toBeVisible();
});

test('the stick and the throw button work with a mouse, and resting it never turns the view', async ({ page, site }) => {
  await openAndPlay(page, site);
  await setTheScene(page);
  await page.mouse.move(1270, 400);
  await page.mouse.move(1275, 420);
  await page.waitForTimeout(300);
  expect((await round(page)).player.heading).toBe(0);

  await page.mouse.move(stick.x, stick.y);
  await page.mouse.down();
  await page.mouse.move(stick.x, stick.y - 200);
  await expect.poll(async () => (await round(page)).holding).toBe('robot');
  await page.mouse.up();
  await expect.poll(async () => (await round(page)).pace).toBe(0);
  await turnToPerson(page);
  await named(page, words.throw).click();
  await expect(page.getByRole('img', { name: `${words.score}: 1` })).toBeVisible();
});

test('Space throws after a button has been clicked and play goes on', async ({ page, site }) => {
  await openAndPlay(page, site);
  await setTheScene(page);
  await named(page, 'Turn sound off').click();
  await page.mouse.click(toySpot.x, toySpot.y);
  await expect.poll(async () => (await round(page)).holding).toBe('robot');
  await page.keyboard.press('Space');
  await expect.poll(async () => (await round(page)).holding).toBe(null);
  await expect(named(page, 'Turn sound on')).toBeVisible();
});

test('can be played with only a keyboard', async ({ page, site }) => {
  await page.goto(site.url('my-game'));
  await expect(named(page, words.play)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);

  await setTheScene(page);
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await round(page)).holding).toBe('robot');
  await page.keyboard.up('ArrowUp');
  await turnToPerson(page);
  await page.keyboard.press('Space');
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
  const { player } = await round(page);
  await page.waitForTimeout(200);
  expect((await round(page)).player).toEqual(player);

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
    for (const [x, y] of [
      [900, 520],
      [330, 600],
    ] as const) {
      await setTheScene(page);
      const place = groundAt((await round(page)).player, x, y)!;
      await page.mouse.click(box.x + x * unit, box.y + y * unit);
      await expect
        .poll(async () => {
          const { player } = await round(page);
          return Math.hypot(player.x - place.x, player.z - place.z);
        })
        .toBeLessThan(0.05);
    }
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
    await setTheScene(page);
    await page.mouse.click(toySpot.x, toySpot.y);
    await expect.poll(async () => (await round(page)).holding).toBe('robot');
  });
});
