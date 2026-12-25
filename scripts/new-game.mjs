// The parts of making a new game that are the same every time. The new-game
// skill in .claude/skills/new-game says when to run each one.
//
//   npm run new-game -- where
//   npm run new-game -- start --id penguin-slide --title "Penguin Slide" --about "One sentence."
//   npm run new-game -- check
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const STARTER = 'game-starter';
export const SAMPLE = { id: 'star-catcher', title: 'Star Catcher' };

/** The repository's name, from the address git pushes to. */
export function repositoryName(address) {
  return /[/:]([^/:]+?)(?:\.git)?\/?$/.exec(address.trim())?.[1] ?? null;
}

/** Why a new game cannot be made here, or null when it can. */
export function whyNot(address) {
  if (!address) {
    return 'This folder has no GitHub repository, so there is no telling whether it is the starter itself.\nCreate a repository from the game-starter template, open that one, and try again.';
  }
  if (repositoryName(address)?.toLowerCase() === STARTER) {
    return 'This is the game starter itself, and changing it would change what every future game begins with.\nOn GitHub, choose "Use this template" to create a new repository, open that one, and try again.';
  }
  return null;
}

/** What is wrong with a new game's id or title, or null when they are fine. */
export function badName({ id, title }) {
  if (!id || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id)) {
    return 'The id must be lowercase words joined by hyphens, such as penguin-slide.';
  }
  if (id === SAMPLE.id) return 'That is the sample game’s id. Saves would be mixed up; choose another.';
  if (!title?.trim()) return 'The game needs a title.';
  if (title.trim().toLowerCase() === SAMPLE.title.toLowerCase()) return 'That is the sample game’s title.';
  return null;
}

const quoted = (value) => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

export function renameConfig(source, { id, title }) {
  return source.replace(/^(\s*id: ).*,$/m, (_, start) => `${start}${quoted(id)},`).replace(
    /^(\s*title: ).*,$/m,
    (_, start) => `${start}${quoted(title.trim())},`,
  );
}

export function newReadme({ title, about }) {
  return `# ${title.trim()}

${about?.trim() || 'A game for children.'}

Made from the W Studios game starter with [Phaser 4.3](https://phaser.io), TypeScript and Vite.

## Play it here

Needs Node 22 or newer.

\`\`\`
npm install
npm run dev
\`\`\`

## Put it online

Once: open **Settings > Pages** and choose **GitHub Actions** as the source, then open **Actions > Put the game online** and press **Run workflow**. After that it goes online by itself on every merge to \`main\`.

On an iPad, open the game's address in Safari, tap **Share**, then **Add to Home Screen**. After its first run it works with no network.

## Check it

| Command | What it does |
| --- | --- |
| \`npm test\` | Checks the rules, the shared parts and the theme |
| \`npm run build\` | Checks the types and builds the game into \`dist\` |
| \`npm run e2e\` | Plays the built game in real browsers. Run \`npx playwright install chromium webkit\` once first |
| \`npm run icons\` | Remakes the app icons from \`public/icons/icon.svg\` |
| \`npm run sounds\` | Remakes the sound effects from \`scripts/make-sounds.mjs\` |

While \`npm run dev\` is running, \`/showcase.html\` shows every button, panel and icon.

\`CLAUDE.md\` says where everything belongs.

## Credits

- [Phaser](https://github.com/phaserjs/phaser), MIT licence
- [Fredoka](https://github.com/hafontia/Fredoka-One) typeface, SIL Open Font License 1.1
- Sounds: see \`src/assets/sounds/SOURCES.md\`
`;
}

/** What only the sample game says or does. None may be left in a new game. */
export const SAMPLE_PHRASES = [
  'Star Catcher',
  'star-catcher',
  'basket',
  'falling stars',
  'stars to win',
  'Stars caught',
  'Your stars are waiting',
  'caught 1 star',
  'more stars',
  '1 more star',
  'logic/catch.ts',
  'onCatch',
  'best: number',
];

/** Fine in some new games. Shown as a question, and never an error. */
export const SAMPLE_CHOICES = [
  'Use the mouse, the arrow keys, or your finger',
  'You caught',
  "icon('star')",
  "'star')",
  "icon: 'star'",
];

