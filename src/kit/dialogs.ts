import type { Hold } from './hold.ts';
import { panel, text } from './parts.ts';

export interface DialogOptions {
  title: string;
  /** Everything under the title. */
  content: (Node | null)[];
  /** Runs once, however the dialog closes. */
  onClose?: () => void;
  /** Whether the Escape key closes it. Yes unless this is false. */
  escapeCloses?: boolean;
}

export interface Dialog {
  readonly element: HTMLElement;
  readonly isOpen: boolean;
  /** Changes what the dialog holds and moves keyboard focus to `focus`. */
  update(title: string, content: (Node | null)[], focus?: HTMLElement): void;
  close(): void;
}

export interface Dialogs {
  readonly isOpen: boolean;
  open(options: DialogOptions): Dialog;
  closeAll(): void;
}

let nextId = 1;

/**
 * Dialogs over the game. While one is open the game is paused, everything
 * behind it is out of reach of the mouse, touch and keyboard, and closing it
 * gives keyboard focus back to where it was.
 */
export function createDialogs(options: {
  parent: HTMLElement;
  /** Parts of the page to put out of reach while a dialog is open. */
  behind: HTMLElement[];
  hold: Hold;
  /** Called when a dialog opens, changes or closes. The kit stops speech here. */
  onChange?: () => void;
}): Dialogs {
  const { parent, behind, hold } = options;
  const stack: { close(): void; backdrop: HTMLElement }[] = [];

  const updateReach = () => {
    for (const element of behind) element.inert = stack.length > 0;
    stack.forEach((entry, index) => {
      entry.backdrop.inert = index < stack.length - 1;
    });
  };

  return {
    get isOpen() {
      return stack.length > 0;
    },
    open({ title, content, onClose, escapeCloses = true }) {
      const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const letGo = hold.take();
      const backdrop = document.createElement('div');
      backdrop.className = 'dialog-backdrop';
      const element = panel();
      element.classList.add('dialog');
      element.setAttribute('role', 'dialog');
      element.setAttribute('aria-modal', 'true');
      element.tabIndex = -1;
      const titleId = `dialog-title-${nextId++}`;
      element.setAttribute('aria-labelledby', titleId);
      backdrop.append(element);
      parent.append(backdrop);

      const fill = (newTitle: string, newContent: (Node | null)[], focus?: HTMLElement) => {
        const heading = text('h2', newTitle);
        heading.id = titleId;
        element.replaceChildren(heading, ...newContent.filter((child) => child !== null));
        const target =
          focus ??
          element.querySelector<HTMLElement>('[data-autofocus]') ??
          element.querySelector<HTMLElement>('button:not([disabled]):not([hidden])') ??
          element;
        target.focus({ preventScroll: true });
      };

      let open = true;
      const close = () => {
        if (!open) return;
        open = false;
        stack.splice(stack.indexOf(entry), 1);
        backdrop.remove();
        updateReach();
        options.onChange?.();
        if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
        letGo();
        onClose?.();
      };
      const entry = { close, backdrop };
      stack.push(entry);
      updateReach();
      fill(title, content);
      // Last, so the dialog's own read-aloud button hears that speech stopped.
      options.onChange?.();

      // Clicking beside the dialog must not take keyboard focus out of it.
      backdrop.addEventListener('mousedown', (event) => {
        if (event.target === backdrop) event.preventDefault();
      });
      backdrop.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        if (escapeCloses && !event.repeat) close();
      });

      return {
        element,
        get isOpen() {
          return open;
        },
        update(newTitle, newContent, focus) {
          if (!open) return;
          options.onChange?.();
          fill(newTitle, newContent, focus);
        },
        close,
      };
    },
    closeAll() {
      for (const entry of [...stack].reverse()) entry.close();
    },
  };
}
