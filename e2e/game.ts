import type { Page } from '@playwright/test';
import { gameConfig } from '../src/game.config.ts';
import { RULES, type Walker } from '../src/logic/throw.ts';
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
  scoreWords: (score: number) => words.giggles(score),
  /** Part of the monkey's waistcoat, in the primary colour, from its middle. */
  primarySpot: { x: 22, y: RULES.player.y + 10 },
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

/** Waits for the monkey to walk right as far as this, looking at every frame. */
export const walkedPast = (page: Page, x: number) =>
  page.waitForFunction(
    (past) => (window as unknown as TestWindow).__test.game.scene.getScene('play').round.playerX > past,
    x,
  );

/** Someone who stands still in the middle lane, waiting to be thrown at. */
const target: Walker = { id: 10_001, look: 0, fancy: false, lane: 1, x: 700, speed: 0, splat: null, giggleMs: 0 };

/** Where to tap to pick up the one thing there is, and to throw it at someone. */
export const spots = {
  item: { x: 260, y: RULES.items.y },
  target: { x: target.x, y: RULES.lanes[target.lane]!.y },
} as const;

/** One thing to pick up and one person to throw it at, and nothing else. */
export const setTheScene = (page: Page) =>
  page.evaluate(
    ({ item, target }) => {
      const scene = (window as unknown as TestWindow).__test.game.scene.getScene('play');
      scene.round = {
        ...scene.round,
        score: 0,
        holding: null,
        items: [{ id: 10_000, kind: 'pie', x: item.x }],
        nextItemMs: 60_000,
        walkers: [target],
        nextWalkerMs: 60_000,
        thrown: [],
      };
    },
    { item: spots.item, target },
  );

/** Skips to the last moment of the round, with this score. */
export const finishRound = (page: Page, score: number) =>
  page.evaluate((points) => {
    const scene = (window as unknown as TestWindow).__test.game.scene.getScene('play');
    scene.round = { ...scene.round, score: points, timeLeftMs: 60, thrown: [] };
  }, score);

/** Puts something in the air, one moment away from the first giggle. */
export const earnPoint = (page: Page) =>
  page.evaluate(
    ({ target, y }) => {
      const scene = (window as unknown as TestWindow).__test.game.scene.getScene('play');
      const pie = { id: 10_002, kind: 'pie' as const, x: target.x, y: y + 120, speedX: 0, speedY: -600 };
      scene.round = { ...scene.round, score: 0, walkers: [target], nextWalkerMs: 60_000, thrown: [pie] };
    },
    { target, y: spots.target.y },
  );
