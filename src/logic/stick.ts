import type { Move } from './throw.ts';

/** A resting thumb is never quite still, and never pushes quite straight. */
const REST = { forward: 0.18, turn: 0.22 } as const;

/** What pushing the stick asks the monkey to do: up runs, sideways turns. */
export function readStick(x: number, y: number): Pick<Move, 'forward' | 'turn'> {
  const past = (value: number, rest: number) => Math.sign(value) * Math.max(0, (Math.abs(value) - rest) / (1 - rest));
  const turn = past(x, REST.turn);
  // Small pushes turn gently, to aim. Full speed comes before the very edge.
  return {
    forward: Math.max(-1, Math.min(1, past(y, REST.forward) * 1.3)),
    turn: Math.sign(turn) * Math.abs(turn) ** 1.5,
  };
}
