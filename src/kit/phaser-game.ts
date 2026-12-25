import Phaser from 'phaser';
import type { Stage } from './stage.ts';

export interface PhaserGameOptions {
  stage: Stage;
  width: number;
  height: number;
  backgroundColor: string;
  /** Scenes by name. Start one with `game.scene.start('name', data)`. */
  scenes: Record<string, Phaser.Types.Scenes.SceneType>;
}

/**
 * Starts Phaser once for the life of the page. The canvas has one pixel for
 * every pixel of the screen; scenes still use game units, through
 * `useGameUnits`.
 */
export function createPhaserGame(options: PhaserGameOptions): Promise<Phaser.Game> {
  const { stage } = options;
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: stage.canvasHost,
    width: stage.fit.pixelWidth,
    height: stage.fit.pixelHeight,
    scale: { mode: Phaser.Scale.NONE },
    backgroundColor: options.backgroundColor,
    // The kit plays sound itself, so it works before any scene has started.
    audio: { noAudio: true },
    // Three fingers, so a thumb resting on the screen does not block the others.
    input: { gamepad: false, activePointers: 3 },
    banner: false,
    scene: [],
  });

  return new Promise((resolve) => {
    game.events.once(Phaser.Core.Events.READY, () => {
      game.registry.set(UNITS, { width: options.width, height: options.height });
      for (const [name, scene] of Object.entries(options.scenes)) game.scene.add(name, scene, false);
      stage.onFit((fit) => {
        if (game.scale.width !== fit.pixelWidth || game.scale.height !== fit.pixelHeight) {
          game.scale.resize(fit.pixelWidth, fit.pixelHeight);
        } else {
          game.scale.refresh();
        }
      });
      resolve(game);
    });
  });
}

const UNITS = 'kit.units';

/**
 * Call first in a scene's create(). Makes positions in the scene game units
 * (1280x720), whatever the size of the screen. Read the pointer with
 * `pointer.worldX` and `pointer.worldY`.
 */
export function useGameUnits(scene: Phaser.Scene): void {
  const units = scene.registry.get(UNITS) as { width: number; height: number };
  const fit = () => {
    const { width, height } = scene.scale;
    scene.cameras.main.setViewport(0, 0, width, height);
    scene.cameras.main.setZoom(width / units.width, height / units.height);
    scene.cameras.main.centerOn(units.width / 2, units.height / 2);
  };
  fit();
  scene.scale.on(Phaser.Scale.Events.RESIZE, fit);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, fit));
}
