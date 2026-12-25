import type { Hold } from './hold.ts';
import { icon } from './icons.ts';
import { text } from './parts.ts';
import type { Stage } from './stage.ts';

/** Upright, and worked by touch alone. A tall window on a computer is fine. */
const UPRIGHT = '(orientation: portrait) and (hover: none) and (pointer: coarse)';

/** Asks for the iPad to be turned while it is held upright, with the game paused. */
export function watchTurn(options: { stage: Stage; hold: Hold; onChange?: () => void }): void {
  const query = window.matchMedia?.(UPRIGHT);
  if (!query) return;
  const { stage, hold } = options;

  const message = document.createElement('div');
  message.className = 'turn';
  message.setAttribute('role', 'alert');
  message.hidden = true;
  const words = text('p', '');
  message.append(icon('turn'), words);
  stage.root.after(message);

  let letGo: (() => void) | null = null;
  let focused: Element | null = null;
  const update = () => {
    const upright = query.matches;
    if (upright === (letGo !== null)) return;
    message.hidden = !upright;
    // Filled in only now, so screen readers announce it.
    words.textContent = upright ? 'Please turn your screen sideways to play.' : '';
    // Out of reach also means out of keyboard focus, so remember where it was.
    if (upright) focused = document.activeElement;
    stage.root.inert = upright;
    if (upright) {
      letGo = hold.take();
      options.onChange?.();
    } else {
      letGo?.();
      letGo = null;
      if (focused instanceof HTMLElement && focused.isConnected) focused.focus({ preventScroll: true });
    }
  };
  query.addEventListener('change', update);
  update();
}
