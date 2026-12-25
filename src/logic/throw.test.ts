import { describe, expect, it } from 'vitest';
import {
  hasWon,
  isOver,
  RULES,
  startRound,
  stepRound,
  type Item,
  type Move,
  type Round,
  type Step,
  type Walker,
} from './throw.ts';

const still: Move = { direction: 0, goTo: null, throwAt: null };
const pie = (x: number): Item => ({ id: 90, kind: 'pie', x });
const walker = (values: Partial<Walker> = {}): Walker => ({
  id: 99,
  look: 0,
  fancy: false,
  lane: 1,
  x: 520,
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
function play(round: Round, move: Move, steps = 60): Step[] {
  const all = [stepRound(round, move, 16)];
  while (all.length < steps) all.push(stepRound(all.at(-1)!.round, still, 16));
  return all;
}
const last = (steps: Step[]) => steps.at(-1)!.round;

type Player = (round: Round) => Move;
function playToTheEnd(seed: number, choose: Player, ms = 16): Round {
  let round = startRound(seed);
  while (!isOver(round)) round = stepRound(round, choose(round), ms).round;
  return round;
}

describe('picking up', () => {
  it('goes to a tapped thing and picks up that one, not one on the way', () => {
    const round = quiet({ items: [{ ...pie(650), kind: 'jelly' }, { ...pie(910), id: 91 }] });
    const after = last(play(round, { ...still, goTo: 920 }));
    expect(after.holding).toBe('pie');
    expect(after.items).toEqual([{ id: 90, kind: 'jelly', x: 650 }]);
  });

  it('picks up the first thing walked into with the keys', () => {
    let round = quiet({ items: [{ ...pie(650), kind: 'jelly' }, { ...pie(910), id: 91 }] });
    for (let step = 0; step < 20; step += 1) round = stepRound(round, { ...still, direction: 1 }, 16).round;
    expect(round.holding).toBe('jelly');
  });

  it('holds only one thing', () => {
    const after = last(play(quiet({ items: [pie(650)], holding: 'sock' }), { ...still, goTo: 650 }));
    expect(after.playerX).toBe(650);
    expect(after.holding).toBe('sock');
    expect(after.items).toHaveLength(1);
  });

  it('puts new things in empty places, away from the monkey', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      let round = quiet({ seed, nextItemMs: 0 });
      for (let step = 0; step < 300; step += 1) round = stepRound(round, still, 16).round;
      const places = round.items.map(({ x }) => x);
      expect(places).toHaveLength(RULES.items.count);
      expect(new Set(places).size).toBe(RULES.items.count);
      expect(places).not.toContain(RULES.player.startX);
    }
  });

  it('never leaves the cage', () => {
    let round = quiet();
    for (let step = 0; step < 100; step += 1) round = stepRound(round, { ...still, direction: -1 }, 50).round;
    expect(round.playerX).toBe(RULES.player.minX);
    expect(last(play(round, { ...still, goTo: 5000 }, 100)).playerX).toBe(RULES.player.maxX);
  });
});

describe('throwing', () => {
  const up = { x: 520, y: 0 };

  it('makes the person it hits giggle, and scores', () => {
    const steps = play(quiet({ holding: 'pie', walkers: [walker()] }), { ...still, throwAt: up });
    expect(steps[0]!.threw).toBe('pie');
    expect(steps.flatMap(({ hits }) => hits)).toHaveLength(1);
    expect(last(steps)).toMatchObject({ score: 1, holding: null, thrown: [] });
    expect(last(steps).walkers[0]!.splat).toBe('pie');
  });

  it('hits the nearest person in the way, and only that one', () => {
    const walkers = [walker({ id: 1, lane: 0 }), walker({ id: 2, lane: 2 })];
    const after = last(play(quiet({ holding: 'pie', walkers }), { ...still, throwAt: up }));
    expect(after.walkers.map(({ splat }) => splat)).toEqual([null, 'pie']);
  });

  it('hits a tapped person who is strolling, in any lane', () => {
    for (const lane of [0, 1, 2]) {
      const someone = walker({ lane, x: 900, speed: RULES.walker.maxSpeed });
      const at = { x: 900, y: RULES.lanes[lane]!.y };
      expect(last(play(quiet({ holding: 'pie', walkers: [someone] }), { ...still, throwAt: at })).score).toBe(1);
    }
  });

  it('gives more for someone fancy', () => {
    const round = quiet({ holding: 'pie', walkers: [walker({ fancy: true })] });
    expect(last(play(round, { ...still, throwAt: up })).score).toBe(RULES.fancy.giggles);
  });

  it('cannot score twice from the same person', () => {
    const giggling = walker({ splat: 'pie', giggleMs: 5000 });
    const steps = play(quiet({ holding: 'pie', walkers: [giggling] }), { ...still, throwAt: up });
    expect(last(steps)).toMatchObject({ score: 0, thrown: [] });
  });

  it('hits even in one slow step', () => {
    const round = quiet({ holding: 'pie', walkers: [walker()] });
    expect(stepRound(round, { ...still, throwAt: up }, 400).round.score).toBe(1);
  });

  it('always goes out of the cage, however low the aim', () => {
    const [first] = play(quiet({ holding: 'pie' }), { ...still, throwAt: { x: 520, y: 700 } });
    expect(first!.round.thrown[0]!.speedY).toBeLessThan(0);
  });

  it('waits for a monkey on the way to something', () => {
    const round = quiet({ items: [pie(910)], walkers: [walker()] });
    const going = stepRound(round, { ...still, goTo: 910 }, 16);
    const asked = play(going.round, { ...still, throwAt: { x: 520, y: 280 } });
    expect(asked.some(({ emptyHanded }) => emptyHanded)).toBe(false);
    expect(last(asked).score).toBe(1);
  });

  it('says so when there is nothing to throw', () => {
    const steps = play(quiet(), { ...still, throwAt: up });
    expect(steps.map(({ emptyHanded }) => emptyHanded).filter(Boolean)).toHaveLength(1);
    expect(last(steps).thrown).toEqual([]);
  });
});

