import type { Page } from '@playwright/test';
import { gameConfig } from '../src/game.config.ts';
import { placeOf, RULES, type Walker } from '../src/logic/throw.ts';
import { headingTo, project, turnBetween } from '../src/logic/view.ts';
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
  /** On the cuff of the monkey's left sleeve, which is drawn in the primary colour. */
  primarySpot: { x: 220, y: 703 },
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

/** Someone who stands still outside the cage, waiting to be thrown at. */
const target: Walker = {
  id: 10_001,
  look: 0,
  fancy: false,
  lane: 0,
  radius: RULES.lanes[0],
  angle: 0.5,
  speed: 0,
  splat: null,
  giggleMs: 0,
};
const start = { x: 0, z: 0, heading: 0 };
const toy = { x: 0, z: 4 };

/** One toy straight ahead, one person a little to the right, and nothing else. */
export const setTheScene = (page: Page) =>
  page.evaluate(
    ({ start, toy, target }) => {
      const scene = (window as unknown as TestWindow).__test.game.scene.getScene('play');
      scene.round = {
        ...scene.round,
        score: 0,
        player: start,
        pace: 0,
        spin: 0,
        target: null,
        holding: null,
        items: [{ id: 10_000, kind: 'robot', ...toy }],
        nextItemMs: 60_000,
        walkers: [target],
        nextWalkerMs: 60_000,
        thrown: [],
      };
    },
    { start, toy, target },
  );

/** The middle of the stick, and how far to push it to go all the way. */
export const stick = { x: 138, y: 582, reach: 78 } as const;
/** Where to tap for the toy, at the start of the scene. */
export const toySpot = project(start, toy, 0.25)!;
/** Where to tap for the person, from wherever the monkey is now. */
export const personSpot = async (page: Page) => project((await round(page)).player, placeOf(target), 1)!;

/** Presses the arrow keys until the person is straight ahead. */
export async function turnToPerson(page: Page): Promise<void> {
  for (let press = 0; press < 60; press += 1) {
    const { player } = await round(page);
    const off = turnBetween(player.heading, headingTo(player, placeOf(target)));
    if (Math.abs(off) < 0.09) return;
    await page.keyboard.press(off > 0 ? 'ArrowRight' : 'ArrowLeft', { delay: 25 });
  }
}

/** Skips to the last moment of the round, with this score. */
export const finishRound = (page: Page, score: number) =>
  page.evaluate((points) => {
    const scene = (window as unknown as TestWindow).__test.game.scene.getScene('play');
    scene.round = { ...scene.round, score: points, timeLeftMs: 60, thrown: [] };
  }, score);

/** Puts something in the air, one moment away from the first giggle. */
export const earnPoint = (page: Page) =>
  page.evaluate(
    ({ target, start }) => {
      const scene = (window as unknown as TestWindow).__test.game.scene.getScene('play');
      const pie = { id: 10_002, kind: 'pie' as const, x: 0, z: target.radius - 2, heading: 0, gone: 9 };
      const someone = { ...target, angle: 0 };
      scene.round = {
        ...scene.round,
        score: 0,
        player: start,
        walkers: [someone],
        nextWalkerMs: 60_000,
        thrown: [pie],
      };
    },
    { target, start },
  );
