import { execFileSync } from 'node:child_process';
import { cpSync, globSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { badName, leftovers, repositoryName, SAMPLE_CHOICES, SAMPLE_PHRASES, whyNot } from './new-game.mjs';

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'new-game-'));
  cpSync('.', folder, {
    recursive: true,
    filter: (path) => !/(^|\/)(node_modules|\.git|dist|dist-e2e|test-results)(\/|$)/.test(path),
  });
  execFileSync('git', ['init', '-q'], { cwd: folder });
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

const connect = (address: string) => execFileSync('git', ['remote', 'add', 'origin', address], { cwd: folder });
const run = (...args: string[]) => {
  try {
    const out = execFileSync('node', ['scripts/new-game.mjs', ...args], { cwd: folder, encoding: 'utf8', stdio: 'pipe' });
    return { ok: true, out };
  } catch (error) {
    return { ok: false, out: (error as { stderr: string }).stderr };
  }
};
const read = (file: string) => readFileSync(join(folder, file), 'utf8');

describe('new-game', () => {
  it.each([
    'https://github.com/doubleustudios/game-starter',
    'https://github.com/doubleustudios/game-starter.git',
    'git@github.com:doubleustudios/game-starter.git',
    'http://local_proxy@127.0.0.1:4000/git/someone/Game-Starter',
  ])('stops in the starter itself: %s', (address) => {
    connect(address);
    const before = read('src/game.config.ts');
    for (const command of [['where'], ['start', '--id', 'penguin-slide', '--title', 'Penguin Slide']]) {
      const { ok, out } = run(...command);
      expect(ok).toBe(false);
      expect(out).toContain('This is the game starter itself');
    }
    expect(read('src/game.config.ts')).toBe(before);
  });

  it('stops when it cannot tell where it is', () => {
    expect(run('where').ok).toBe(false);
    expect(whyNot('')).toContain('no GitHub repository');
  });

  it('changes the id, title and README everywhere they are written', () => {
    connect('https://github.com/doubleustudios/penguin-slide.git');
    expect(run('where').ok).toBe(true);
    const title = "Penguin's $& Slide";
    expect(run('start', '--id', 'penguin-slide', '--title', title, '--about', 'Slide and catch fish.').ok).toBe(true);
    expect(read('src/game.config.ts')).toContain("id: 'penguin-slide'");
    expect(read('src/game.config.ts')).toContain("title: 'Penguin\\'s $& Slide'");
    expect(read('README.md')).toMatch(/^# Penguin's \$& Slide\n\nSlide and catch fish\./);
    expect(JSON.parse(read('package.json')).name).toBe('penguin-slide');
    expect(JSON.parse(read('package-lock.json')).packages[''].name).toBe('penguin-slide');
    for (const file of ['src/game.config.ts', 'README.md', 'package.json']) {
      expect(read(file)).not.toMatch(/star.catcher/i);
    }
  });

  it('points at everything of the sample game that is left', () => {
    const { left, maybe } = leftovers(folder) as Record<'left' | 'maybe', string[]>;
    const files = left.map((line) => line.split(/[: ]/)[0]);
    for (const file of [
      'src/game.config.ts',
      'src/main.ts',
      'src/logic/catch.ts',
      'src/logic/progress.ts',
      'src/scenes/play-scene.ts',
      'src/ui/words.ts',
      'e2e/game.ts',
      'README.md',
      'package-lock.json',
      'public/icons/icon.svg',
      'public/icons/icon-512.png',
    ]) {
      expect(files).toContain(file);
    }
    expect(maybe.some((line) => line.startsWith('src/ui/title-screen.ts'))).toBe(true);
    expect(run('check').ok).toBe(false);
  });

  it('knows phrases the sample game really uses', () => {
    const text = globSync('src/{*.ts,logic/*.ts,scenes/*.ts,ui/*.{ts,css}}')
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n')
      .toLowerCase();
    for (const phrase of [...SAMPLE_PHRASES, ...SAMPLE_CHOICES]) expect(text).toContain(phrase.toLowerCase());
  });
});

describe('names', () => {
  it('reads the repository from any address', () => {
    expect(repositoryName('git@github.com:a/my-game.git\n')).toBe('my-game');
    expect(repositoryName('https://github.com/a/my-game/')).toBe('my-game');
  });

  it('refuses ids that would break or mix up saves', () => {
    for (const id of ['', 'Star', 'a b', 'a--b', '-a', 'a_b', 'star-catcher']) {
      expect(badName({ id, title: 'Fine' })).not.toBeNull();
    }
    expect(badName({ id: 'penguin-slide-2', title: 'Penguin Slide' })).toBeNull();
    expect(badName({ id: 'penguin-slide', title: ' ' })).not.toBeNull();
  });
});
