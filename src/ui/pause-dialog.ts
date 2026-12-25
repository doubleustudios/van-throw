import type { Dialogs } from '../kit/dialogs.ts';
import { button, row, text } from '../kit/parts.ts';
import { words } from './words.ts';

export function openPauseDialog(options: {
  dialogs: Dialogs;
  readAloud: (words: () => string) => HTMLElement;
  onLeave: () => void;
}): void {
  const carryOn = button({ label: words.carryOn, kind: 'go', icon: 'play', onPress: () => dialog.close() });
  carryOn.dataset.autofocus = '';
  const leave = button({ label: words.leave, kind: 'plain', icon: 'home', onPress: options.onLeave });
  const dialog = options.dialogs.open({
    title: words.paused,
    content: [
      text('p', words.pausedHelp),
      row(
        options.readAloud(() => `${words.paused}. ${words.pausedHelp}`),
        carryOn,
        leave,
      ),
    ],
  });
}
