import { describe, expect, it } from 'vitest';
import {
  hasWon,
  isOver,
  placeOf,
  readTap,
  RULES,
  startRound,
  stepRound,
  type Item,
  type Move,
  type Round,
  type Step,
  type Walker,
} from './throw.ts';
import { distance, headingTo, project, turnBetween, VIEW, type Place } from './view.ts';

const still: Move = { forward: 0, turn: 0, look: 0, goTo: null, throwAt: null };
const item = (values: Partial<Item> = {}): Item => ({ id: 90, kind: 'pie', x: 0, z: 5, ...values });
/** Someone who stands on the nearest path, straight ahead. */
const walker = (values: Partial<Walker> = {}): Walker => ({
  id: 99,
  look: 0,
  fancy: false,
  lane: 0,
  radius: RULES.lanes[0],
  angle: 0,
  speed: 0,
  splat: null,
  giggleMs: 0,
  ...values,
});
/** A round where nothing happens by itself. */
const quiet = (values: Partial<Round> = {}): Round => ({
  ...startRound(1),
  items: [],
  nextItemMs: 100_000,
  walkers: [],
  nextWalkerMs: 100_000,
  ...values,
});

/** Makes the move once, then waits. Returns every step on the way. */
function play(round: Round, move: Move, steps = 100): Step[] {
  const all = [stepRound(round, move, 16)];
  while (all.length < steps) all.push(stepRound(all.at(-1)!.round, still, 16));
  return all;
}
const last = (steps: Step[]) => steps.at(-1)!.round;
const hold = (round: Round, move: Move, steps: number) => {
  let now = round;
  for (let step = 0; step < steps; step += 1) now = stepRound(now, move, 16).round;
  return now;
};

type Player = (round: Round) => Move;
function playToTheEnd(seed: number, choose: Player, ms = 16): Round {
  let round = startRound(seed);
  while (!isOver(round)) round = stepRound(round, choose(round), ms).round;
  return round;
}

describe('running around', () => {
  it('goes forward, back and round with the keys', () => {
    expect(hold(quiet(), { ...still, forward: 1 }, 60).player.z).toBeCloseTo(RULES.player.speed * 0.96);
    expect(hold(quiet(), { ...still, forward: -1 }, 60).player.z).toBeLessThan(-5);
    expect(hold(quiet(), { ...still, turn: 1 }, 60).player.heading).toBeCloseTo(RULES.player.turnSpeed * 0.96);
  });

  it('never leaves the cage', () => {
    const { player } = hold(quiet({ player: { x: 0, z: 0, heading: 0.6 } }), { ...still, forward: 1 }, 400);
    expect(player).toMatchObject({ x: RULES.cage.inside, z: RULES.cage.inside });
    const after = last(play(quiet(), { ...still, goTo: { x: 50, z: 0 } }, 300));
    expect(after.player.x).toBeCloseTo(RULES.cage.inside);
    expect(after.target).toBeNull();
  });

  it('runs to a tapped place and turns to face it', () => {
    const { player } = last(play(quiet(), { ...still, goTo: { x: -5, z: -2 } }));
    expect(player).toMatchObject({ x: -5, z: -2 });
    expect(turnBetween(player.heading, headingTo({ x: 0, z: 0 }, player))).toBeCloseTo(0);
  });

  it('lets the player look elsewhere while running', () => {
    const going = stepRound(quiet(), { ...still, goTo: { x: 0, z: 6 } }, 16).round;
    const after = last(play(going, { ...still, look: 1 }));
    expect(after.player).toMatchObject({ x: 0, z: 6 });
    expect(after.player.heading).toBeCloseTo(1);
  });
});

