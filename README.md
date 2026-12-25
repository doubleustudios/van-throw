# Van Throw

You are a cheeky monkey in a big cage. Run around, grab silly toys, and throw them at the people outside to make them giggle.

Made from the W Studios game starter with [Phaser 4.3](https://phaser.io), TypeScript and Vite.

## Play it here

Needs Node 22 or newer.

```
npm install
npm run dev
```

## Put it online

Once: open **Settings > Pages** and choose **GitHub Actions** as the source, then open **Actions > Put the game online** and press **Run workflow**. After that it goes online by itself on every merge to `main`.

On an iPad, open the game's address in Safari, tap **Share**, then **Add to Home Screen**. After its first run it works with no network.

## Check it

| Command | What it does |
| --- | --- |
| `npm test` | Checks the rules, the shared parts and the theme |
| `npm run build` | Checks the types and builds the game into `dist` |
| `npm run e2e` | Plays the built game in real browsers. Run `npx playwright install chromium webkit` once first |
| `npm run icons` | Remakes the app icons from `public/icons/icon.svg` |
| `npm run sounds` | Remakes the sound effects from `scripts/make-sounds.mjs` |

While `npm run dev` is running, `/showcase.html` shows every button, panel and icon.

`CLAUDE.md` says where everything belongs.

## Credits

- [Phaser](https://github.com/phaserjs/phaser), MIT licence
- [Fredoka](https://github.com/hafontia/Fredoka-One) typeface, SIL Open Font License 1.1
- Sounds: see `src/assets/sounds/SOURCES.md`
