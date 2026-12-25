import { globSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { expect, it } from 'vitest';

it('lists the source and licence of every sound file', () => {
  const rows = readFileSync('src/assets/sounds/SOURCES.md', 'utf8').split('\n');
  const files = globSync('{src,public}/**/*.{wav,mp3,ogg,m4a,aac,flac,webm,opus}').map((file) => basename(file));
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const row = rows.find((line) => line.startsWith(`| \`${file}\` |`));
    expect(row, `${file} is missing from SOURCES.md`).toBeDefined();
    const [, , source, licence] = row!.split('|').map((cell) => cell.trim());
    expect(source, `${file} has no source`).toBeTruthy();
    expect(licence, `${file} has no licence`).toBeTruthy();
  }
});
