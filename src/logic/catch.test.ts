import { describe, expect, it } from 'vitest';
import { hasWon, isOver, RULES, startRound, stepRound, type Move, type Round, type Star } from './catch.ts';

const still: Move = { direction: 0, targetX: null };
const star = (values: Partial<Star>): Star => ({ id: 99, x: 640, y: 100, speed: 300, ...values });
const withStars = (stars: Star[], values: Partial<Round> = {}): Round => ({
  ...startRound(1),
  nextStarMs: 10_000,
  stars,
  ...values,
});

function playToTheEnd(seed: number, choose: (round: Round) => Move, ms = 16): Round {
  let round = startRound(seed);
  while (!isOver(round)) round = stepRound(round, choose(round), ms).round;
  return round;
}

describe('falling stars', () => {
  it('fall at their own speed', () => {
    const { round } = stepRound(withStars([star({ y: 100, speed: 300 })]), still, 100);
    expect(round.stars[0]!.y).toBeCloseTo(130);
  });

  it('appear inside the screen, above the top', () => {
    let round = startRound(5);
    const seen = new Map<number, number>();
    while (!isOver(round)) {
      round = stepRound(round, still, 16).round;
      for (const { id, x } of round.stars) seen.set(id, x);
    }
    expect(seen.size).toBeGreaterThan(30);
    for (const x of seen.values()) {
      expect(x).toBeGreaterThanOrEqual(RULES.star.radius);
      expect(x).toBeLessThanOrEqual(RULES.width - RULES.star.radius);
    }
  });

  it('go away once they are below the screen', () => {
    const { round } = stepRound(withStars([star({ x: 100, y: 775 })]), still, 50);
    expect(round.stars).toEqual([]);
    expect(round.score).toBe(0);
  });
});

describe('scoring', () => {
  const line = RULES.player.y - RULES.star.radius;

  it('gives one point for a star that reaches the player', () => {
    const { round, caught } = stepRound(withStars([star({ y: line - 2 })]), still, 20);
    expect(round.score).toBe(1);
    expect(caught).toHaveLength(1);
    expect(round.stars).toEqual([]);
  });

  it('gives nothing for a star out of reach, or one that has already gone past', () => {
    expect(stepRound(withStars([star({ x: 100, y: line - 2 })]), still, 20).round.score).toBe(0);
    expect(stepRound(withStars([star({ y: line + 5 })]), still, 20).round.score).toBe(0);
  });

  it('catches a fast star even in one slow step', () => {
    expect(stepRound(withStars([star({ y: line - 1, speed: 4000 })]), still, 50).round.score).toBe(1);
  });

  it('is won at the goal', () => {
    expect(hasWon(RULES.goal - 1)).toBe(false);
    expect(hasWon(RULES.goal)).toBe(true);
  });
});

describe('the player', () => {
  it('moves with the arrow keys and stops at the edges', () => {
    expect(stepRound(startRound(1), { direction: 1, targetX: null }, 100).round.playerX).toBeCloseTo(640 + 115);
    let round = startRound(1);
    for (let index = 0; index < 100; index += 1) round = stepRound(round, { direction: -1, targetX: null }, 50).round;
    expect(round.playerX).toBe(RULES.player.halfWidth);
  });

  it('goes to the mouse or finger without passing it', () => {
    let round = startRound(1);
    for (let index = 0; index < 60; index += 1) round = stepRound(round, { direction: 0, targetX: 700 }, 16).round;
    expect(round.playerX).toBe(700);
  });
});

describe('a round', () => {
  it('ends when the time runs out, and then nothing changes', () => {
    const round = playToTheEnd(3, () => still);
    expect(round.timeLeftMs).toBe(0);
    expect(stepRound(round, still, 16).round).toBe(round);
  });

  it('is the same every time for the same seed', () => {
    expect(playToTheEnd(8, () => still)).toEqual(playToTheEnd(8, () => still));
  });

  it('can be won by someone who follows the lowest star, for many seeds', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const end = playToTheEnd(seed, ({ stars }) => {
        const lowest = [...stars].filter(({ y }) => y < 610).sort((one, two) => two.y - one.y)[0];
        return { direction: 0, targetX: lowest?.x ?? null };
      });
      expect(hasWon(end.score)).toBe(true);
    }
  });

  it('is hardly ever won by standing still', () => {
    const seeds = Array.from({ length: 200 }, (_, seed) => seed);
    const wins = seeds.filter((seed) => hasWon(playToTheEnd(seed, () => still).score));
    expect(wins.length).toBeLessThan(20);
  });
});
