/**
 * Every interface part in every state. Open /showcase.html while `npm run dev`
 * is running. It is never part of the built game.
 */
import { createDialogs } from '../kit/dialogs.ts';
import { createHold } from '../kit/hold.ts';
import { icon, iconNames } from '../kit/icons.ts';
import '../kit/kit.css';
import { readAloudButton } from '../kit/kit.ts';
import {
  button,
  iconButton,
  onAnyPress,
  panel,
  progressBar,
  row,
  scoreCounter,
  text,
  type ButtonKind,
} from '../kit/parts.ts';
import { openQuiz } from '../kit/quiz.ts';
import { openSettings } from '../kit/settings.ts';
import { createSound } from '../kit/sound.ts';
import { createSpeech } from '../kit/speech.ts';
import { applyTheme } from '../kit/theme-css.ts';
import { sounds } from '../sounds.ts';
import { theme } from '../theme.ts';
import './showcase.css';

applyTheme(theme);
const page = document.createElement('main');
page.className = 'showcase';
const dialogLayer = document.createElement('div');
dialogLayer.className = 'showcase-dialogs';
document.body.append(page, dialogLayer);

const speech = createSpeech();
const sound = createSound({ files: sounds, settings: openSettings('showcase', null) });
onAnyPress(() => sound.play('tap'));
const nothing = () => undefined;
const status = text('p', 'The game is running.');
const hold = createHold(
  () => (status.textContent = 'The game is paused.'),
  () => (status.textContent = 'The game is running.'),
);
const dialogs = createDialogs({ parent: dialogLayer, behind: [page], hold, onChange: speech.stop });
const readAloud = (words: () => string) => readAloudButton(speech, words);

const section = (title: string, ...items: HTMLElement[]) => {
  const element = document.createElement('section');
  element.append(text('h2', title), row(...items));
  page.append(element);
};
const labelled = (label: string, item: HTMLElement) => {
  const element = document.createElement('figure');
  const caption = document.createElement('figcaption');
  caption.textContent = label;
  element.append(item, caption);
  return element;
};

const states: [string, (element: HTMLButtonElement) => void][] = [
  ['Normal', nothing],
  ['Hover', (element) => (element.dataset.state = 'hover')],
  ['Pressed', (element) => element.classList.add('is-pressed')],
  ['Keyboard focus', (element) => (element.dataset.state = 'focus')],
  ['Disabled', (element) => (element.disabled = true)],
];
const inEveryState = (make: () => HTMLButtonElement) =>
  states.map(([label, change]) => {
    const element = make();
    change(element);
    return labelled(label, element);
  });

page.append(text('h1', 'Interface parts'));
section(
  'Colours',
  ...Object.entries(theme.colors).map(([name, value]) => {
    const swatch = document.createElement('div');
    swatch.className = 'swatch';
    swatch.style.background = value;
    return labelled(name, swatch);
  }),
);
for (const kind of ['primary', 'go', 'stop', 'plain'] satisfies ButtonKind[]) {
  section(`Button: ${kind}`, ...inEveryState(() => button({ label: 'Play', kind, onPress: nothing })));
}
section('Icon button', ...inEveryState(() => iconButton({ label: 'Pause', icon: 'pause', onPress: nothing })));
section(
  'Icons',
  ...iconNames.map((name) => {
    const holder = icon(name);
    holder.style.fontSize = 'var(--font-size-title)';
    return labelled(name, holder);
  }),
);
section(
  'Read aloud',
  readAloud(() => 'Any message can be read aloud.'),
);
section(
  'Progress bar',
  ...[0, 0.35, 1].map((fraction) => labelled(`${fraction * 100}%`, progressBar('Example', fraction).element)),
);
const score = scoreCounter('Example score', 'star', 7);
let points = 7;
section('Score counter', score.element, button({ label: 'Add one', onPress: () => score.set((points += 1)) }));
section('Panel', panel(text('h2', 'A panel'), text('p', 'Holds words and buttons together.')));
section(
  'Sounds',
  ...(Object.keys(sounds) as (keyof typeof sounds)[]).map((name) =>
    button({ label: name, kind: 'plain', onPress: () => sound.play(name) }),
  ),
);
section(
  'Dialogs',
  button({
    label: 'Open a dialog',
    onPress: () => {
      const words = 'The game is paused while this is open.';
      const dialog = dialogs.open({
        title: 'A dialog',
        content: [
          text('p', words),
          row(
            readAloud(() => `A dialog. ${words}`),
            button({ label: 'Close', kind: 'go', onPress: () => dialog.close() }),
          ),
        ],
      });
    },
  }),
  button({
    label: 'Open the maths quiz',
    onPress: () =>
      openQuiz(
        { dialogs, readAloud, onRight: () => sound.play('collect') },
        { operation: 'subtract', largest: 10, questions: 3, onFinish: nothing },
      ),
  }),
  status,
);
