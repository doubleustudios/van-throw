import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { makeManifest, makeServiceWorker } from './pwa.ts';

it('fills in every blank in the service worker', () => {
  const source = readFileSync('tools/service-worker.js', 'utf8');
  const made = makeServiceWorker(source, 'my-game', 'abc123', ['index.html']);
  expect(made).toContain('const GAME = "my-game"');
  expect(made).toContain('const VERSION = "abc123"');
  expect(made).not.toContain('__');
});

it('opens full screen in landscape, at whatever address the game has', () => {
  const manifest = makeManifest({ id: 'a', title: 'A Game', backgroundColor: '#112233' });
  expect(manifest).toMatchObject({ name: 'A Game', start_url: './', scope: './', orientation: 'landscape' });
  expect(manifest.icons.every(({ src }) => !src.startsWith('/'))).toBe(true);
});
