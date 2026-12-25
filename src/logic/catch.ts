import { nextRandom } from '../kit/random.ts';

/**
 * The rules of the sample game: stars fall, the player moves left and right to
 * catch them, and enough stars before the time runs out wins. Nothing here
 * knows about Phaser or the page. Distances are game units (1280x720).
 */
export const RULES = {
  width: 1280,
  roundMs: 30_000,
  goal: 12,
  player: { y: 640, halfWidth: 92, speed: 1150 },
  star: { radius: 34, startY: -50, endY: 780, minSpeed: 250, maxSpeed: 400 },
  /** The wait before each star, at the start of the round and at the end. */
  gapMs: { first: 950, last: 600 },
} as const;

export interface Star {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  /** Units a second. */
  readonly speed: number;
}

export interface Round {
  readonly timeLeftMs: number;
  readonly score: number;
  readonly playerX: number;
  readonly stars: readonly Star[];
  readonly nextStarMs: number;
  readonly nextId: number;
  readonly seed: number;
}

export interface Move {
  /** Arrow keys: -1 left, 1 right, 0 still. */
  readonly direction: number;
  /** Mouse or finger: where the player should go, or null. */
  readonly targetX: number | null;
}

export interface Step {
  readonly round: Round;
  /** The stars caught in this step, where they were. */
  readonly caught: readonly Star[];
}

export function startRound(seed: number): Round {
  return {
    timeLeftMs: RULES.roundMs,
    score: 0,
    playerX: RULES.width / 2,
    stars: [],
    nextStarMs: 300,
    nextId: 1,
    seed,
  };
}

export const isOver = (round: Round) => round.timeLeftMs <= 0;
export const hasWon = (score: number) => score >= RULES.goal;

/** What the round looks like `ms` later. */
export function stepRound(round: Round, move: Move, ms: number): Step {
  if (isOver(round) || ms <= 0) return { round, caught: [] };

  const timeLeftMs = Math.max(0, round.timeLeftMs - ms);
  const playerX = movePlayer(round.playerX, move, ms);

  let { seed, nextId } = round;
  let nextStarMs = round.nextStarMs - ms;
  const stars = [...round.stars];
  if (nextStarMs <= 0) {
    const place = nextRandom(seed);
    const pace = nextRandom(place.seed);
    seed = pace.seed;
    stars.push(newStar(nextId, place.value, pace.value));
    nextId += 1;
    nextStarMs = gapAt(timeLeftMs);
  }

  const caught: Star[] = [];
  const falling: Star[] = [];
  for (const star of stars) {
    const moved = { ...star, y: star.y + (star.speed * ms) / 1000 };
    if (isCaught(star, moved, playerX)) caught.push(moved);
    else if (moved.y < RULES.star.endY) falling.push(moved);
  }

  return {
    round: { timeLeftMs, playerX, stars: falling, nextStarMs, nextId, seed, score: round.score + caught.length },
    caught,
  };
}

function movePlayer(x: number, { direction, targetX }: Move, ms: number): number {
  const reach = (RULES.player.speed * ms) / 1000;
  let next = x;
  if (direction !== 0) next = x + Math.sign(direction) * reach;
  else if (targetX !== null) next = x + Math.max(-reach, Math.min(reach, targetX - x));
  return Math.max(RULES.player.halfWidth, Math.min(RULES.width - RULES.player.halfWidth, next));
}

function newStar(id: number, place: number, pace: number): Star {
  const { radius, startY, minSpeed, maxSpeed } = RULES.star;
  const margin = radius * 2;
  return {
    id,
    x: margin + place * (RULES.width - margin * 2),
    y: startY,
    speed: minSpeed + pace * (maxSpeed - minSpeed),
  };
}

/** Stars come faster as the round goes on. */
function gapAt(timeLeftMs: number): number {
  const done = 1 - timeLeftMs / RULES.roundMs;
  return RULES.gapMs.first + (RULES.gapMs.last - RULES.gapMs.first) * done;
}

/** Caught when the star passes the player's height within reach. */
function isCaught(before: Star, after: Star, playerX: number): boolean {
  const line = RULES.player.y - RULES.star.radius;
  const crossed = before.y < line && after.y >= line;
  return crossed && Math.abs(after.x - playerX) <= RULES.player.halfWidth + RULES.star.radius * 0.6;
}
