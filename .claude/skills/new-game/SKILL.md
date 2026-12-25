---
name: new-game
description: Turns a game idea into a new game in a repository created from the game starter. Sets the game's name, replaces the sample game's rules, scene, words and icon, and keeps the shared kit. Use when asked to make, start or build a new game here, or when this repository still holds the sample game Star Catcher.
---

# Make a new game

The idea: $ARGUMENTS

Read `CLAUDE.md` first. It says where everything belongs.

## 1. Check where you are

```
npm install
npm run new-game -- where
```

If it says this is the starter itself, or that it cannot tell, **stop**. Tell the person what it said and change nothing. Do not work around it.

If `src/game.config.ts` no longer says `star-catcher`, a game has already been made here. Say so, and ask before replacing it.

## 2. Settle the idea

If there is no idea yet, ask for one. Otherwise do not hold things up with questions: choose sensible answers, and say what you chose at the end. Settle:

- **Title** and **id** (the title in lowercase, joined by hyphens). The id names the save, so it must differ from the studio's other games.
- **The one thing the player does**, with the mouse, with the arrow keys and with a finger. Each must be enough alone.
- **How a round ends**, how it is won, and what the score counts. A round of 30 to 60 seconds suits children under 10.
- **What is remembered** between visits.
- **Whether the maths quiz fits**, and when it opens. It may be left out.

Make the smallest version that is fun. More can come later.

## 3. Set the name

Work on a new branch.

```
npm run new-game -- start --id penguin-slide --title "Penguin Slide" --about "One sentence about the game."
```

This changes the id, title, README and package name. Commit it.

## 4. Replace the sample game

Work in this order, and delete what you replace instead of leaving it unused. Types and the build stay broken until step 8, because the browser tests use the rules too; `npm test` works in between.

1. **Rules:** replace `src/logic/catch.ts` and `catch.test.ts` with this game's rules, as pure functions, named after the game. Test how it is scored, won, lost and ended, and that a sensible player can win.
2. **Progress:** in `src/logic/progress.ts`, start again at `version: 1` with `migrations: {}`. The sample's version 2 only shows how a migration is written. Change its test to match, and delete the one about upgrading.
3. **Theme:** change the colours in `src/theme.ts` to suit the game. `background` is for the menus and must stay dark, because light words sit on it. Add the scene's own colours, such as snow or grass, to `colors` and fill the scene with them. A test checks that words stay readable.
4. **Scene:** rewrite `src/scenes/play-scene.ts`. Keep `useGameUnits`, the `letGo` handling of keys, and events that report to `main.ts`. Draw with shapes unless there is art. Read the Phaser guides for the parts you use.
5. **Screens and words:** rewrite `src/ui/words.ts` completely, then change the screens to fit. Rename words that no longer mean anything (`caught`, `goal`). Look at the picture on the title screen, the score's icon and the end screen, which are all a star; choose from `src/kit/icons.ts`, or add one there. Set `--score-icon` in `src/ui/game.css` if the score's icon is not gold.
6. **Joining up:** change `src/main.ts`, and add sounds if the four are not enough. `CLAUDE.md` says how.
7. **Icon:** draw a new `public/icons/icon.svg`, 512 by 512 with the picture inside the middle 400, then run `npm run icons`.
8. **Browser tests:** change `e2e/game.ts`, which holds everything the tests know about the game: how to earn a point, how to finish a round, and a spot on the player drawn in the primary colour. Then change `play.spec.ts` and `ipad.spec.ts` where this game is controlled differently. If a word or screen the other tests press is gone, such as the maths bonus, take out the checks about it. Keep the rest.

Leave `src/kit` and `tools` alone, apart from adding icons. If the game needs something the kit gets wrong, fix it there and mention it, so the starter can have the fix too.

## 5. Check it

```
npm run new-game -- check
npm run typecheck && npm test && npm run build
```

`check` fails on anything only the sample game has, and lists what might or might not suit the new one. It only knows the sample's own words, so also read all of `src/ui/words.ts` yourself.

Commit. Then play it, if you have a browser: with only the mouse, only the keyboard, and only touch. Offer to open a pull request, which plays it in real browsers and keeps pictures of every screen under **browser-results**.

## 6. Hand it over

Say what the game is, what you chose, and what you could not check. If the game is not online yet, give the steps from the README's "Put it online".
