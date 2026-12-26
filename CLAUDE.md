# Working on this game

A kids' game built with Phaser 4.3, TypeScript (strict) and Vite. It is for children under 10, on a computer first and an iPad second. If the repository is called `game-starter`, it is the template every new game copies: keep it general, and make new games in their own repository with the `new-game` skill.

## Where things belong

| Folder | Holds | Rules |
| --- | --- | --- |
| `src/game.config.ts` | The game's id, title and size | Everything that needs the name or save key reads it from here |
| `src/theme.ts` | Every colour, type size, corner and motion time | Nothing in `src/ui`, `src/scenes` or `src/kit` writes its own. Add a scene's colours, such as snow, to `colors`. A test checks |
| `src/logic` | The rules of the game | Pure functions with unit tests. No Phaser, no page, no clock, no `Math.random` (use a seed and `nextRandom`) |
| `src/scenes` | Phaser scenes | Thin: read input, call the rules, draw the result, report events. No words, no buttons |
| `src/ui` | This game's screens | HTML made from kit parts. Every word on screen is in `src/ui/words.ts` |
| `src/kit` | What every game shares | Knows nothing about this game. Never imports from `logic`, `scenes` or `ui` |
| `src/main.ts` | Joins it all together | Which screen follows which |
| `tools` | Build-time: page title, iPad install, offline play | Rarely needs a change |

## The kit

`createKit` in `src/kit/kit.ts` returns everything below. `src/main.ts` shows each one in use.

- **Parts** (`parts.ts`): `button`, `iconButton`, `panel`, `row`, `text`, `progressBar`, `scoreCounter`. See them all at `/showcase.html` while `npm run dev` runs. Always use these for anything pressed; they act on release, work with mouse, touch and keyboard, and are big enough for small fingers.
- **Joystick** (`joystick.ts`): a stick for a thumb or the mouse, which tells the game how far it is pushed. The keyboard must do the same job another way.
- **Screens** (`screens.show(() => screen)`): fades between screens and ignores a second tap.
- **Dialogs** (`dialogs.open({ title, content })`): pauses the game, holds keyboard focus, gives both back.
- **Icons** (`icons.ts`): add one there if none fits. A game whose points are not gold sets `--score-icon` in `src/ui/game.css`.
- **Hold** (`hold.take()`): pauses the game until the function it returns is called.
- **Sound** (`sound.play('collect')`). To add one: put a recipe in `scripts/make-sounds.mjs` and run `npm run sounds`, or add a file of your own to `src/assets/sounds`; import it in `src/sounds.ts` and add its name to the type there, as in `Record<KitSound | 'bump', string>`; and give it a line in `src/assets/sounds/SOURCES.md` with its source and licence. A test checks that last one.
- **Read aloud** (`readAloud(() => words)`): a button for any screen or dialog. Every one that has words gets one.
- **Save** (`save.data`, `save.update(...)`): its shape is in `src/logic/progress.ts`.
- **Quiz** (`quiz({ operation, largest, questions, onFinish })`): opens over the game at any time.

## Rules that are easy to break

- **Positions are 1280x720 game units**, whatever the screen. A scene calls `useGameUnits(this)` first in `create()`. Read the pointer through the camera, as `play-scene.ts` does, never `pointer.x`. Do not use `this.scale.width`: it is the screen's pixels.
- **HTML lengths are game units too.** `100px` in `src/ui` CSS is 100 of the 1280 across.
- **Never capture Space or Enter in Phaser.** Buttons need them. Pass `false` to `addKeys`, and do not use `createCursorKeys`.
- **Changing what is saved** means raising `version` and adding a migration from the old version. Children lose their progress otherwise. Never change a released game's `id`.
- **Fill a scene with `this.cameras.main.setBackgroundColor(...)`**, not a rectangle the size of the screen. A big shape is drawn again for every pixel of every frame.
- **Reduced motion:** wrap anything that moves for decoration in `prefersReducedMotion()`.
- **One Phaser game for the life of the page.** Start and stop scenes; never make a second `Phaser.Game`.
- Addresses are relative (`base: './'`), because every game lives in its own folder on GitHub Pages. Import assets; do not write `/assets/...`.

## Phaser 4

This is Phaser 4, and much of what is written about Phaser online is for version 3. Phaser ships its own guides for AI tools: read the matching `node_modules/phaser/skills/<topic>/SKILL.md` before using a part of Phaser for the first time. Start with `phaser4-core`, and see `v3-to-v4-migration` when something from version 3 does not work. The version is pinned; do not raise it as part of other work.

This game's park is a `World3D`, Phaser's own 3D (read its `world3d` guide). `src/scenes/workshop.ts` makes the parts that models are built from, `park.ts` holds the world, its light and its camera, and `person.ts`, `toys.ts` and `monkey.ts` are the models. The rules know nothing of 3D: the camera matches the sums in `src/logic/view.ts`, so a tap lands on what it touches. `park.ts` draws a simpler picture on a device that cannot keep up.

Where Phaser's guides and this file differ, follow this file. Two places where they do:

- The guides place things with `this.scale.width`. Here, use 1280x720, or the size in the game's own rules.
- The guides pass plain `{ x, y }` points to `fillPoints` and `strokePoints`. TypeScript wants `new Phaser.Math.Vector2(x, y)`.

## Before calling something done

```
npm run typecheck && npm test && npm run build
```

`npm run e2e` plays the built game in real browsers, and takes pictures of every screen. Run it on your own computer before a pull request: GitHub only checks the types, unit tests and build by itself, because its machines have no graphics chip and are slow at 3D. Someone can still start it there with the Run workflow button on Checks, under Actions. What those tests know about this game is in `e2e/game.ts`, and how it is played is in `e2e/play.spec.ts` and `e2e/ipad.spec.ts`; change them when the rules or controls change. The others check the shared parts and rarely change.

## Words for children

Short sentences and plain words. Kind when something goes wrong: "So close!", never "You lose". Everything a child needs to know can be read aloud.