const SAMPLE_ICONS = {
  'public/icons/icon.svg': '49faff739d5cf98a',
  'public/icons/icon-512.png': 'f509a5649d8a329e',
};

/** Everything of the sample game still in `folder`, as readable lines. */
export function leftovers(folder) {
  const left = [];
  const maybe = [];
  const places = [
    'index.html',
    'README.md',
    'package.json',
    'package-lock.json',
    'src/*.ts',
    'src/{logic,scenes,ui}/**/*.{ts,css}',
    'e2e/**/*.ts',
    'public/**/*.{svg,json}',
  ];
  const isIn = (line) => (phrase) => {
    const place = line.toLowerCase().indexOf(phrase.toLowerCase());
    // 'caught 1 star' is not in 'caught 1 starfish'.
    return place >= 0 && !(/\w$/.test(phrase) && /^\w/.test(line.slice(place + phrase.length)));
  };
  for (const file of places.flatMap((place) => globSync(place, { cwd: folder })).sort()) {
    readFileSync(join(folder, file), 'utf8')
      .split('\n')
      .forEach((line, index) => {
        const phrase = SAMPLE_PHRASES.find(isIn(line));
        const choice = SAMPLE_CHOICES.find(isIn(line));
        if (phrase) left.push(`${file}:${index + 1} still says "${phrase}"`);
        else if (choice) maybe.push(`${file}:${index + 1} ${line.trim()}`);
      });
  }
  if (existsSync(join(folder, 'src/logic/catch.ts'))) left.push('src/logic/catch.ts is the sample game’s rules');
  for (const [file, sample] of Object.entries(SAMPLE_ICONS)) {
    const path = join(folder, file);
    if (!existsSync(path)) left.push(`${file} is missing`);
    else if (fingerprint(path) === sample) {
      left.push(`${file} is still the sample star; change icon.svg and run npm run icons`);
    }
  }
  return { left, maybe };
}

export const fingerprint = (path) => createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 16);

function start(folder, names) {
  const change = (file, edit) => {
    const path = join(folder, file);
    writeFileSync(path, edit(readFileSync(path, 'utf8')));
  };
  change('src/game.config.ts', (source) => renameConfig(source, names));
  for (const file of ['package.json', 'package-lock.json']) {
    change(file, (source) => {
      const json = JSON.parse(source);
      json.name = names.id;
      if (json.packages?.['']) json.packages[''].name = names.id;
      return `${JSON.stringify(json, null, 2)}\n`;
    });
  }
  writeFileSync(join(folder, 'README.md'), newReadme(names));
  // These guard the starter, and mean nothing in a game made from it.
  for (const file of ['scripts/new-game.test.ts', 'e2e/new-game.spec.ts']) rmSync(join(folder, file), { force: true });
}

function main() {
  const folder = fileURLToPath(new URL('..', import.meta.url));
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { id: { type: 'string' }, title: { type: 'string' }, about: { type: 'string' } },
  });
  const stop = (message) => {
    console.error(message);
    process.exit(1);
  };
  const [command] = positionals;

  if (command === 'check') {
    const { left, maybe } = leftovers(folder);
    const list = (lines) => lines.map((line) => `  ${line}`).join('\n');
    if (maybe.length > 0) console.log(`The sample game has these too. Keep them only if they suit this game:\n${list(maybe)}`);
    if (left.length > 0) stop(`Parts of the sample game are left:\n${list(left)}`);
    console.log('Nothing that belongs only to the sample game is left.');
    return;
  }

  if (command !== 'where' && command !== 'start') stop('Use one of: where, start, check.');
  let address = '';
  try {
    address = execFileSync('git', ['remote', 'get-url', 'origin'], {
      cwd: folder,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    // No git, or no remote. whyNot explains.
  }
  const reason = whyNot(address);
  if (reason) stop(reason);
  if (command === 'where') {
    console.log(`Ready: a new game can be made in ${repositoryName(address)}.`);
    return;
  }
  const names = { id: values.id, title: values.title, about: values.about };
  const wrong = badName(names);
  if (wrong) stop(wrong);
  start(folder, names);
  console.log(`This is now ${names.title} (${names.id}). Next, replace the sample game's rules, scene and words.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
