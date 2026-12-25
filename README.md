# Game Starter

The starting point for every new W Studios game. It is a small, finished game (Star Catcher) built from parts that every game needs, so a new idea begins with big clear buttons, sound, read-aloud, saved progress and a maths quiz already working.

Built with [Phaser 4.3](https://phaser.io), TypeScript and Vite. Phaser draws the gameplay. Menus, scores, dialogs and the quiz are HTML and CSS on top, so words stay sharp and the mouse, keyboard and touch all work.

## Make a new game

1. On GitHub, choose **Use this template** and create a new repository.
2. Open the new repository in Claude Code and say what the game is, for example: `/new-game A penguin slides down a hill and collects fish`.
3. To put it online, open **Settings > Pages** and choose **GitHub Actions** as the source. Then open **Actions > Put the game online** and press **Run workflow**. After that it goes online by itself on every merge to `main`.

The starter itself is not a game to change into one. The new-game skill stops if it is run here.

## Work on it

Needs Node 22 or newer.

```
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Opens the game while you work. `/showcase.html` on the same address shows every interface part in every state |
| `npm test` | Checks the rules, the shared parts and the theme |
| `npm run build` | Checks the types and builds the game into `dist` |
| `npm run e2e` | Plays the built game in Chromium, and in WebKit with an iPad's screen. Run `npx playwright install chromium webkit` once first |
| `npm run icons` | Remakes the app icons from `public/icons/icon.svg` |
| `npm run sounds` | Remakes the four sound effects from `scripts/make-sounds.mjs` |

Every pull request runs all the checks, and keeps pictures of every screen under **browser-results**.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/game.config.ts` | The game's id and title |
| `src/theme.ts` | Every colour, type size, corner and motion time |
| `src/logic` | The rules, as plain functions with tests |
| `src/scenes` | The Phaser scene that draws the rules |
| `src/ui` | This game's screens and words |
| `src/kit` | What every game shares |
| `tools` | What the build adds for iPad install and offline play |

`CLAUDE.md` explains the rules for each folder.

## Install on an iPad

Open the game's address in Safari, tap **Share**, then **Add to Home Screen**. It opens full screen in landscape, and after its first run it works with no network. A new version arrives the next time it is opened with a network, and saved progress stays.

## Credits

- [Phaser](https://github.com/phaserjs/phaser), MIT licence
- [Fredoka](https://github.com/hafontia/Fredoka-One) typeface, SIL Open Font License 1.1
- Sounds: see `src/assets/sounds/SOURCES.md`
