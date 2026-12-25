import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openSettings } from './settings.ts';
import { createSound } from './sound.ts';

const started: string[] = [];
const gain = { gain: { value: 1 }, connect: vi.fn() };
class FakeContext {
  state = 'suspended';
  destination = {};
  createGain = () => gain;
  decodeAudioData = async (bytes: unknown) => bytes;
  resume = vi.fn(async () => {
    this.state = 'running';
  });
  createBufferSource = () => {
    const source = { buffer: null as unknown, connect: vi.fn(), start: () => started.push(String(source.buffer)) };
    return source;
  };
}
const files = { tap: 'tap.wav', win: 'win.wav' };
const load = async (url: string) => url as unknown as ArrayBuffer;
const settle = () => new Promise((resolve) => setTimeout(resolve));
const make = (AudioContext: unknown = FakeContext) =>
  createSound({
    files,
    settings: openSettings('my-game', localStorage),
    AudioContext: AudioContext as never,
    load,
  });

beforeEach(() => {
  localStorage.clear();
  started.length = 0;
  gain.gain.value = 1;
});

describe('createSound', () => {
  it('plays the file that belongs to each name', async () => {
    const sound = make();
    await settle();
    sound.play('tap');
    sound.play('win');
    expect(started).toEqual(['tap.wav', 'win.wav']);
  });

  it('mutes sounds already playing too, and remembers the choice', async () => {
    const sound = make();
    await settle();
    sound.setMuted(true);
    expect(gain.gain.value).toBe(0);
    sound.play('tap');
    expect(started).toEqual([]);

    const later = make();
    expect(later.muted).toBe(true);
    expect(gain.gain.value).toBe(0);
    later.setMuted(false);
    expect(gain.gain.value).toBe(1);
  });

  it('stays quiet and does not fail when audio is missing, blocked or broken', async () => {
    const broken = class {
      constructor() {
        throw new Error('blocked');
      }
    };
    for (const sound of [
      createSound({ files, settings: openSettings('a', null), AudioContext: undefined, load }),
      make(broken),
      createSound({
        files,
        settings: openSettings('a', null),
        AudioContext: FakeContext as never,
        load: () => Promise.reject(new Error('offline')),
      }),
    ]) {
      await settle();
      expect(() => {
        sound.play('tap');
        sound.setMuted(true);
      }).not.toThrow();
    }
    expect(started).toEqual([]);
  });
});