describe('picking up', () => {
  it('grabs the tapped thing, not one on the way', () => {
    const round = quiet({ items: [item({ z: 3, kind: 'jelly' }), item({ id: 91, z: 6.6 })] });
    const after = last(play(round, { ...still, goTo: { x: 0, z: 6.6 } }));
    expect(after.holding).toBe('pie');
    expect(after.items.map(({ kind }) => kind)).toEqual(['jelly']);
  });

  it('grabs the first thing run into with the keys, and only one', () => {
    const round = quiet({ items: [item({ z: 3, kind: 'jelly' }), item({ id: 91, z: 6.6 })] });
    const after = hold(round, { ...still, forward: 1 }, 200);
    expect(after.holding).toBe('jelly');
    expect(after.items).toHaveLength(1);
  });

  it('puts new things on the floor, apart, and not at the monkey’s feet', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const { items, player } = startRound(seed);
      expect(new Set(items.map(({ kind }) => kind)).size).toBe(RULES.items.count);
      for (const one of items) {
        expect(Math.max(Math.abs(one.x), Math.abs(one.z))).toBeLessThan(RULES.cage.inside);
        expect(distance(one, player)).toBeGreaterThan(RULES.player.reach);
        for (const two of items) if (one !== two) expect(distance(one, two)).toBeGreaterThan(1);
      }
    }
  });
});

describe('a tap', () => {
  const round = quiet({ items: [item({ x: 1, z: 5 })] });

  it('on a thing goes to that thing', () => {
    const spot = project(round.player, round.items[0]!, 0.25)!;
    expect(readTap(round, spot.x + 30, spot.y - 20)).toEqual({ goTo: { x: 1, z: 5 }, throwAt: null });
  });

  it('on the floor goes there', () => {
    expect(readTap(round, 300, 600).goTo!.x).toBeLessThan(0);
  });

  it('on the park throws that way, even from behind a thing', () => {
    expect(readTap(round, 640, 280)).toEqual({ goTo: null, throwAt: 0 });
    const far = quiet({ holding: 'pie', items: [item({ z: 6.6 })] });
    expect(readTap(far, 640, 390).throwAt).toBe(0);
  });
});

describe('throwing', () => {
  it('makes the person it hits giggle, and scores', () => {
    const steps = play(quiet({ holding: 'pie', walkers: [walker()] }), { ...still, throwAt: 0 }, 60);
    expect(steps[0]!.threw).toBe('pie');
    expect(steps.flatMap(({ hits }) => hits)).toHaveLength(1);
    expect(last(steps)).toMatchObject({ score: 1, holding: null, thrown: [] });
    expect(last(steps).walkers[0]!.splat).toBe('pie');
  });

  it('hits a tapped person who is walking, on any path', () => {
    RULES.lanes.forEach((radius, lane) => {
      for (const speed of [RULES.walkers.maxSpeed, -RULES.fancy.speed]) {
        const someone = walker({ lane, radius, angle: 0.4, speed });
        const throwAt = headingTo({ x: 0, z: 0 }, placeOf(someone)) + 0.05;
        const after = last(play(quiet({ holding: 'pie', walkers: [someone] }), { ...still, throwAt }));
        expect(after.score).toBe(1);
      }
    });
  });

  it('misses when it is thrown the wrong way, and lands on the ground', () => {
    const steps = play(quiet({ holding: 'pie', walkers: [walker()] }), { ...still, throwAt: 0.5 });
    expect(last(steps)).toMatchObject({ score: 0, thrown: [] });
    expect(steps.flatMap(({ landed }) => landed)).toHaveLength(1);
  });

  it('hits the nearest person in the way, and only that one', () => {
    const walkers = [walker({ id: 1, lane: 2, radius: RULES.lanes[2] }), walker({ id: 2 })];
    const after = last(play(quiet({ holding: 'pie', walkers }), { ...still, throwAt: 0 }, 60));
    expect(after.walkers.map(({ splat }) => splat)).toEqual([null, 'pie']);
  });

  it('gives more for someone fancy, and nothing for the same person twice', () => {
    const fancy = quiet({ holding: 'pie', walkers: [walker({ fancy: true })] });
    expect(last(play(fancy, { ...still, throwAt: 0 })).score).toBe(RULES.fancy.giggles);
    const giggling = quiet({ holding: 'pie', walkers: [walker({ splat: 'pie', giggleMs: 5000 })] });
    expect(last(play(giggling, { ...still, throwAt: 0 })).score).toBe(0);
  });

  it('says so when there is nothing to throw, but not on the way to something', () => {
    const empty = play(quiet(), { ...still, throwAt: 0 });
    expect(empty.filter(({ emptyHanded }) => emptyHanded)).toHaveLength(1);
    const going = stepRound(quiet(), { ...still, goTo: { x: 0, z: 6 } }, 16).round;
    expect(stepRound(going, { ...still, throwAt: 0 }, 16).emptyHanded).toBe(false);
  });
});