describe('the people', () => {
  it('stand and giggle, then run off', () => {
    let round = quiet({ walkers: [walker({ speed: 100, splat: 'pie', giggleMs: RULES.giggle.ms })] });
    round = stepRound(round, still, 500).round;
    expect(round.walkers[0]!.x).toBe(520);
    for (let step = 0; step < 300; step += 1) round = stepRound(round, still, 16).round;
    expect(round.walkers).toEqual([]);
  });

  it('come from both sides, in every lane, and a few are fancy', () => {
    const seen = new Map<number, Walker>();
    let round = startRound(4);
    while (!isOver(round)) {
      round = stepRound(round, still, 16).round;
      for (const one of round.walkers) seen.set(one.id, one);
    }
    const people = [...seen.values()];
    expect(new Set(people.map(({ lane }) => lane)).size).toBe(RULES.lanes.length);
    expect(new Set(people.map(({ speed }) => Math.sign(speed))).size).toBe(2);
    const fancy = people.filter((one) => one.fancy).length;
    expect(fancy).toBe(Math.floor(people.length / RULES.fancy.every));
    expect(fancy).toBeGreaterThan(3);
  });
});

describe('a round', () => {
  it('is won at the goal', () => {
    expect(hasWon(RULES.goal - 1)).toBe(false);
    expect(hasWon(RULES.goal)).toBe(true);
  });

  it('ends when the time runs out, and then nothing changes', () => {
    const round = playToTheEnd(3, () => still);
    expect(round.timeLeftMs).toBe(0);
    expect(round.score).toBe(0);
    expect(stepRound(round, still, 16).round).toBe(round);
  });

  it('is the same every time for the same seed', () => {
    expect(playToTheEnd(8, tapper(900))).toEqual(playToTheEnd(8, tapper(900)));
  });

  it('can be won by a child who takes over a second for every tap', () => {
    for (let seed = 0; seed < 40; seed += 1) expect(hasWon(playToTheEnd(seed, tapper(1200)).score)).toBe(true);
  });

  it('can be won with only left, right and up', () => {
    for (let seed = 0; seed < 40; seed += 1) expect(hasWon(playToTheEnd(seed, keys).score)).toBe(true);
  });

  it('is seldom won by throwing slowly without looking', () => {
    const seeds = Array.from({ length: 100 }, (_, seed) => seed);
    const wins = seeds.filter((seed) => {
      const wild: Player = (round) => tap(round, { x: 640, y: 0 });
      return hasWon(playToTheEnd(seed, slowly(2200, wild)).score);
    });
    expect(wins.length).toBeLessThan(25);
  });
});

const nearest = <Thing extends { x: number }>(things: readonly Thing[], x: number) =>
  [...things].sort((one, two) => Math.abs(one.x - x) - Math.abs(two.x - x))[0];

/** Taps something to pick it up, or the given place to throw what is held. */
function tap(round: Round, at: { x: number; y: number }): Move {
  if (round.holding) return { ...still, throwAt: at };
  return { ...still, goTo: nearest(round.items, round.playerX)?.x ?? null };
}

/** Acts once, then does nothing for a while. */
function slowly(everyMs: number, choose: Player): Player {
  let next = RULES.roundMs - everyMs;
  return (round) => {
    if (round.timeLeftMs > next) return still;
    next = round.timeLeftMs - everyMs;
    return choose(round);
  };
}

/** Someone with a mouse or a finger, who throws at whoever is nearest. */
function tapper(everyMs: number): Player {
  return slowly(everyMs, (round) => {
    const people = round.walkers.filter(({ splat, x }) => !splat && x > 40 && x < RULES.width - 40);
    const someone = nearest(people, round.playerX);
    return tap(round, someone ? { x: someone.x, y: RULES.lanes[someone.lane]!.y } : { x: 640, y: 0 });
  });
}

/** Someone with the arrow keys, who walks under people and throws straight up. */
function keys(round: Round): Move {
  const people = round.walkers.filter(({ splat, x }) => !splat && x > 100 && x < 940);
  const goal = round.holding ? nearest(people, round.playerX) : nearest(round.items, round.playerX);
  if (!goal) return still;
  const away = goal.x - round.playerX;
  if (round.holding && Math.abs(away) < 30) return { ...still, throwAt: { x: round.playerX, y: 0 } };
  return { ...still, direction: Math.sign(away) };
}
