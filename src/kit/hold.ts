/**
 * Pauses the game while anything is holding it, such as an open dialog or an
 * iPad held upright, and carries on only when nothing is.
 */
export interface Hold {
  readonly held: boolean;
  /** Returns the function that lets go again. Calling that twice is safe. */
  take(): () => void;
}

export function createHold(onPause: () => void, onResume: () => void): Hold {
  let count = 0;
  return {
    get held() {
      return count > 0;
    },
    take() {
      count += 1;
      if (count === 1) onPause();
      let mine = true;
      return () => {
        if (!mine) return;
        mine = false;
        count -= 1;
        if (count === 0) onResume();
      };
    },
  };
}
