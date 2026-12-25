import { beforeEach, describe, expect, it, vi } from 'vitest';
import { button } from './parts.ts';

const act = vi.fn();
let element: HTMLButtonElement;

beforeEach(() => {
  act.mockClear();
  element = button({ label: 'Go', onPress: act });
  element.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 100 }) as DOMRect;
  element.setPointerCapture = () => undefined;
  document.body.replaceChildren(element);
});

const pointer = (type: string, x: number, y = 50) =>
  element.dispatchEvent(new PointerEvent(type, { pointerId: 1, button: 0, clientX: x, clientY: y, bubbles: true }));
const key = (type: string, name: string, repeat = false) =>
  element.dispatchEvent(new KeyboardEvent(type, { key: name, repeat, bubbles: true, cancelable: true }));

describe('a button', () => {
  it('acts when let go, not when pressed', () => {
    pointer('pointerdown', 50);
    expect(element.classList.contains('is-pressed')).toBe(true);
    expect(act).not.toHaveBeenCalled();
    pointer('pointerup', 50);
    expect(act).toHaveBeenCalledTimes(1);
    expect(element.classList.contains('is-pressed')).toBe(false);
  });

  it('is cancelled by sliding off, and brought back by sliding on again', () => {
    pointer('pointerdown', 50);
    pointer('pointermove', 150);
    expect(element.classList.contains('is-pressed')).toBe(false);
    pointer('pointerup', 150);
    expect(act).not.toHaveBeenCalled();

    pointer('pointerdown', 50);
    pointer('pointermove', 150);
    pointer('pointermove', 90);
    pointer('pointerup', 90);
    expect(act).toHaveBeenCalledTimes(1);
  });

  it('still acts when the browser takes focus away during a press', () => {
    element.focus();
    pointer('pointerdown', 50);
    element.blur();
    pointer('pointerup', 50);
    expect(act).toHaveBeenCalledTimes(1);

    key('keydown', 'Enter');
    element.dispatchEvent(new FocusEvent('blur'));
    key('keyup', 'Enter');
    expect(act).toHaveBeenCalledTimes(1);
  });

  it('acts once for a pointer press followed by the browser’s own click', () => {
    pointer('pointerdown', 50);
    pointer('pointerup', 50);
    element.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    expect(act).toHaveBeenCalledTimes(1);
  });

  it.each(['Enter', ' '])('works from the keyboard with %j, once however long it is held', (name) => {
    key('keydown', name);
    key('keydown', name, true);
    expect(act).not.toHaveBeenCalled();
    key('keyup', name);
    expect(act).toHaveBeenCalledTimes(1);
  });

  it('ignores a key that was pressed somewhere else', () => {
    key('keyup', 'Enter');
    expect(act).not.toHaveBeenCalled();
  });

  it('does nothing when disabled', () => {
    element.disabled = true;
    pointer('pointerdown', 50);
    pointer('pointerup', 50);
    key('keydown', 'Enter');
    key('keyup', 'Enter');
    expect(act).not.toHaveBeenCalled();
  });
});
