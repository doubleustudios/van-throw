import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDialogs } from './dialogs.ts';
import { createHold } from './hold.ts';
import { button } from './parts.ts';
import { createScreens, type Screen } from './screens.ts';

const screen = (name: string, extra: Partial<Screen> = {}): Screen => {
  const element = document.createElement('section');
  element.id = name;
  return { element, ...extra };
};

let reduced = false;
beforeEach(() => {
  vi.useFakeTimers();
  document.body.replaceChildren();
  reduced = false;
  vi.spyOn(window, 'matchMedia').mockImplementation(() => ({ matches: reduced }) as MediaQueryList);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('createScreens', () => {
  const make = () => {
    const curtain = document.createElement('div');
    return { curtain, screens: createScreens({ parent: document.body, curtain, fadeMs: 400 }) };
  };

  it('fades for the time in the theme, and starts only one change at a time', async () => {
    const { curtain, screens } = make();
    screens.show(() => screen('one'));
    await vi.advanceTimersByTimeAsync(0);

    const onShown = vi.fn();
    expect(screens.show(() => screen('two', { onShown }))).toBe(true);
    expect(screens.show(() => screen('three'))).toBe(false);
    expect(curtain.className).toContain('is-closed');
    await vi.advanceTimersByTimeAsync(199);
    expect(document.querySelector('#one')).not.toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(document.querySelector('#one')).toBeNull();
    expect(document.querySelector('#two')).not.toBeNull();
    await vi.advanceTimersByTimeAsync(199);
    expect(screens.changing).toBe(true);
    expect(onShown).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(screens.changing).toBe(false);
    expect(onShown).toHaveBeenCalledTimes(1);
    expect(curtain.className).toBe('');
    expect(document.querySelector('#three')).toBeNull();
  });

  it('changes at once, with no fade, when the player asked for less movement', async () => {
    reduced = true;
    const { curtain, screens } = make();
    screens.show(() => screen('one'));
    await vi.advanceTimersByTimeAsync(0);
    const onShown = vi.fn();
    screens.show(() => screen('two', { onShown }));
    expect(document.querySelector('#two')).not.toBeNull();
    expect(curtain.className).toBe('');
    await vi.advanceTimersByTimeAsync(0);
    expect(onShown).toHaveBeenCalledTimes(1);
  });
});

describe('createDialogs', () => {
  it('pauses, takes keyboard focus, and gives both back', () => {
    const pause = vi.fn();
    const resume = vi.fn();
    const behind = document.createElement('div');
    const opener = button({ label: 'Open', onPress: () => undefined });
    behind.append(opener);
    document.body.append(behind);
    opener.focus();
    const dialogs = createDialogs({ parent: document.body, behind: [behind], hold: createHold(pause, resume) });
    const inside = button({ label: 'Close', onPress: () => dialog.close() });
    const onClose = vi.fn();
    const dialog = dialogs.open({ title: 'Hello', content: [inside], onClose });

    expect(pause).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(inside);
    expect(behind.inert).toBe(true);

    inside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(dialogs.isOpen).toBe(false);
    expect(behind.inert).toBe(false);
    expect(document.activeElement).toBe(opener);
    expect(resume).toHaveBeenCalledTimes(1);
    dialog.close();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays paused until the last thing holding the game lets go', () => {
    const resume = vi.fn();
    const hold = createHold(vi.fn(), resume);
    const one = hold.take();
    const two = hold.take();
    one();
    one();
    expect(resume).not.toHaveBeenCalled();
    two();
    expect(resume).toHaveBeenCalledTimes(1);
  });
});
