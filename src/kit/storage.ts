/** The part of localStorage the kit uses. */
export interface TextStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * The browser's storage, or null when it is blocked. Just reading
 * `window.localStorage` throws in some browsers, so ask for it here.
 */
export function browserStorage(id: string): TextStorage | null {
  try {
    const storage = window.localStorage;
    const key = `${id}.check`;
    storage.setItem(key, '1');
    storage.removeItem(key);
    return storage;
  } catch {
    return null;
  }
}
