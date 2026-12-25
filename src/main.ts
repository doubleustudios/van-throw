import { gameConfig } from './game.config.ts';
import { createKit } from './kit/kit.ts';
import { keepOffline } from './kit/offline.ts';
import { createPhaserGame } from './kit/phaser-game.ts';
import { hasWon, RULES } from './logic/throw.ts';
import { readStick } from './logic/stick.ts';
import { addRound, progressSave, raiseBest } from './logic/progress.ts';
import { Park } from './scenes/park.ts';
import { PARK, PlayScene, type PlayEvents } from './scenes/play-scene.ts';
import { sounds } from './sounds.ts';
import { theme } from './theme.ts';
import { endScreen, type Ending } from './ui/end-screen.ts';
import './ui/game.css';
import { hud } from './ui/hud.ts';
import { openPauseDialog } from './ui/pause-dialog.ts';
import { titleScreen } from './ui/title-screen.ts';

const PLAY = 'play';
const { goal } = RULES;

/** Whether a round is under way. A paused round still is. */
let playing = false;
let game: Awaited<ReturnType<typeof createPhaserGame>> | null = null;

const kit = createKit({
  config: gameConfig,
  theme,
  sounds,
  save: progressSave,
  onPause: () => {
    if (game?.scene.isActive(PLAY)) game.scene.pause(PLAY);
  },
  // The round itself pauses the scene when it is over; leave it that way.
  onResume: () => {
    if (playing) game?.scene.resume(PLAY);
  },
});
const { screens, dialogs, readAloud, save, sound } = kit;

game = await createPhaserGame({
  stage: kit.stage,
  width: gameConfig.width,
  height: gameConfig.height,
  backgroundColor: theme.colors.background,
  // The park is behind the round.
  scenes: { [PARK]: Park, [PLAY]: PlayScene },
});

function showTitle(): void {
  screens.show(() => {
    playing = false;
    game!.scene.stop(PLAY);
    return titleScreen({
      title: gameConfig.title,
      goal,
      bestScore: save.data.bestScore,
      kept: save.kept,
      readAloud,
      onPlay: showPlay,
    });
  });
}

function showPlay(): void {
  screens.show(() => {
    const round = game!.scene.getScene<PlayScene>(PLAY);
    const screen = hud({
      onPause: () => {
        if (!playing || dialogs.isOpen || screens.changing) return;
        openPauseDialog({
          dialogs,
          readAloud,
          onLeave: () => {
            playing = false;
            dialogs.closeAll();
            showTitle();
          },
        });
      },
      onStick: (x, y) => round.steer(readStick(x, y)),
      onThrow: () => round.throwAhead(),
    });
    const events: PlayEvents = {
      onPickUp: () => {
        sound.play('pickUp');
        screen.setHolding(true);
      },
      onThrow: () => {
        sound.play('throw');
        screen.setHolding(false);
      },
      onGiggle: (score) => {
        screen.setScore(score);
        sound.play('giggle');
      },
      onTime: screen.setTime,
      onOver: showEnd,
    };
    playing = true;
    game!.scene.start(PLAY, events);
    // Nobody walks until the screen can be seen, and for as long as
    // anything else, such as an iPad held upright, is holding the game.
    game!.scene.pause(PLAY);
    const letGo = kit.hold.take();
    return { ...screen, onShown: letGo };
  });
}

function showEnd(score: number): void {
  playing = false;
  let ending: Ending = {
    won: hasWon(score),
    score,
    goal,
    newBest: score > save.data.bestScore,
    bonus: null,
  };
  save.update((progress) => addRound(progress, score));
  sound.play(ending.won ? 'win' : 'tryAgain');

  screens.show(() => {
    const screen = endScreen(ending, {
      readAloud,
      onPlayAgain: showPlay,
      onHome: showTitle,
      onBonus: () =>
        kit.quiz({
          operation: 'add',
          largest: 10,
          questions: 3,
          onFinish: ({ right }) => {
            if (right === 0) return;
            const total = ending.score + right;
            if (hasWon(total) && !ending.won) sound.play('win');
            ending = {
              ...ending,
              bonus: right,
              score: total,
              won: hasWon(total),
              newBest: ending.newBest || total > save.data.bestScore,
            };
            save.update((progress) => raiseBest(progress, total));
            screen.show(ending);
            screen.focus?.focus({ preventScroll: true });
          },
        }),
    });
    return screen;
  });
}

showTitle();
// Gets the 3D ready while the title is read, so that Play starts at once.
game.scene.start(PARK);
keepOffline();

// Lets the browser tests in e2e/ look inside. Left out of the real build.
if (import.meta.env.DEV || import.meta.env.MODE === 'e2e') {
  Object.assign(window, { __test: { kit, game } });
}
