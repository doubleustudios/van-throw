import type { Settings } from './settings.ts';

export interface Sound<Name extends string> {
  play(name: Name): void;
  readonly muted: boolean;
  setMuted(muted: boolean): void;
  /** Called on every change of the mute button. */
  onMuted(listener: (muted: boolean) => void): void;
}

type AudioContextClass = new () => AudioContext;

/**
 * Short sound effects. Anything the browser blocks or lacks only means
 * silence; it never throws and never leaves an error in the console.
 */
export function createSound<Name extends string>(options: {
  /** Address of each sound file. */
  files: Readonly<Record<Name, string>>;
  settings: Settings;
  AudioContext?: AudioContextClass | undefined;
  load?: (url: string) => Promise<ArrayBuffer>;
}): Sound<Name> {
  const { files, settings } = options;
  const load = options.load ?? (async (url: string) => (await fetch(url)).arrayBuffer());
  const Context = 'AudioContext' in options ? options.AudioContext : window.AudioContext;
  const listeners: ((muted: boolean) => void)[] = [];

  let context: AudioContext | null = null;
  let volume: GainNode | null = null;
  const buffers = new Map<Name, AudioBuffer>();

  try {
    if (Context) {
      context = new Context();
      volume = context.createGain();
      volume.gain.value = settings.muted ? 0 : 1;
      volume.connect(context.destination);
    }
  } catch {
    context = null;
    volume = null;
  }

  if (context) {
    const ready = context;
    for (const [name, url] of Object.entries(files) as [Name, string][]) {
      load(url)
        .then((bytes) => ready.decodeAudioData(bytes))
        .then((buffer) => buffers.set(name, buffer))
        .catch(() => undefined);
    }
    // Browsers keep sound off until the player touches the page, and iPads
    // turn it off again when the game goes to the background.
    const wake = () => {
      if (ready.state !== 'running') ready.resume().catch(() => undefined);
    };
    for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) {
      window.addEventListener(type, wake, { capture: true, passive: true });
    }
  }

  return {
    play(name) {
      const buffer = buffers.get(name);
      if (!context || !volume || !buffer || settings.muted) return;
      try {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(volume);
        source.start();
      } catch {
        // Silence is fine.
      }
    },
    get muted() {
      return settings.muted;
    },
    setMuted(muted) {
      settings.setMuted(muted);
      // Turning the volume down, and not only skipping new sounds, also cuts
      // off the ones already playing.
      if (volume) volume.gain.value = muted ? 0 : 1;
      for (const listener of listeners) listener(muted);
    },
    onMuted(listener) {
      listeners.push(listener);
    },
  };
}
