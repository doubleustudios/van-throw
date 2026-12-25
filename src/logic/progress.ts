import type { SaveDefinition } from '../kit/save.ts';

/** What this game remembers between visits. */
export interface Progress {
  bestScore: number;
  roundsPlayed: number;
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

export const progressSave: SaveDefinition<Progress> = {
  version: 2,
  defaults: () => ({ bestScore: 0, roundsPlayed: 0 }),
  validate: (data): data is Progress =>
    typeof data === 'object' &&
    data !== null &&
    'bestScore' in data &&
    isCount(data.bestScore) &&
    'roundsPlayed' in data &&
    isCount(data.roundsPlayed),
  migrations: {
    // Version 1 held only the best score, as { best }. It is here to show how
    // a migration is written.
    1: (data) => ({ bestScore: (data as { best: number }).best, roundsPlayed: 0 }),
  },
};

/** Counts a finished round, and keeps the score if it is the best so far. */
export const addRound = (progress: Progress, score: number): Progress => ({
  bestScore: Math.max(progress.bestScore, score),
  roundsPlayed: progress.roundsPlayed + 1,
});

/** Raises the best score, for points earned after the round. */
export const raiseBest = (progress: Progress, score: number): Progress => ({
  ...progress,
  bestScore: Math.max(progress.bestScore, score),
});
