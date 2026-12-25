import { nextRandom } from '../kit/random.ts';
import {
  ahead,
  distance,
  edgeAt,
  groundAt,
  headingAt,
  headingTo,
  project,
  toSquare,
  turnBetween,
  type Eyes,
  type Place,
} from './view.ts';

/**
 * The rules of Van Throw, seen through a monkey's eyes: run around a big square
 * cage, pick silly toys up off the floor, and throw them at the people
 * walking around outside. Everyone who is hit giggles, and enough giggles
 * before the time runs out wins. Nothing here knows about Phaser or the page.
 * Distances are metres, and the middle of the cage is 0, 0.
 */
export const RULES = {
  roundMs: 60_000,
  goal: 10,
  /** From the middle of the cage to its bars, and to where the monkey must stop. */
  cage: { half: 7.5, inside: 6.8 },
  player: { speed: 5.5, turnSpeed: 2.1, lookSpeed: 6, reach: 1.7 },
  items: { count: 7, gapMs: 500, fromMiddle: 6.2, fromPlayer: 2.6, apart: 2 },
  thrown: { speed: 16, start: 0.6, reach: 0.8, assist: 0.12, range: 21 },
  /** Round paths outside the cage, by how far they are from its middle. */
  lanes: [12, 14.4, 17],
  walkers: { count: 11, gapMs: 700, minSpeed: 0.8, maxSpeed: 1.8, arriveSpeed: 3, from: 27, giggles: 1 },
  /** Every so often somebody fancy hurries by, who is worth more. */
  fancy: { every: 6, speed: 2.8, giggles: 3 },
  /** How long someone stands and giggles, and how fast they then run off. */
  giggle: { ms: 1300, runSpeed: 6 },
} as const;

