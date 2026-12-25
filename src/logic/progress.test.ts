import { expect, it } from 'vitest';
import { openSave } from '../kit/save.ts';
import { addRound, progressSave, raiseBest } from './progress.ts';

it('keeps the best score, not the latest', () => {
  const after = addRound(addRound(progressSave.defaults(), 12), 5);
  expect(after).toEqual({ bestScore: 12, roundsPlayed: 2 });
  expect(raiseBest(after, 14)).toEqual({ bestScore: 14, roundsPlayed: 2 });
});

it('upgrades a version 1 save and keeps its best score', () => {
  localStorage.setItem('game.save', JSON.stringify({ version: 1, data: { best: 17 } }));
  const save = openSave('game', progressSave, localStorage);
  expect(save.status).toBe('upgraded');
  expect(save.data).toEqual({ bestScore: 17, roundsPlayed: 0 });
});
