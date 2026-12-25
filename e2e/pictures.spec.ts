import { words } from '../src/ui/words.ts';
import { earnPoint, finishRound, game } from './game.ts';
import { expect, named, openAndPlay, settled, test } from './site.ts';

// Not a check: pictures of every screen, to look at in test-results/pictures.
test.use({ deviceScaleFactor: 2 });
test('pictures of every screen', async ({ page, site }) => {
  const picture = (name: string) => page.screenshot({ path: `test-results/pictures/${name}.png`, scale: 'css' });
  await page.goto(site.url('my-game'));
  await expect(named(page, words.play)).toBeVisible();
  await picture('1-title');
  await openAndPlay(page, site);
  await page.waitForTimeout(2500);
  await earnPoint(page);
  await page.mouse.click(520, 600);
  await page.waitForTimeout(500);
  await picture('2-playing');
  await named(page, words.pause).click();
  await page.waitForTimeout(400);
  await picture('3-paused');
  await named(page, words.carryOn).click();
  await finishRound(page, game.losingScore);
  await expect(named(page, words.bonus)).toBeVisible();
  await settled(page);
  await picture('4-end');
  await named(page, words.bonus).click();
  await page.waitForTimeout(400);
  await picture('5-quiz');
  await page.locator('.quiz-choice').first().click();
  await page.waitForTimeout(200);
  await picture('6-quiz-answer');
});
