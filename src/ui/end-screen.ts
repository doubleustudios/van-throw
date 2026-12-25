import { icon } from '../kit/icons.ts';
import { button, panel, row, text } from '../kit/parts.ts';
import type { Screen } from '../kit/screens.ts';
import { words } from './words.ts';

export interface Ending {
  won: boolean;
  score: number;
  goal: number;
  newBest: boolean;
  /** Giggles from the maths bonus, or null when it has not been played. */
  bonus: number | null;
}

export interface EndScreen extends Screen {
  show(ending: Ending): void;
}

export function endScreen(
  first: Ending,
  options: {
    readAloud: (words: () => string) => HTMLElement;
    onPlayAgain: () => void;
    onHome: () => void;
    onBonus: () => void;
  },
): EndScreen {
  let spoken = '';
  const box = panel();
  const element = document.createElement('section');
  element.className = 'end-screen';
  element.append(box);

  const again = button({ label: words.playAgain, kind: 'go', icon: 'again', onPress: options.onPlayAgain });
  const bonus = button({ label: words.bonus, icon: 'smile', onPress: options.onBonus });
  const home = button({ label: words.leave, kind: 'plain', icon: 'home', onPress: options.onHome });
  const readAloud = options.readAloud(() => spoken);

  const show = (ending: Ending) => {
    const title = ending.won ? words.won : words.lost;
    const lines = [
      ending.bonus === null ? null : words.bonusDone(ending.bonus),
      ending.won ? null : words.tryAgain(ending.goal),
      ending.newBest ? words.newBest : null,
    ].filter((line) => line !== null);
    spoken = [title, words.giggles(ending.score), ...lines].join(' ');

    const count = document.createElement('div');
    count.className = 'end-score';
    count.append(icon('smile'), String(ending.score));
    count.setAttribute('role', 'img');
    count.setAttribute('aria-label', words.giggles(ending.score));
    bonus.hidden = ending.bonus !== null;
    box.replaceChildren(
      text('h2', title),
      count,
      ...lines.map((line) => text('p', line)),
      row(readAloud, again, bonus),
      home,
    );
  };
  show(first);
  return { element, focus: again, show };
}
