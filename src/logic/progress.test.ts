import { expect, it } from 'vitest';
import { addRound, progressSave, raiseBest } from './progress.ts';

it('keeps the best score, not the latest', () => {
  const after = addRound(addRound(progressSave.defaults(), 12), 5);
  expect(after).toEqual({ bestScore: 12, roundsPlayed: 2 });
  expect(raiseBest(after, 14)).toEqual({ bestScore: 14, roundsPlayed: 2 });
});
