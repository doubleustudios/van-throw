import type { TextStorage } from './storage.ts';

/** What a game tells the kit about its save. */
export interface SaveDefinition<Data> {
  /** Goes up by one whenever the shape of the data changes. Starts at 1. */
  version: number;
  /** The progress of someone who has never played. */
  defaults: () => Data;
  /** Whether something read from the browser really is this game's data. */
  validate: (data: unknown) => data is Data;
  /** `migrations[1]` turns version 1 data into version 2 data, and so on. */
  migrations: Readonly<Record<number, (data: unknown) => unknown>>;
}

/**
 * new: nothing was saved. loaded: read as it was. upgraded: from an older
 * version. reset: it could not be read, so a copy was kept and the game starts
 * fresh. newer: a later version of the game made it, so it is left alone, and
 * nothing is kept until that version is back.
 */
export type SaveStatus = 'new' | 'loaded' | 'upgraded' | 'reset' | 'newer';

export interface Save<Data> {
  readonly data: Data;
  readonly status: SaveStatus;
  /** False when the browser is not keeping progress. Tell the player. */
  readonly kept: boolean;
  /** Changes the progress and saves it. */
  update(change: (data: Data) => Data): void;
}

/** Opens `<id>.save`. Never throws because of what the browser holds. */
export function openSave<Data>(
  id: string,
  definition: SaveDefinition<Data>,
  storage: TextStorage | null,
): Save<Data> {
  const key = `${id}.save`;
  let kept = storage !== null;
  let status: SaveStatus = 'new';
  let data = definition.defaults();

  const write = () => {
    if (!storage || !kept) return;
    try {
      storage.setItem(key, JSON.stringify({ version: definition.version, data }));
    } catch {
      kept = false;
    }
  };

  const read = (): string | null => {
    try {
      return storage?.getItem(key) ?? null;
    } catch {
      kept = false;
      return null;
    }
  };

  const raw = read();

  if (raw !== null) {
    const result = readSave(raw, definition);
    if (typeof result === 'object') {
      data = result.data;
      status = result.upgraded ? 'upgraded' : 'loaded';
    } else {
      status = result === 'newer' ? 'newer' : 'reset';
      try {
        storage?.setItem(`${key}.backup`, raw);
      } catch {
        // Without a copy, saving now would destroy the only one there is.
        kept = false;
      }
    }
    // An old copy of the game can open once more after a new one has saved, for
    // example with no network. It must not write over that progress.
    if (status === 'newer') kept = false;
    if (status !== 'loaded') write();
  }

  return {
    get data() {
      return data;
    },
    status,
    get kept() {
      return kept;
    },
    update(change) {
      // Another tab may have saved since, so the change goes on top of that.
      const latest = kept ? read() : null;
      const result = latest === null ? null : readSave(latest, definition);
      if (result === 'newer') kept = false;
      else if (result !== null && result !== 'damaged') data = result.data;
      data = change(data);
      write();
    },
  };
}

function readSave<Data>(
  raw: string,
  definition: SaveDefinition<Data>,
): { data: Data; upgraded: boolean } | 'newer' | 'damaged' {
  try {
    const file: unknown = JSON.parse(raw);
    if (typeof file !== 'object' || file === null || !('version' in file) || !('data' in file)) return 'damaged';
    const { version } = file;
    if (typeof version !== 'number' || !Number.isInteger(version)) return 'damaged';
    if (version > definition.version) return 'newer';
    if (version < 1) return 'damaged';
    let data: unknown = file.data;
    for (let from = version; from < definition.version; from += 1) {
      const migrate = definition.migrations[from];
      if (!migrate) return 'damaged';
      data = migrate(data);
    }
    return definition.validate(data) ? { data, upgraded: version < definition.version } : 'damaged';
  } catch {
    return 'damaged';
  }
}
