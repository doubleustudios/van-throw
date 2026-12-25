import { nextRandom } from '../kit/random.ts';

/**
 * The rules of Van Throw: a monkey in a cage on the back of a van picks things
 * up off the floor and throws them at the people strolling past. Everyone who
 * is hit giggles, and enough giggles before the time runs out wins. Nothing
 * here knows about Phaser or the page. Distances are game units (1280x720).
 */
export const RULES = {
  width: 1280,
  roundMs: 45_000,
  goal: 10,
  /** Above this line is the park, and below it is the cage. */
  cageTop: 456,
  player: { y: 590, startX: 520, minX: 100, maxX: 940, speed: 900, reach: 48 },
  /** Things on the floor of the cage, in places too far apart to mix up. */
  items: { y: 628, places: [130, 260, 390, 520, 650, 780, 910], count: 4, gapMs: 600 },
  thrown: { startY: 480, radius: 24, speed: 1300 },
  /** Where people walk, far to near. Far ones are smaller. */
  lanes: [
    { y: 178, scale: 0.8 },
    { y: 280, scale: 0.9 },
    { y: 384, scale: 1 },
  ],
  walker: { radius: 50, edge: 70, minSpeed: 70, maxSpeed: 150, giggles: 1 },
  /** Every so often somebody fancy hurries by, who is worth more. */
  fancy: { every: 6, speed: 230, giggles: 3 },
  /** How long someone stands and giggles, and how fast they then run off. */
  giggle: { ms: 1100, runSpeed: 420 },
  /** The wait before each new person, at the start of the round and at the end. */
  gapMs: { first: 1500, last: 1000 },
} as const;

