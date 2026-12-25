import { prefersReducedMotion, wait } from './motion.ts';

export interface Screen {
  /** Shown over the game. Leave it out for a screen that is all Phaser. */
  element: HTMLElement;
  /** Gets keyboard focus when the screen appears. */
  focus?: HTMLElement;
  /** Runs once the screen can be seen in full. */
  onShown?: () => void;
  /** Runs when the player leaves the screen. */
  onLeave?: () => void;
}

export interface Screens {
  readonly changing: boolean;
  /**
   * Fades to another screen. While one change is under way every other is
   * ignored, so a double tap cannot start two. Returns whether it started.
   */
  show(make: () => Screen): boolean;
}

export function createScreens(options: {
  parent: HTMLElement;
  /** Covers the canvas and the HTML while one screen is swapped for another. */
  curtain: HTMLElement;
  /** From start to finish, in milliseconds. */
  fadeMs: number;
  /** Called on every change. The kit stops speech here. */
  onChange?: () => void;
}): Screens {
  const { parent, curtain, fadeMs } = options;
  let current: Screen | null = null;
  let changing = false;

  const swap = (make: () => Screen) => {
    current?.onLeave?.();
    current?.element.remove();
    options.onChange?.();
    current = make();
    parent.append(current.element);
    current.focus?.focus({ preventScroll: true });
  };

  const change = async (make: () => Screen) => {
    // The very first screen simply appears.
    const fade = current !== null && !prefersReducedMotion();
    try {
      if (fade) {
        curtain.classList.add('is-moving', 'is-closed');
        await wait(fadeMs / 2);
      }
      swap(make);
      if (fade) {
        curtain.classList.remove('is-closed');
        await wait(fadeMs / 2);
      }
    } finally {
      curtain.classList.remove('is-moving', 'is-closed');
      changing = false;
    }
    current?.onShown?.();
  };

  return {
    get changing() {
      return changing;
    },
    show(make) {
      if (changing) return false;
      changing = true;
      void change(make);
      return true;
    },
  };
}
