import './kit.css';
import { createDialogs, type Dialogs } from './dialogs.ts';
import { createHold, type Hold } from './hold.ts';
import { iconButton, onAnyPress, setIcon } from './parts.ts';
import { openQuiz, type QuizOptions } from './quiz.ts';
import { createScreens, type Screens } from './screens.ts';
import { openSave, type Save, type SaveDefinition } from './save.ts';
import { openSettings } from './settings.ts';
import { createSound, type Sound } from './sound.ts';
import { createSpeech, type Speech } from './speech.ts';
import { createStage, type Stage } from './stage.ts';
import { browserStorage } from './storage.ts';
import { applyTheme } from './theme-css.ts';
import { watchTurn } from './turn.ts';

/** The sounds every game has. The kit plays `tap` and `collect` itself. A game may add more. */
export type KitSound = 'tap' | 'collect' | 'win' | 'tryAgain';

export interface KitOptions<Data, Name extends string> {
  config: { id: string; title: string; width: number; height: number };
  theme: Parameters<typeof applyTheme>[0] & { motion: { screenMs: number } };
  sounds: Readonly<Record<Name | KitSound, string>>;
  save: SaveDefinition<Data>;
  onPause: () => void;
  onResume: () => void;
}

export interface Kit<Data, Name extends string> {
  stage: Stage;
  screens: Screens;
  dialogs: Dialogs;
  /** Take this to pause the game; let go to carry on. */
  hold: Hold;
  sound: Sound<Name | KitSound>;
  speech: Speech;
  save: Save<Data>;
  /** A button that reads `words` aloud, and stops when pressed again. */
  readAloud: (words: () => string) => HTMLButtonElement;
  quiz: (options: QuizOptions) => void;
}

/** Everything a game shares with every other game, ready to use. */
export function createKit<Data, Name extends string>(options: KitOptions<Data, Name>): Kit<Data, Name> {
  const { config, theme } = options;
  applyTheme(theme);
  document.title = config.title;

  const stage = createStage(config);
  const layer = (className: string) => {
    const element = document.createElement('div');
    element.className = className;
    stage.ui.append(element);
    return element;
  };
  const screenLayer = layer('layer');
  const corner = layer('corner');
  const dialogLayer = layer('layer');
  const curtain = document.createElement('div');
  curtain.className = 'curtain';
  stage.root.append(curtain);

  const storage = browserStorage(config.id);
  const speech = createSpeech();
  const hold = createHold(options.onPause, options.onResume);
  const screens = createScreens({
    parent: screenLayer,
    curtain,
    fadeMs: theme.motion.screenMs,
    onChange: speech.stop,
  });
  const dialogs = createDialogs({
    parent: dialogLayer,
    behind: [screenLayer, corner],
    hold,
    onChange: speech.stop,
  });
  const sound = createSound<Name | KitSound>({ files: options.sounds, settings: openSettings(config.id, storage) });
  onAnyPress(() => sound.play('tap'));
  window.addEventListener('pagehide', speech.stop);

  corner.append(muteButton(sound));
  watchTurn({ stage, hold, onChange: speech.stop });

  const readAloud = (words: () => string) => readAloudButton(speech, words);
  return {
    stage,
    screens,
    dialogs,
    hold,
    sound,
    speech,
    save: openSave(config.id, options.save, storage),
    readAloud,
    quiz: (quizOptions) => openQuiz({ dialogs, readAloud, onRight: () => sound.play('collect') }, quizOptions),
  };
}

export function muteButton(sound: Sound<never>): HTMLButtonElement {
  const element = iconButton({ icon: 'soundOn', label: 'Sound', onPress: () => sound.setMuted(!sound.muted) });
  const show = (muted: boolean) =>
    setIcon(element, muted ? 'soundOff' : 'soundOn', muted ? 'Turn sound on' : 'Turn sound off');
  show(sound.muted);
  sound.onMuted(show);
  return element;
}

export function readAloudButton(speech: Speech, words: () => string): HTMLButtonElement {
  // Remembers whose words are being read, so only that button says "stop".
  let mine = false;
  const element = iconButton({
    icon: 'speak',
    label: 'Read aloud',
    onPress: () => {
      if (mine && speech.speaking) {
        speech.stop();
        return;
      }
      speech.stop();
      mine = true;
      speech.speak(words());
    },
  });
  element.hidden = !speech.available;
  element.classList.add('read-aloud');
  const stopListening = speech.onChange((speaking) => {
    if (!element.isConnected) stopListening();
    if (!speaking) mine = false;
    const active = mine && speaking;
    element.classList.toggle('is-speaking', active);
    setIcon(element, active ? 'stop' : 'speak', active ? 'Stop reading' : 'Read aloud');
  });
  return element;
}