export const ITEM_KINDS = ['sock', 'jelly', 'pie', 'balloon'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
/** How many different-looking people there are. */
export const LOOKS = 6;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Something on the floor of the cage. */
export interface Item {
  readonly id: number;
  readonly kind: ItemKind;
  readonly x: number;
}

/** Something in the air. */
export interface Thrown extends Point {
  readonly id: number;
  readonly kind: ItemKind;
  /** Units a second. */
  readonly speedX: number;
  readonly speedY: number;
}

export interface Walker {
  readonly id: number;
  readonly look: number;
  readonly fancy: boolean;
  readonly lane: number;
  readonly x: number;
  /** Units a second; below zero walks left. */
  readonly speed: number;
  /** What hit them, or null while they are still strolling. */
  readonly splat: ItemKind | null;
  /** How much longer they stand and giggle. */
  readonly giggleMs: number;
}

export interface Round {
  readonly timeLeftMs: number;
  readonly score: number;
  readonly playerX: number;
  /** Where a tap in the cage sent the monkey, or null. */
  readonly targetX: number | null;
  readonly holding: ItemKind | null;
  /** A throw asked for on the way to something, to make once it is picked up. */
  readonly nextThrow: Point | null;
  readonly items: readonly Item[];
  readonly nextItemMs: number;
  readonly walkers: readonly Walker[];
  readonly nextWalkerMs: number;
  /** How many people have come by, to know when a fancy one is due. */
  readonly walkersSeen: number;
  readonly thrown: readonly Thrown[];
  readonly nextId: number;
  readonly seed: number;
}

export interface Move {
  /** Arrow keys: -1 left, 1 right, 0 still. */
  readonly direction: number;
  /** A tap in the cage since the last step, or null. */
  readonly goTo: number | null;
  /** Where to throw, asked for since the last step, or null. */
  readonly throwAt: Point | null;
}

export interface Hit extends Point {
  readonly walker: Walker;
  readonly kind: ItemKind;
}

export interface Step {
  readonly round: Round;
  readonly picked: ItemKind | null;
  readonly threw: ItemKind | null;
  readonly hits: readonly Hit[];
  /** The player tried to throw with nothing to throw. */
  readonly emptyHanded: boolean;
}

export const isOver = (round: Round) => round.timeLeftMs <= 0;
export const hasWon = (score: number) => score >= RULES.goal;
export const gigglesFor = (walker: Walker) => (walker.fancy ? RULES.fancy : RULES.walker).giggles;

type Random = () => number;

export function startRound(first: number): Round {
  const { random, seed } = dice(first);
  const { places } = RULES.items;
  // Some people are there already, so there is somebody to throw at.
  const walkers = [300, 640, 980].map((x, lane) => ({ ...newWalker(lane + 1, false, random), lane, x }));
  const items = [1, 2, 4, 5].map((place, index) => ({ id: index + 10, kind: ITEM_KINDS[index]!, x: places[place]! }));
  return {
    timeLeftMs: RULES.roundMs,
    score: 0,
    playerX: RULES.player.startX,
    targetX: null,
    holding: null,
    nextThrow: null,
    items,
    nextItemMs: RULES.items.gapMs,
    walkers,
    nextWalkerMs: RULES.gapMs.first,
    walkersSeen: walkers.length,
    thrown: [],
    nextId: 20,
    seed: seed(),
  };
}

/** What the round looks like `ms` later. */
export function stepRound(round: Round, move: Move, ms: number): Step {
  if (isOver(round) || ms <= 0) return { round, picked: null, threw: null, hits: [], emptyHanded: false };

  const { random, seed } = dice(round.seed);
  let { nextId, walkersSeen } = round;
  const timeLeftMs = Math.max(0, round.timeLeftMs - ms);

  const { playerX, targetX } = movePlayer(round, move, ms);

  // Picking up happens by itself, as long as the monkey's hands are empty.
  let { holding } = round;
  let items = round.items;
  let picked: ItemKind | null = null;
  const found = holding === null ? itemInReach(items, playerX, targetX) : undefined;
  if (found) {
    picked = holding = found.kind;
    items = items.filter((item) => item !== found);
  }

  // A throw waits for a monkey who is on the way to something, and no longer.
  const wanted = move.throwAt ?? (move.direction === 0 && move.goTo === null ? round.nextThrow : null);
  let nextThrow: Point | null = null;
  let threw: ItemKind | null = null;
  let emptyHanded = false;
  const flying = [...round.thrown];
  if (wanted && holding) {
    flying.push(throwFrom(nextId, playerX, wanted, holding));
    nextId += 1;
    threw = holding;
    holding = null;
  } else if (wanted && targetX !== null) {
    nextThrow = wanted;
  } else if (wanted) {
    emptyHanded = true;
  }

  let nextItemMs = items.length < RULES.items.count ? round.nextItemMs - ms : RULES.items.gapMs;
  if (nextItemMs <= 0) {
    items = [...items, newItem(nextId, items, playerX, random)];
    nextId += 1;
    nextItemMs = RULES.items.gapMs;
  }

  let walkers = round.walkers.map((walker) => walk(walker, ms)).filter(isInPark);
  let nextWalkerMs = round.nextWalkerMs - ms;
  if (nextWalkerMs <= 0) {
    walkersSeen += 1;
    walkers.push(newWalker(nextId, walkersSeen % RULES.fancy.every === 0, random));
    nextId += 1;
    nextWalkerMs = gapAt(timeLeftMs);
  }

  const hits: Hit[] = [];
  const thrown: Thrown[] = [];
  for (const before of flying) {
    const after = fly(before, ms);
    const hit = firstHit(walkers, before, after);
    if (hit) {
      hits.push(hit);
      walkers = walkers.map((walker) =>
        walker === hit.walker ? { ...walker, splat: hit.kind, giggleMs: RULES.giggle.ms } : walker,
      );
    } else if (after.y > -60 && after.x > -60 && after.x < RULES.width + 60) {
      thrown.push(after);
    }
  }

  return {
    round: {
      timeLeftMs,
      score: hits.reduce((sum, { walker }) => sum + gigglesFor(walker), round.score),
      playerX,
      targetX,
      holding,
      nextThrow,
      items,
      nextItemMs,
      walkers,
      nextWalkerMs,
      walkersSeen,
      thrown,
      nextId,
      seed: seed(),
    },
    picked,
    threw,
    hits,
    emptyHanded,
  };
}

function movePlayer(round: Round, move: Move, ms: number): { playerX: number; targetX: number | null } {
  const { minX, maxX, speed } = RULES.player;
  const inside = (x: number) => Math.max(minX, Math.min(maxX, x));
  const reach = (speed * ms) / 1000;
  const x = round.playerX;
  if (move.direction !== 0) return { playerX: inside(x + Math.sign(move.direction) * reach), targetX: null };
  const targetX = move.goTo === null ? round.targetX : inside(move.goTo);
  if (targetX === null || Math.abs(targetX - x) <= reach) return { playerX: targetX ?? x, targetX: null };
  return { playerX: x + Math.sign(targetX - x) * reach, targetX };
}

/** Someone on the way to one thing does not grab another as they pass it. */
function itemInReach(items: readonly Item[], playerX: number, targetX: number | null): Item | undefined {
  const near = (x: number) => (item: Item) => Math.abs(item.x - x) <= RULES.player.reach;
  return items.filter(targetX === null ? () => true : near(targetX)).find(near(playerX));
}

function throwFrom(id: number, x: number, at: Point, kind: ItemKind): Thrown {
  const { startY, speed } = RULES.thrown;
  const across = at.x - x;
  // Always out of the cage, however low the aim.
  const up = Math.min(-20, at.y - startY);
  const length = Math.hypot(across, up);
  return { id, kind, x, y: startY, speedX: (across / length) * speed, speedY: (up / length) * speed };
}

const fly = (thrown: Thrown, ms: number): Thrown => ({
  ...thrown,
  x: thrown.x + (thrown.speedX * ms) / 1000,
  y: thrown.y + (thrown.speedY * ms) / 1000,
});

/** The first person on the way from one place to the next. Nobody is hit twice. */
function firstHit(walkers: readonly Walker[], from: Thrown, to: Thrown): Hit | null {
  let first: Hit | null = null;
  let soonest = Infinity;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  for (const walker of walkers) {
    if (walker.splat) continue;
    const { y, scale } = RULES.lanes[walker.lane]!;
    const along = ((walker.x - from.x) * (to.x - from.x) + (y - from.y) * (to.y - from.y)) / length ** 2;
    const part = Math.max(0, Math.min(1, along));
    const x = from.x + (to.x - from.x) * part;
    const nearY = from.y + (to.y - from.y) * part;
    const touches = Math.hypot(walker.x - x, y - nearY) <= RULES.walker.radius * scale + RULES.thrown.radius;
    if (!touches || along >= soonest) continue;
    soonest = along;
    first = { walker, kind: from.kind, x: walker.x, y };
  }
  return first;
}

function walk(walker: Walker, ms: number): Walker {
  if (walker.giggleMs > 0) return { ...walker, giggleMs: Math.max(0, walker.giggleMs - ms) };
  const speed = walker.splat ? Math.sign(walker.speed) * RULES.giggle.runSpeed : walker.speed;
  return { ...walker, x: walker.x + (speed * ms) / 1000 };
}

const isInPark = ({ x, speed }: Walker) =>
  speed > 0 ? x < RULES.width + RULES.walker.edge : x > -RULES.walker.edge;

function newWalker(id: number, fancy: boolean, random: Random): Walker {
  const { minSpeed, maxSpeed, edge } = RULES.walker;
  const toRight = random() < 0.5;
  const pace = fancy ? RULES.fancy.speed : minSpeed + random() * (maxSpeed - minSpeed);
  return {
    id,
    look: Math.floor(random() * LOOKS),
    fancy,
    lane: Math.floor(random() * RULES.lanes.length),
    x: toRight ? -edge : RULES.width + edge,
    speed: toRight ? pace : -pace,
    splat: null,
    giggleMs: 0,
  };
}

/** Lands in an empty place, away from the monkey. */
function newItem(id: number, items: readonly Item[], playerX: number, random: Random): Item {
  const free = RULES.items.places.filter(
    (x) => items.every((item) => item.x !== x) && Math.abs(x - playerX) > RULES.player.reach,
  );
  return {
    id,
    kind: ITEM_KINDS[Math.floor(random() * ITEM_KINDS.length)]!,
    x: free[Math.floor(random() * free.length)]!,
  };
}

/** People come more often as the round goes on. */
function gapAt(timeLeftMs: number): number {
  const done = 1 - timeLeftMs / RULES.roundMs;
  return RULES.gapMs.first + (RULES.gapMs.last - RULES.gapMs.first) * done;
}

/** Rolls one number after another, and tells the seed to use next time. */
function dice(first: number): { random: Random; seed: () => number } {
  let seed = first;
  return {
    random: () => {
      const next = nextRandom(seed);
      seed = next.seed;
      return next.value;
    },
    seed: () => seed,
  };
}
