import type { KitSound } from './kit/kit.ts';
import collect from './assets/sounds/collect.wav?url&no-inline';
import giggle from './assets/sounds/giggle.wav?url&no-inline';
import pickUp from './assets/sounds/pick-up.wav?url&no-inline';
import tap from './assets/sounds/tap.wav?url&no-inline';
import throwing from './assets/sounds/throw.wav?url&no-inline';
import tryAgain from './assets/sounds/try-again.wav?url&no-inline';
import win from './assets/sounds/win.wav?url&no-inline';

/** The game's sound files. Where each came from is in src/assets/sounds/SOURCES.md. */
export const sounds = { tap, collect, win, tryAgain, pickUp, throw: throwing, giggle } satisfies Record<
  KitSound | 'pickUp' | 'throw' | 'giggle',
  string
>;
