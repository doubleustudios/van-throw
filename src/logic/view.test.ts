import { describe, expect, it } from 'vitest';
import { edgeAt, groundAt, headingAt, headingTo, project, projectLine, toCircle, toSquare, turnBetween, VIEW, type Eyes } from './view.ts';

const eyes: Eyes = { x: 2, z: -3, heading: 0.7 };

describe('what the monkey sees', () => {
  it('has things straight ahead in the middle, and smaller further away', () => {
    const near = project({ x: 0, z: 0, heading: 0 }, { x: 0, z: 4 })!;
    const far = project({ x: 0, z: 0, heading: 0 }, { x: 0, z: 8 })!;
    expect(near.x).toBe(VIEW.width / 2);
    expect(near.scale).toBe(far.scale * 2);
    expect(near.y).toBeGreaterThan(far.y);
    expect(far.y).toBeGreaterThan(VIEW.horizon);
  });

  it('has things on the right on the right, and nothing from behind', () => {
    expect(project({ x: 0, z: 0, heading: 0 }, { x: 1, z: 4 })!.x).toBeGreaterThan(VIEW.width / 2);
    expect(project({ x: 0, z: 0, heading: Math.PI / 2 }, { x: 4, z: 0 })!.x).toBeCloseTo(VIEW.width / 2);
    expect(project({ x: 0, z: 0, heading: 0 }, { x: 0, z: -4 })).toBeNull();
  });

  it('cuts a line off where it goes behind', () => {
    const ahead = { x: 0, z: 0, heading: 0 };
    const [from, to] = projectLine(ahead, { x: 1, z: -5 }, { x: 1, z: 5 })!;
    expect(from.scale).toBeCloseTo(VIEW.focal / VIEW.near);
    expect(to).toEqual(project(ahead, { x: 1, z: 5 }));
    expect(projectLine(ahead, { x: 1, z: -5 }, { x: 4, z: -1 })).toBeNull();
  });

  it('finds the place on the ground under a spot on the screen', () => {
    for (const [x, y] of [
      [200, 500],
      [640, 700],
      [1100, 350],
    ] as const) {
      const place = groundAt(eyes, x, y)!;
      const spot = project(eyes, place)!;
      expect(spot.x).toBeCloseTo(x);
      expect(spot.y).toBeCloseTo(y);
      expect(turnBetween(headingAt(eyes, x), headingTo(eyes, place))).toBeCloseTo(0);
    }
    expect(groundAt(eyes, 640, 200)).toBeNull();
  });

  it('finds the edges on the ground all around, round or square', () => {
    for (let heading = 0; heading < 6.3; heading += 0.3) {
      for (const x of [0, 400, 1280]) {
        const looking = { ...eyes, heading };
        const round = groundAt(looking, x, edgeAt(looking, toCircle(12), x))!;
        expect(Math.hypot(round.x, round.z)).toBeCloseTo(12);
        const square = groundAt(looking, x, edgeAt(looking, toSquare(7.5), x))!;
        expect(Math.max(Math.abs(square.x), Math.abs(square.z))).toBeCloseTo(7.5);
      }
    }
  });

  it('turns the shortest way', () => {
    expect(turnBetween(3, -3)).toBeCloseTo(Math.PI * 2 - 6);
    expect(turnBetween(20, 20.5)).toBeCloseTo(0.5);
    expect(turnBetween(-9, 9)).toBeCloseTo(18 - Math.PI * 6);
  });
});
