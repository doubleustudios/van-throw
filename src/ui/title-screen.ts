import { icon } from '../kit/icons.ts';
import { button, row, text } from '../kit/parts.ts';
import type { Screen } from '../kit/screens.ts';
import { words } from './words.ts';

export function titleScreen(options: {
  title: string;
  goal: number;
  bestScore: number;
  /** False when the browser is not keeping progress. */
  kept: boolean;
  readAloud: (words: () => string) => HTMLElement;
  onPlay: () => void;
}): Screen {
  const lines = [`${words.howToPlay} ${words.goal(options.goal)}`, words.stick, words.otherWays];
  const best = options.bestScore > 0 ? words.best(options.bestScore) : null;
  const notKept = options.kept ? null : words.notKept;
  const spoken = [options.title, ...lines, best, notKept].filter(Boolean).join(' ');

  const play = button({ label: words.play, kind: 'go', icon: 'play', onPress: options.onPlay });
  const name = row(icon('monkey'), text('h1', options.title));
  name.classList.add('name');
  const element = document.createElement('section');
  element.className = 'title-screen';
  element.append(
    name,
    ...lines.map((line) => text('p', line)),
    row(
      options.readAloud(() => spoken),
      play,
    ),
  );
  if (best) element.append(text('p', best, 'best'));
  if (notKept) element.append(text('p', notKept, 'small'));
  return { element, focus: play };
}
