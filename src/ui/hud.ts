import { iconButton, progressBar, scoreCounter } from '../kit/parts.ts';
import type { Screen } from '../kit/screens.ts';
import { words } from './words.ts';

export interface Hud extends Screen {
  setScore(score: number): void;
  setTime(fractionLeft: number): void;
}

/** The score, the time left and the pause button, over the game. */
export function hud(onPause: () => void): Hud {
  const score = scoreCounter(words.score, 'smile');
  const time = progressBar(words.timeLeft, 1);
  const element = document.createElement('section');
  element.className = 'hud';
  element.append(score.element, time.element, iconButton({ icon: 'pause', label: words.pause, onPress: onPause }));

  // Escape or P pauses from anywhere, so a keyboard player need not find the button.
  const onKey = (event: KeyboardEvent) => {
    if (event.repeat || (event.key !== 'Escape' && event.key.toLowerCase() !== 'p')) return;
    onPause();
  };
  window.addEventListener('keydown', onKey);
  return {
    element,
    setScore: score.set,
    setTime: time.set,
    onLeave: () => window.removeEventListener('keydown', onKey),
  };
}
