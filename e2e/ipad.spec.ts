import type { Page } from '@playwright/test';
import { words } from '../src/ui/words.ts';
import { finishRound, game, isPaused, personSpot, round, setTheScene, stick, toySpot } from './game.ts';
import { expect, named, settled, test } from './site.ts';

const turn = async (page: Page) => {
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width: height, height: width });
};

test('can be played with only touch', async ({ page, site }) => {
  await page.goto(site.url('my-game'));
  await named(page, words.play).tap();
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);

  const box = (await page.locator('canvas').boundingBox())!;
  const unit = box.width / 1280;
  const tap = ({ x, y }: { x: number; y: number }) => page.touchscreen.tap(box.x + x * unit, box.y + y * unit);
  await setTheScene(page);
  await tap(toySpot);
  await expect.poll(async () => (await round(page)).holding).toBe('robot');
  await tap(await personSpot(page));
  await expect(page.getByRole('img', { name: `${words.score}: 1` })).toBeVisible();

  await named(page, words.pause).tap();
  await expect(page.getByRole('dialog', { name: words.paused })).toBeVisible();
  await named(page, words.carryOn).tap();
  await finishRound(page, game.winningScore);
  await expect(page.getByRole('heading', { name: words.won })).toBeVisible();
  await settled(page);
  await named(page, words.playAgain).tap();
  await expect(named(page, words.pause)).toBeVisible();
});

test('runs with the stick, and throws with another finger at the same time', async ({ page, site }) => {
  await page.goto(site.url('my-game'));
  await named(page, words.play).tap();
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);

  const box = (await page.locator('canvas').boundingBox())!;
  const unit = box.width / 1280;
  const middle = { x: box.x + stick.x * unit, y: box.y + stick.y * unit };
  /** One finger on the stick. Playwright has no way to hold one finger and tap with another. */
  const thumb = (type: string, x: number, y: number) =>
    page.locator('.joystick').dispatchEvent(type, {
      pointerId: 50,
      pointerType: 'touch',
      button: 0,
      clientX: middle.x + x * stick.reach * unit,
      clientY: middle.y - y * stick.reach * unit,
    });
  await setTheScene(page);
  await thumb('pointerdown', 0, 0);
  await thumb('pointermove', 0, 1);
  await expect.poll(async () => (await round(page)).holding).toBe('robot');
  await thumb('pointermove', 1, 0);
  await expect.poll(async () => (await round(page)).player.heading).toBeGreaterThan(0.4);
  await thumb('pointermove', 0, -0.5);
  await named(page, words.throw).tap();
  await expect.poll(async () => (await round(page)).holding).toBe(null);
  expect((await round(page)).pace).toBeLessThan(0);
  await expect(page.getByRole('img', { name: `${words.score}: 1` })).toBeVisible();

  await thumb('pointerup', 0, -0.5);
  await expect.poll(async () => (await round(page)).pace).toBe(0);
});

test('asks to be turned when held upright, and carries on where it was', async ({ page, site }) => {
  await page.goto(site.url('my-game'));
  await named(page, words.play).tap();
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);
  await expect.poll(() => isPaused(page)).toBe(false);

  const message = page.getByText('Please turn your screen sideways to play.');
  await turn(page);
  await expect(message).toBeVisible();
  expect(await isPaused(page)).toBe(true);
  const before = await round(page);
  await page.waitForTimeout(400);
  expect(await round(page)).toEqual(before);

  await turn(page);
  await expect(message).toBeHidden();
  await expect.poll(async () => (await round(page)).timeLeftMs).toBeLessThan(before.timeLeftMs);
  expect(await isPaused(page)).toBe(false);
});

test('waits when it is opened upright', async ({ page, site }) => {
  await turn(page);
  await page.goto(site.url('my-game'));
  await expect(page.getByText('Please turn your screen sideways to play.')).toBeVisible();
  await turn(page);
  await named(page, words.play).tap();
  await expect(named(page, words.pause)).toBeVisible();
  await settled(page);
  await expect.poll(() => isPaused(page)).toBe(false);
});
