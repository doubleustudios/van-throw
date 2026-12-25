/** The next number from 0 up to 1, and the seed to use after it. */
export function nextRandom(seed: number): { value: number; seed: number } {
  // mulberry32: tiny, fast, and the same on every device.
  const next = (seed + 1831565813) | 0;
  let mixed = Math.imul(next ^ (next >>> 15), 1 | next);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
  return { value: ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296, seed: next };
}

/** A different seed each time, for when nothing needs repeating. */
export const freshSeed = () => Math.floor(Math.random() * 2 ** 31);
