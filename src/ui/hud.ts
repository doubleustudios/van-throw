import { joystick } from '../kit/joystick.ts';
import { button, iconButton, progressBar, scoreCounter } from '../kit/parts.ts';
import type { Screen } from '../kit/screens.ts';
import { words } from './words.ts';

export interface Hud extends Screen {
  setScore(score: number): void;
  setTime(fractionLeft: number): void;
  /** The throw button looks ready only when there is something to throw. */
  setHolding(holding: boolean): void;
}

/** The score, the time left and the pause button over the game, with the stick and the throw button below. */
export function hud(options: {
  onPause: () => void;
  onStick: (x: number, y: number) => void;
  onThrow: () => void;
}): Hud {
  const score = scoreCounter(words.score, 'smile');
  const time = progressBar(words.timeLeft, 1);
  const top = document.createElement('div');
  top.className = 'hud-top';
  top.append(score.element, time.element, iconButton({ icon: 'pause', label: words.pause, onPress: options.onPause }));

  const stick = joystick(options.onStick);
  const throwing = button({ label: words.throw, icon: 'throw', onPress: options.onThrow });
  throwing.classList.add('throw-button');
  const setHolding = (holding: boolean) => throwing.classList.toggle('is-empty', !holding);
  setHolding(false);

  const element = document.createElement('section');
  element.className = 'hud';
  element.append(top, stick.element, throwing);

  // Escape or P pauses from anywhere, so a keyboard player need not find the button.
  const onKey = (event: KeyboardEvent) => {
    if (event.repeat || (event.key !== 'Escape' && event.key.toLowerCase() !== 'p')) return;
    options.onPause();
  };
  window.addEventListener('keydown', onKey);
  return {
    element,
    setScore: score.set,
    setTime: time.set,
    setHolding,
    onLeave: () => {
      stick.release();
      window.removeEventListener('keydown', onKey);
    },
  };
}