describe('the people', () => {
  it('stand and giggle, then run off, and somebody new comes', () => {
    const start = quiet({ walkers: [walker({ speed: 1, splat: 'pie', giggleMs: RULES.giggle.ms })], nextWalkerMs: 100 });
    expect(stepRound(start, still, 500).round.walkers[0]).toMatchObject({ angle: 0, radius: RULES.lanes[0] });
    const { walkers } = hold(start, still, 600);
    expect(walkers.some(({ id }) => id === 99)).toBe(false);
    expect(walkers.length).toBeGreaterThan(5);
  });

  it('stay outside the cage, and never all go away', () => {
    let round = startRound(4);
    while (!isOver(round)) {
      round = stepRound(round, still, 16).round;
      expect(round.walkers.length).toBeGreaterThan(8);
      for (const { radius } of round.walkers) expect(radius).toBeGreaterThan(RULES.cage.half * Math.SQRT2 + 1);
    }
  });
});

describe('a round', () => {
  it('is won at the goal', () => {
    expect(hasWon(RULES.goal - 1)).toBe(false);
    expect(hasWon(RULES.goal)).toBe(true);
  });

  it('ends when the time runs out, and then nothing changes', () => {
    const round = playToTheEnd(3, () => still);
    expect(round).toMatchObject({ timeLeftMs: 0, score: 0 });
    expect(stepRound(round, still, 16).round).toBe(round);
  });

  it('is the same every time for the same seed', () => {
    expect(playToTheEnd(8, tapper(900))).toEqual(playToTheEnd(8, tapper(900)));
  });

  it('can be won by a child who takes nearly two seconds for every tap', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      expect(playToTheEnd(seed, tapper(1900)).score).toBeGreaterThanOrEqual(RULES.goal);
    }
  });

  it('can be won with only the keys', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      expect(playToTheEnd(seed, keys).score).toBeGreaterThanOrEqual(RULES.goal);
    }
  });
});

const nearest = <Thing extends Place>(things: readonly Thing[], from: Place) =>
  [...things].sort((one, two) => distance(one, from) - distance(two, from))[0];

/** Someone with a mouse or a finger, who only taps on what they can see. */
function tapper(everyMs: number): Player {
  let next = RULES.roundMs - 1000;
  return (round) => {
    if (round.timeLeftMs > next) return still;
    next = round.timeLeftMs - everyMs;
    const seen = <Thing extends Place>(things: readonly Thing[], height: number) =>
      things.flatMap((thing) => {
        const spot = project(round.player, thing, height);
        const isSeen = spot && spot.x > 60 && spot.x < VIEW.width - 60 && spot.y < VIEW.height;
        return isSeen ? [{ x: thing.x, z: thing.z, spot }] : [];
      });
    const people = round.walkers.filter(({ splat }) => !splat).map(placeOf);
    const choice = nearest(round.holding ? seen(people, 1) : seen(round.items, 0.25), round.player);
    // Nothing to see here: drag to look around.
    return choice ? { ...still, ...readTap(round, choice.spot.x, choice.spot.y) } : { ...still, look: 1.2 };
  };
}

/** Someone with the arrow keys, who turns, runs and throws straight ahead. */
function keys(round: Round): Move {
  const { player, holding, walkers, items } = round;
  const people = walkers.filter(({ splat }) => !splat).map(placeOf);
  const goal = nearest(holding ? people : items, player);
  if (!goal) return still;
  const off = turnBetween(player.heading, headingTo(player, goal));
  if (Math.abs(off) > 0.08) return { ...still, turn: Math.sign(off) };
  return holding ? { ...still, throwAt: player.heading } : { ...still, forward: 1 };
}
