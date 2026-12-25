import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { words } from '../src/ui/words.ts';
import { finishRound, game } from './game.ts';
import { expect, named, test } from './site.ts';

let folder: string;
test.beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'second-game-'));
});
test.afterEach(() => rmSync(folder, { recursive: true, force: true }));

test('two games at the same web address keep separate saves', async ({ page, site }) => {
  // A second game, made the way the new-game skill makes one.
  cpSync('.', folder, {
    recursive: true,
    filter: (path) => !/(^|\/)(node_modules|\.git|dist|dist-e2e|test-results)(\/|$)/.test(path),
  });
  symlinkSync(resolve('node_modules'), join(folder, 'node_modules'));
  const run = (command: string, ...args: string[]) => execFileSync(command, args, { cwd: folder, stdio: 'pipe' });
  run('git', 'init', '-q');
  run('git', 'remote', 'add', 'origin', 'https://github.com/doubleustudios/penguin-slide.git');
  run('npm', 'run', 'new-game', '--', 'start', '--id', 'penguin-slide', '--title', 'Penguin Slide');
  run('npm', 'run', 'build:e2e');
  site.games.set('penguin-slide', join(folder, 'dist-e2e'));

  const playTo = async (address: string, title: string, score: number) => {
    await page.goto(site.url(address));
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByText(words.best(score))).toHaveCount(0);
    await named(page, words.play).click();
    await expect(named(page, words.pause)).toBeVisible();
    await finishRound(page, score);
    await expect(named(page, words.playAgain)).toBeVisible();
  };
  await playTo('my-game', game.title, 7);
  await playTo('penguin-slide', 'Penguin Slide', 4);
  await named(page, 'Turn sound off').click();

  await page.goto(site.url('my-game'));
  await expect(page.getByText(words.best(7))).toBeVisible();
  await expect(named(page, 'Turn sound off')).toBeVisible();
  await page.goto(site.url('penguin-slide'));
  await expect(page.getByText(words.best(4))).toBeVisible();
  await expect(named(page, 'Turn sound on')).toBeVisible();
  const keys = await page.evaluate(() => Object.keys(localStorage).sort());
  expect(keys).toEqual(['penguin-slide.save', 'penguin-slide.settings', `${game.id}.save`]);
  // Each keeps its own files for offline play, and clears away only its own.
  await page.evaluate(() => navigator.serviceWorker.ready);
  const caches = await page.evaluate(async () => (await window.caches.keys()).map((name) => name.split(':')[0]).sort());
  expect(caches).toEqual(['penguin-slide', game.id]);
});
