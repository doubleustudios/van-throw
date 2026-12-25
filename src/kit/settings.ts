import type { TextStorage } from './storage.ts';

export interface Settings {
  readonly muted: boolean;
  setMuted(muted: boolean): void;
}

/** Choices that belong to the device and not to the player's progress. */
export function openSettings(id: string, storage: TextStorage | null): Settings {
  const key = `${id}.settings`;
  let muted = false;
  try {
    const saved: unknown = JSON.parse(storage?.getItem(key) ?? 'null');
    if (typeof saved === 'object' && saved !== null && 'muted' in saved) muted = saved.muted === true;
  } catch {
    // Damaged or blocked settings are not worth stopping for.
  }
  return {
    get muted() {
      return muted;
    },
    setMuted(next) {
      muted = next;
      try {
        storage?.setItem(key, JSON.stringify({ muted }));
      } catch {
        // The choice still holds until the page is closed.
      }
    },
  };
}
