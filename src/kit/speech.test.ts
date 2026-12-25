import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readAloudButton } from './kit.ts';
import { createSpeech, type Speech } from './speech.ts';

/** Speaks nothing, but remembers what it was asked and ends when told to. */
class FakeEngine {
  spoken: FakeUtterance[] = [];
  cancel = vi.fn(() => {
    // Like a real browser, a cancelled reading reports its end afterwards.
    const last = this.spoken.at(-1);
    queueMicrotask(() => last?.onend?.());
  });
  speak = (utterance: FakeUtterance) => {
    this.spoken.push(utterance);
  };
}
class FakeUtterance {
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly text: string) {}
}

let engine: FakeEngine;
let speech: Speech;
const make = (parts: { engine: unknown; Utterance: unknown }) =>
  createSpeech(parts as Parameters<typeof createSpeech>[0]);
const settle = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => {
  engine = new FakeEngine();
  speech = make({ engine, Utterance: FakeUtterance });
  document.body.replaceChildren();
});

describe('createSpeech', () => {
  it('speaks, and knows when it has finished', () => {
    speech.speak('Hello there');
    expect(engine.spoken[0]!.text).toBe('Hello there');
    expect(speech.speaking).toBe(true);
    engine.spoken[0]!.onend!();
    expect(speech.speaking).toBe(false);
  });

  it('stops at once', () => {
    speech.speak('Hello');
    speech.stop();
    expect(engine.cancel).toHaveBeenCalledTimes(1);
    expect(speech.speaking).toBe(false);
    speech.stop();
    expect(engine.cancel).toHaveBeenCalledTimes(1);
  });

  it('is not confused when a cancelled reading ends late', async () => {
    speech.speak('First');
    const first = engine.spoken[0]!;
    speech.speak('Second');
    first.onend!();
    await settle();
    expect(speech.speaking).toBe(true);
  });

  it('carries on when the engine reports or throws an error', () => {
    speech.speak('Hello');
    engine.spoken[0]!.onerror!();
    expect(speech.speaking).toBe(false);
    engine.speak = () => {
      throw new Error('no voice');
    };
    expect(() => speech.speak('Hello')).not.toThrow();
    expect(speech.speaking).toBe(false);
  });

  it('does nothing on a browser without speech', () => {
    const none = make({ engine: undefined, Utterance: undefined });
    expect(none.available).toBe(false);
    expect(() => {
      none.speak('Hello');
      none.stop();
    }).not.toThrow();
  });
});

describe('the read-aloud button', () => {
  const add = (from: Speech, words: string) => {
    const element = readAloudButton(from, () => words);
    document.body.append(element);
    return element;
  };

  it('speaks, and stops when pressed again', () => {
    const element = add(speech, 'Read these words');
    element.click();
    expect(engine.spoken[0]!.text).toBe('Read these words');
    expect(element.getAttribute('aria-label')).toBe('Stop reading');
    element.click();
    expect(speech.speaking).toBe(false);
    expect(element.getAttribute('aria-label')).toBe('Read aloud');
    expect(engine.spoken).toHaveLength(1);
  });

  it('switches over when another one is pressed', () => {
    const one = add(speech, 'One');
    const two = add(speech, 'Two');
    one.click();
    two.click();
    expect(engine.spoken.map(({ text }) => text)).toEqual(['One', 'Two']);
    expect(one.getAttribute('aria-label')).toBe('Read aloud');
    expect(two.getAttribute('aria-label')).toBe('Stop reading');
  });

  it('is hidden on a browser without speech', () => {
    expect(add(make({ engine: undefined, Utterance: undefined }), 'One').hidden).toBe(true);
    expect(add(speech, 'One').hidden).toBe(false);
  });
});