export const ITEM_KINDS = ['pie', 'waterGun', 'robot', 'truck', 'tablet', 'jelly', 'balloon', 'sock'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
/** How many different-looking people there are. */
export const LOOKS = 6;

/** Something on the floor of the cage. */
export interface Item extends Place {
  readonly id: number;
  readonly kind: ItemKind;
}

/** Something in the air. */
export interface Thrown extends Place {
  readonly id: number;
  readonly kind: ItemKind;
  readonly heading: number;
  /** How far it has flown. */
  readonly gone: number;
}

export interface Walker {
  readonly id: number;
  readonly look: number;
  readonly fancy: boolean;
  readonly lane: number;
  /** Where they are around the cage: how far from its middle, and which way. */
  readonly radius: number;
  readonly angle: number;
  /** Metres a second along the path; below zero walks the other way. */
  readonly speed: number;
  /** What hit them, or null while they are still strolling. */
  readonly splat: ItemKind | null;
  /** How much longer they stand and giggle. */
  readonly giggleMs: number;
}

export interface Round {
  readonly timeLeftMs: number;
  readonly score: number;
  readonly player: Eyes;
  /** Where a tap sent the monkey, and whether it is still turning to face it. */
  readonly target: (Place & { readonly face: boolean }) | null;
  readonly holding: ItemKind | null;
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
  /** Keys: 1 runs forward, -1 back. */
  readonly forward: number;
  /** Keys, or the mouse at the side of the screen: from -1, left, to 1, right. */
  readonly turn: number;
  /** How far a drag has turned the view since the last step, in radians. */
  readonly look: number;
  /** Where to run to, from a tap since the last step, or null. */
  readonly goTo: Place | null;
  /** Which way to throw, asked for since the last step, or null. */
  readonly throwAt: number | null;
}

export interface Hit extends Place {
  readonly walker: Walker;
  readonly kind: ItemKind;
}

export interface Step {
  readonly round: Round;
  readonly picked: ItemKind | null;
  readonly threw: ItemKind | null;
  readonly hits: readonly Hit[];
  /** What came down on the ground without hitting anyone. */
  readonly landed: readonly Thrown[];
  /** The player tried to throw with nothing to throw. */
  readonly emptyHanded: boolean;
}

export const isOver = (round: Round) => round.timeLeftMs <= 0;
export const hasWon = (score: number) => score >= RULES.goal;
export const gigglesFor = (walker: Walker) => (walker.fancy ? RULES.fancy : RULES.walkers).giggles;
export const placeOf = ({ radius, angle }: Walker): Place => ahead({ x: 0, z: 0 }, angle, radius);
/** Thrown things fly in a low curve, and reach the ground at the end of their range. */
export const heightOf = ({ gone }: Thrown) => 1.1 + 0.12 * gone - 0.00821 * gone ** 2;

/** What a tap on the screen asks for: a thing or a place in the cage, or a throw. */
export function readTap(round: Round, x: number, y: number): Pick<Move, 'goTo' | 'throwAt'> {
  const { player, items, holding } = round;
  const inPark = y < edgeAt(player, toSquare(RULES.cage.half), x);
  if (!(holding && inPark)) {
    const near = items
      .map((item) => {
        const spot = project(player, item, 0.25);
        const away = spot ? Math.hypot(spot.x - x, spot.y - y) : Infinity;
        return { item, away, close: spot !== null && away < Math.max(55, spot.scale * 0.45) };
      })
      .filter(({ close }) => close)
      .sort((one, two) => one.away - two.away)[0];
    if (near) return { goTo: { x: near.item.x, z: near.item.z }, throwAt: null };
  }
  return inPark ? { goTo: null, throwAt: headingAt(player, x) } : { goTo: groundAt(player, x, y), throwAt: null };
}

type Random = () => number;

export function startRound(first: number): Round {
  const { random, seed } = dice(first);
  const player = { x: 0, z: 0, heading: 0 };
  let nextId = 1;
  const { count } = RULES.walkers;
  // People are there already, all the way around.
  const walkers = Array.from({ length: count }, (_, index) => {
    const walker = newWalker(nextId++, (index + 1) % RULES.fancy.every === 0, random);
    return { ...walker, radius: RULES.lanes[walker.lane]!, angle: ((index + random() * 0.7) / count) * Math.PI * 2 };
  });
  // The first thing is right in front, so there is something to grab.
  const items: Item[] = [{ id: nextId++, kind: 'robot', x: 0, z: 3.6 }];
  while (items.length < RULES.items.count) items.push(newItem(nextId++, items, player, random));
  return {
    timeLeftMs: RULES.roundMs,
    score: 0,
    player,
    target: null,
    holding: null,
    items,
    nextItemMs: RULES.items.gapMs,
    walkers,
    nextWalkerMs: RULES.walkers.gapMs,
    walkersSeen: count,
    thrown: [],
    nextId,
    seed: seed(),
  };
}

/** What the round looks like `ms` later. */
export function stepRound(round: Round, move: Move, ms: number): Step {
  if (isOver(round) || ms <= 0) {
    return { round, picked: null, threw: null, hits: [], landed: [], emptyHanded: false };
  }

  const { random, seed } = dice(round.seed);
  let { nextId, walkersSeen, holding, items } = round;
  const timeLeftMs = Math.max(0, round.timeLeftMs - ms);
  const { player, target } = movePlayer(round, move, ms);

  // Picking up happens by itself, as long as the monkey's hands are empty.
  let picked: ItemKind | null = null;
  const found = holding === null ? itemInReach(items, player, target) : undefined;
  if (found) {
    picked = holding = found.kind;
    items = items.filter((item) => item !== found);
  }

  let threw: ItemKind | null = null;
  const flying = [...round.thrown];
  if (move.throwAt !== null && holding) {
    flying.push(throwFrom(nextId++, player, aimFor(round.walkers, player, move.throwAt), holding));
    threw = holding;
    holding = null;
  }
  const emptyHanded = move.throwAt !== null && !threw && target === null;

  let nextItemMs = items.length < RULES.items.count ? round.nextItemMs - ms : RULES.items.gapMs;
  if (nextItemMs <= 0) {
    items = [...items, newItem(nextId++, items, player, random)];
    nextItemMs = RULES.items.gapMs;
  }

  let walkers = round.walkers.map((walker) => walk(walker, ms)).filter(({ radius }) => radius <= RULES.walkers.from);
  let nextWalkerMs = walkers.length < RULES.walkers.count ? round.nextWalkerMs - ms : RULES.walkers.gapMs;
  if (nextWalkerMs <= 0) {
    walkersSeen += 1;
    walkers.push(newWalker(nextId++, walkersSeen % RULES.fancy.every === 0, random));
    nextWalkerMs = RULES.walkers.gapMs;
  }

  const hits: Hit[] = [];
  const thrown: Thrown[] = [];
  const landed: Thrown[] = [];
  for (const before of flying) {
    const metres = (RULES.thrown.speed * ms) / 1000;
    const after = { ...before, ...ahead(before, before.heading, metres), gone: before.gone + metres };
    const hit = firstHit(walkers, before, metres);
    if (hit) {
      hits.push(hit);
      walkers = walkers.map((walker) =>
        walker === hit.walker ? { ...walker, splat: hit.kind, giggleMs: RULES.giggle.ms } : walker,
      );
    } else if (heightOf(after) <= 0) landed.push(after);
    else thrown.push(after);
  }

  const score = hits.reduce((sum, { walker }) => sum + gigglesFor(walker), round.score);
  return {
    round: {
      timeLeftMs,
      score,
      player,
      target,
      holding,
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
    landed,
    emptyHanded,
  };
}

const MIDDLE: Place = { x: 0, z: 0 };

/** The nearest place to this one that is inside the cage. */
function inside(place: Place): Place {
  const most = RULES.cage.inside;
  const within = (value: number) => Math.max(-most, Math.min(most, value));
  return { x: within(place.x), z: within(place.z) };
}

function movePlayer(round: Round, move: Move, ms: number): Pick<Round, 'player' | 'target'> {
  const { speed, turnSpeed, lookSpeed } = RULES.player;
  const seconds = ms / 1000;
  const reach = speed * seconds;
  let heading = round.player.heading + move.look + move.turn * turnSpeed * seconds;

  let target = move.goTo ? { ...inside(move.goTo), face: true } : round.target;
  // Running with the keys takes over. Looking around does not stop the running.
  if (move.forward !== 0) {
    const place = inside(ahead(round.player, heading, Math.sign(move.forward) * reach));
    return { player: { ...place, heading }, target: null };
  }
  if (!target) return { player: { ...round.player, heading }, target };
  if (move.look !== 0 || move.turn !== 0) target = { ...target, face: false };

  const left = distance(round.player, target);
  if (left <= reach) return { player: { x: target.x, z: target.z, heading }, target: null };
  const way = headingTo(round.player, target);
  if (target.face) {
    const most = lookSpeed * seconds;
    heading += Math.max(-most, Math.min(most, turnBetween(heading, way)));
  }
  return { player: { ...ahead(round.player, way, reach), heading }, target };
}

/** Someone on the way to one thing does not grab another as they pass it. */
function itemInReach(items: readonly Item[], player: Place, target: Place | null): Item | undefined {
  return items
    .filter((item) => distance(item, player) <= RULES.player.reach)
    .filter((item) => !target || distance(item, target) <= RULES.player.reach / 2)
    .sort((one, two) => distance(one, player) - distance(two, player))[0];
}

/** Helps small hands: an aim close to someone goes to where they will be. */
function aimFor(walkers: readonly Walker[], player: Place, heading: number): number {
  const { assist, range, speed } = RULES.thrown;
  const off = (walker: Walker) => Math.abs(turnBetween(heading, headingTo(player, placeOf(walker))));
  const someone = walkers
    .filter((walker) => !walker.splat && off(walker) <= assist && distance(player, placeOf(walker)) < range)
    .sort((one, two) => off(one) - off(two))[0];
  if (!someone) return heading;
  let there = placeOf(someone);
  for (let guess = 0; guess < 3; guess += 1) {
    there = placeOf(walk(someone, (distance(player, there) / speed) * 1000));
  }
  return headingTo(player, there);
}

const throwFrom = (id: number, player: Place, heading: number, kind: ItemKind): Thrown => ({
  id,
  kind,
  heading,
  gone: RULES.thrown.start,
  ...ahead(player, heading, RULES.thrown.start),
});

/** The first person in the way over the next few metres. Nobody is hit twice. */
function firstHit(walkers: readonly Walker[], from: Thrown, metres: number): Hit | null {
  const [sin, cos] = [Math.sin(from.heading), Math.cos(from.heading)];
  let first: Hit | null = null;
  let soonest = Infinity;
  for (const walker of walkers) {
    if (walker.splat) continue;
    const place = placeOf(walker);
    const along = (place.x - from.x) * sin + (place.z - from.z) * cos;
    const nearest = ahead(from, from.heading, Math.max(0, Math.min(metres, along)));
    if (distance(nearest, place) > RULES.thrown.reach || along >= soonest) continue;
    soonest = along;
    first = { walker, kind: from.kind, ...place };
  }
  return first;
}

function walk(walker: Walker, ms: number): Walker {
  const seconds = ms / 1000;
  if (walker.giggleMs > 0) return { ...walker, giggleMs: Math.max(0, walker.giggleMs - ms) };
  if (walker.splat) return { ...walker, radius: walker.radius + RULES.giggle.runSpeed * seconds };
  return {
    ...walker,
    radius: Math.max(RULES.lanes[walker.lane]!, walker.radius - RULES.walkers.arriveSpeed * seconds),
    angle: walker.angle + (walker.speed / walker.radius) * seconds,
  };
}

/** Somebody new, coming in from the edge of the park. */
function newWalker(id: number, fancy: boolean, random: Random): Walker {
  const { minSpeed, maxSpeed, from } = RULES.walkers;
  const pace = fancy ? RULES.fancy.speed : minSpeed + random() * (maxSpeed - minSpeed);
  return {
    id,
    look: Math.floor(random() * LOOKS),
    fancy,
    lane: Math.floor(random() * RULES.lanes.length),
    radius: from,
    angle: random() * Math.PI * 2,
    speed: random() < 0.5 ? pace : -pace,
    splat: null,
    giggleMs: 0,
  };
}

/** Lands on the floor of the cage, away from the monkey and from other things. */
function newItem(id: number, items: readonly Item[], player: Place, random: Random): Item {
  const { fromMiddle, fromPlayer, apart } = RULES.items;
  // Always something different from what is there already.
  const kinds = ITEM_KINDS.filter((one) => items.every(({ kind }) => kind !== one));
  const kind = kinds[Math.floor(random() * kinds.length)]!;
  let place = MIDDLE;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    place = { x: (random() * 2 - 1) * fromMiddle, z: (random() * 2 - 1) * fromMiddle };
    if (distance(place, player) >= fromPlayer && items.every((item) => distance(item, place) >= apart)) break;
  }
  return { id, kind, ...place };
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
