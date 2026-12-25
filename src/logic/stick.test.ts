import { describe, expect, it } from 'vitest';
import { readStick } from './stick.ts';

describe('the stick', () => {
  it('does nothing when it is let go, or hardly touched', () => {
    for (const [x, y] of [
      [0, 0],
      [0.15, -0.1],
      [-0.2, 0.15],
    ] as const) {
      const { forward, turn } = readStick(x, y);
      expect(Math.abs(forward) + Math.abs(turn)).toBe(0);
    }
  });

  it('runs up and down, and turns left and right', () => {
    expect(readStick(0, 1)).toEqual({ forward: 1, turn: 0 });
    expect(readStick(0, -1).forward).toBe(-1);
    expect(readStick(1, 0)).toEqual({ forward: 0, turn: 1 });
    expect(readStick(-1, 0).turn).toBe(-1);
  });

  it('runs straight when the push is only nearly straight', () => {
    expect(readStick(0.2, 0.95).turn).toBeCloseTo(0);
  });

  it('runs and turns together when it is pushed to a corner', () => {
    const { forward, turn } = readStick(0.7, 0.7);
    expect(forward).toBeGreaterThan(0.6);
    expect(turn).toBeGreaterThan(0.3);
  });

  it('goes slower for a smaller push', () => {
    expect(readStick(0, 0.4).forward).toBeLessThan(0.5);
    expect(readStick(0.4, 0).turn).toBeLessThan(0.2);
  });
});
