// Makes the game's sound effects from plain maths, so nobody else's
// recordings are in the game. Run it again after a change: npm run sounds
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 22050;
const folder = new URL('../src/assets/sounds/', import.meta.url);

/** One soft, bell-like note. Times are in seconds. */
const note = (at, hz, length, volume = 0.5, slideTo = hz) => ({ at, hz, length, volume, slideTo });
/** A wet splat: soft noise that gets duller, the same every time it is made. */
const splat = (at, length, volume) => ({ at, length, volume, wet: true });

const sounds = {
  tap: [note(0, 520, 0.07, 0.45, 380)],
  collect: [note(0, 988, 0.09, 0.4), note(0.07, 1319, 0.22, 0.45)],
  win: [
    note(0, 523, 0.18),
    note(0.13, 659, 0.18),
    note(0.26, 784, 0.18),
    note(0.39, 1047, 0.6, 0.5),
    note(0.39, 784, 0.6, 0.25),
  ],
  'pick-up': [note(0, 420, 0.12, 0.4, 760)],
  throw: [note(0, 260, 0.2, 0.4, 900)],
  // A splat, then "hee hee hee".
  giggle: [
    splat(0, 0.22, 1.3),
    note(0, 300, 0.14, 0.6, 60),
    note(0.2, 880, 0.08, 0.35, 760),
    note(0.3, 990, 0.08, 0.35, 850),
    note(0.4, 1100, 0.12, 0.35, 900),
  ],
  'try-again': [note(0, 494, 0.24, 0.45), note(0.2, 392, 0.45, 0.45)],
};

function render(notes) {
  const seconds = Math.max(...notes.map(({ at, length }) => at + length)) + 0.02;
  const samples = new Float64Array(Math.ceil(seconds * RATE));
  for (const { at, hz, length, volume, slideTo, wet } of notes) {
    if (wet) {
      let random = 7;
      let soft = 0;
      for (let index = 0; index < length * RATE; index += 1) {
        const done = index / (length * RATE);
        random = (random * 16807) % 2147483647;
        soft += ((random / 2147483647) * 2 - 1 - soft) * (0.5 - 0.44 * done);
        samples[Math.floor(at * RATE) + index] += soft * (1 - done) ** 2 * volume * 0.7;
      }
      continue;
    }
    let phase = 0;
    for (let index = 0; index < length * RATE; index += 1) {
      const done = index / (length * RATE);
      phase += (2 * Math.PI * (hz + (slideTo - hz) * done)) / RATE;
      const attack = Math.min(1, index / (0.004 * RATE));
      const fade = (1 - done) ** 2;
      const tone = Math.sin(phase) + 0.25 * Math.sin(2 * phase) + 0.08 * Math.sin(3 * phase);
      samples[Math.floor(at * RATE) + index] += tone * attack * fade * volume * 0.7;
    }
  }
  return samples;
}

function wav(samples) {
  const bytes = Buffer.alloc(44 + samples.length * 2);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(RATE, 24);
  bytes.writeUInt32LE(RATE * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((sample, index) => {
    bytes.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample)) * 32767), 44 + index * 2);
  });
  return bytes;
}

mkdirSync(folder, { recursive: true });
for (const [name, notes] of Object.entries(sounds)) writeFileSync(new URL(`${name}.wav`, folder), wav(render(notes)));
