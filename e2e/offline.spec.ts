import type { Page } from '@playwright/test';
import { cpSync, globSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { words } from '../src/ui/words.ts';
import { finishRound, game } from './game.ts';
import { expect, named, openAndPlay, test } from './site.ts';

const ready = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    // Ready means installed; the files are all kept by then.
    return (await caches.keys()).length;
  });

test('starts with no network after its first run', async ({ page, site }) => {
  await openAndPlay(page, site);
  await finishRound(page, game.winningScore);
  await expect(named(page, words.playAgain)).toBeVisible();
  expect(await ready(page)).toBe(1);

  await site.stop();
  await openAndPlay(page, site);
  await finishRound(page, game.losingScore);
  await expect(named(page, words.playAgain)).toBeVisible();
  await page.reload();
  await expect(page.getByText(words.best(game.winningScore))).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('font-family', /Fredoka/);
  expect(await page.evaluate(() => document.fonts.check('32px "Fredoka Variable"'))).toBe(true);
});

/** A new version: different words, so a differently named script. */
function makeNextVersion(next: string): void {
  cpSync('dist-e2e', next, { recursive: true });
  const [script] = globSync('assets/index-*.js', { cwd: next });
  const renamed = 'assets/index-NEWBUILD.js';
  renameSync(join(next, script!), join(next, renamed));
  for (const file of ['index.html', 'sw.js', renamed]) {
    const path = join(next, file);
    const text = readFileSync(path, 'utf8')
      .replaceAll(script!, renamed)
      .replace(/const VERSION = "\w+"/, 'const VERSION = "next"')
      .replaceAll(game.titleWords, 'This is the new version!');
    writeFileSync(path, text);
  }
}

test('gets a new version at the next launch, and keeps saved progress', async ({ page, site }, info) => {
  await openAndPlay(page, site);
  await finishRound(page, game.winningScore);
  await expect(named(page, words.playAgain)).toBeVisible();
  await ready(page);

  const next = info.outputPath('next');
  makeNextVersion(next);
  site.games.set('my-game', next);

  await page.goto('about:blank');
  await page.goto(site.url('my-game'));
  await expect(page.getByText('This is the new version!')).toBeVisible();
  await expect(page.getByText(words.best(game.winningScore))).toBeVisible();

  // The old files are cleared away, and the new version works offline too.
  await expect.poll(() => page.evaluate(() => caches.keys())).toEqual([`${game.id}:next`]);
  await site.stop();
  await page.reload();
  await expect(page.getByText('This is the new version!')).toBeVisible();
});

test('opens the kept version when a new one does not arrive in full', async ({ page, site }, info) => {
  await openAndPlay(page, site);
  await ready(page);
  const next = info.outputPath('next');
  makeNextVersion(next);
  site.games.set('my-game', next);
  site.stuck = /NEWBUILD/;
  await page.goto('about:blank');
  await page.goto(site.url('my-game'));
  await expect(named(page, words.play)).toBeVisible();
  await expect(page.getByText(words.howToPlay)).toBeVisible();

  site.unstick();
  await page.goto('about:blank');
  await page.goto(site.url('my-game'));
  await expect(page.getByText('This is the new version!')).toBeVisible();
});

test('every address is relative, so the game works in any folder', async ({ page, site }) => {
  site.games.set('some-other-name', 'dist');
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  await page.goto(site.url('some-other-name'));
  await expect(named(page, words.play)).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  expect(asked.length).toBeGreaterThan(5);
  for (const path of asked) expect(path).toMatch(/^\/some-other-name\//);
  const manifest = await page.request.get(new URL('manifest.webmanifest', page.url()).href);
  for (const { src } of (await manifest.json()).icons) {
    expect((await page.request.get(new URL(src, page.url()).href)).ok()).toBe(true);
  }
});
