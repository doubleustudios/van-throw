import type { Page } from '@playwright/test';
import { gameConfig } from '../src/game.config.ts';
import { RULES } from '../src/logic/catch.ts';
import type { Progress } from '../src/logic/progress.ts';
import type { PlayScene } from '../src/scenes/play-scene.ts';
import { theme } from '../src/theme.ts';
import { words } from '../src/ui/words.ts';

/**
 * What the browser tests need to know about this game. A new game changes this
 * file and play.spec.ts; the other tests are about the shared parts and stay
 * as they are.
 */
export const game = {
  ...gameConfig,
  /** A score that wins, and one that does not. */
  winningScore: RULES.goal + 1,
  losingScore: RULES.goal - 2,
  /** Words on the title screen that the test of new versions can change. */
  titleWords: words.howToPlay,
  /** What the end screen says about a score. */
  scoreWords: (score: number) => words.caught(score),
  /** Part of the player drawn in the primary colour, from the player's middle. */
  primarySpot: { x: 0, y: RULES.player.y + 20 },
  /** What the save holds after one round. */
  saved: (score: number): Progress => ({ bestScore: score, roundsPlayed: 1 }),
  primary: theme.colors.primary,
} as const;

interface TestWindow {
  __test: {
    game: { scene: { getScene(name: string): PlayScene; isPaused(name: string): boolean } };
  };
}

/** The round being played, straight from the scene. */
export const round = (page: Page) =>
  page.evaluate(() => (window as unknown as TestWindow).__test.game.scene.getScene('play').round);

export const isPaused = (page: Page) =>
  page.evaluate(() => (window as unknown as TestWindow).__test.game.scene.isPaused('play'));

/** Skips to the last moment of the round, with this score. */
export const finishRound = (page: Page, score: number) =>
  page.evaluate((points) => {
    const scene = (window as unknown as TestWindow).__test.game.scene.getScene('play');
    scene.round = { ...scene.round, score: points, timeLeftMs: 60, stars: [] };
  }, score);

/** Puts the player one moment away from the first point. */
export const earnPoint = (page: Page) =>
  page.evaluate(() => {
    const scene = (window as unknown as TestWindow).__test.game.scene.getScene('play');
    const star = { id: 10_000 + scene.round.nextId, x: scene.round.playerX, y: 500, speed: 300 };
    scene.round = { ...scene.round, score: 0, stars: [star], nextStarMs: 60_000 };
  });
