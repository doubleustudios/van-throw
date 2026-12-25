import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openSave, type SaveDefinition } from './save.ts';
import { openSettings } from './settings.ts';
import { browserStorage, type TextStorage } from './storage.ts';

interface Data {
  level: number;
  coins: number;
}

const definition: SaveDefinition<Data> = {
  version: 3,
  defaults: () => ({ level: 1, coins: 0 }),
  validate: (data): data is Data =>
    typeof data === 'object' &&
    data !== null &&
    typeof (data as Data).level === 'number' &&
    typeof (data as Data).coins === 'number',
  migrations: {
    1: (data) => ({ stage: (data as { stage: number }).stage, gold: 0 }),
    2: (data) => ({ level: (data as { stage: number }).stage, coins: (data as { gold: number }).gold }),
  },
};

const stored = (key = 'my-game.save') => JSON.parse(localStorage.getItem(key)!);
const put = (value: unknown) =>
  localStorage.setItem('my-game.save', typeof value === 'string' ? value : JSON.stringify(value));

beforeEach(() => localStorage.clear());

describe('openSave', () => {
  it('starts fresh, and remembers for the next visit', () => {
    const first = openSave('my-game', definition, localStorage);
    expect(first.status).toBe('new');
    first.update((data) => ({ ...data, coins: 5 }));
    expect(stored()).toEqual({ version: 3, data: { level: 1, coins: 5 } });

    const second = openSave('my-game', definition, localStorage);
    expect(second.status).toBe('loaded');
    expect(second.data).toEqual({ level: 1, coins: 5 });
  });

  it('upgrades step by step from any older version, and saves the result', () => {
    put({ version: 1, data: { stage: 4 } });
    const fromOne = openSave('my-game', definition, localStorage);
    expect(fromOne.status).toBe('upgraded');
    expect(fromOne.data).toEqual({ level: 4, coins: 0 });
    expect(stored()).toEqual({ version: 3, data: { level: 4, coins: 0 } });

    put({ version: 2, data: { stage: 6, gold: 9 } });
    expect(openSave('my-game', definition, localStorage).data).toEqual({ level: 6, coins: 9 });
  });

  it.each([
    ['cut-off text', '{"version":3,"data":{"lev'],
    ['something else entirely', '"hello"'],
    ['null', 'null'],
    ['data of the wrong shape', '{"version":3,"data":{"level":"two"}}'],
    ['a version that never was', '{"version":0,"data":{"level":2,"coins":1}}'],
    ['old data its migration cannot read', '{"version":1,"data":null}'],
    ['nothing at all', ''],
  ])('keeps a copy of %s and starts fresh', (_name, raw) => {
    put(raw);
    const save = openSave('my-game', definition, localStorage);
    expect(save.status).toBe('reset');
    expect(save.data).toEqual({ level: 1, coins: 0 });
    expect(localStorage.getItem('my-game.save.backup')).toBe(raw);
    expect(save.kept).toBe(true);
  });

  it('leaves the save of a newer version of the game alone', () => {
    const newer = '{"version":4,"data":{"level":9,"coins":1}}';
    put(newer);
    const save = openSave('my-game', definition, localStorage);
    expect(save.status).toBe('newer');
    expect(save.data).toEqual({ level: 1, coins: 0 });
    expect(save.kept).toBe(false);
    save.update((data) => ({ ...data, coins: 3 }));
    expect(localStorage.getItem('my-game.save')).toBe(newer);
    expect(localStorage.getItem('my-game.save.backup')).toBe(newer);
  });

  it('does not undo what another tab has saved since', () => {
    const one = openSave('my-game', definition, localStorage);
    const two = openSave('my-game', definition, localStorage);
    two.update((data) => ({ ...data, level: 8 }));
    one.update((data) => ({ ...data, coins: data.coins + 1 }));
    expect(stored().data).toEqual({ level: 8, coins: 1 });

    put({ version: 4, data: { level: 9 } });
    one.update((data) => ({ ...data, coins: 7 }));
    expect(stored()).toEqual({ version: 4, data: { level: 9 } });
    expect(one.kept).toBe(false);
  });

  it('keeps two games apart, even when one name begins with the other', () => {
    openSave('snow', definition, localStorage).update((data) => ({ ...data, coins: 1 }));
    openSave('snow-day', definition, localStorage).update((data) => ({ ...data, coins: 2 }));
    expect(openSave('snow', definition, localStorage).data.coins).toBe(1);
    expect(openSave('snow-day', definition, localStorage).data.coins).toBe(2);
  });

  it('plays on without storage, and says that progress is not kept', () => {
    const save = openSave('my-game', definition, null);
    expect(save.kept).toBe(false);
    save.update((data) => ({ ...data, coins: 3 }));
    expect(save.data.coins).toBe(3);
  });

  it('notices when storage stops working part of the way through', () => {
    const full: TextStorage = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    const save = openSave('my-game', definition, full);
    save.update((data) => ({ ...data, coins: 3 }));
    expect(save.data.coins).toBe(3);
    expect(save.kept).toBe(false);
  });

  it('never writes over a damaged save it could not copy', () => {
    const setItem = vi.fn((key: string) => {
      if (key.endsWith('.backup')) throw new Error('full');
    });
    const save = openSave('my-game', definition, { getItem: () => 'damaged', setItem, removeItem: () => undefined });
    save.update((data) => ({ ...data, coins: 3 }));
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(save.kept).toBe(false);
  });
});

describe('browserStorage', () => {
  it('leaves nothing behind', () => {
    expect(browserStorage('my-game')).not.toBeNull();
    expect(localStorage.length).toBe(0);
  });

  it('is null when the browser refuses', () => {
    const refuse = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(browserStorage('my-game')).toBeNull();
    refuse.mockRestore();
  });
});

describe('openSettings', () => {
  it('remembers the mute button, and shrugs off damage', () => {
    openSettings('my-game', localStorage).setMuted(true);
    expect(stored('my-game.settings')).toEqual({ muted: true });
    expect(openSettings('my-game', localStorage).muted).toBe(true);
    localStorage.setItem('my-game.settings', '{{{');
    expect(openSettings('my-game', localStorage).muted).toBe(false);
    expect(openSettings('my-game', null).muted).toBe(false);
  });
});
