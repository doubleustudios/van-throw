import Phaser from 'phaser';
import { prefersReducedMotion } from '../kit/motion.ts';
import { useGameUnits } from '../kit/phaser-game.ts';
import { freshSeed } from '../kit/random.ts';
import { toPhaserColor } from '../kit/theme-css.ts';
import { isOver, RULES, startRound, stepRound, type Round, type Star } from '../logic/catch.ts';
import { theme } from '../theme.ts';

/** What the scene tells the rest of the game. */
export interface PlayEvents {
  onCatch: (score: number) => void;
  onTime: (fractionLeft: number) => void;
  onOver: (score: number) => void;
}

const color = {
  player: toPhaserColor(theme.colors.primary),
  rim: toPhaserColor(theme.colors.panel),
  star: toPhaserColor(theme.colors.highlight),
};

/** Draws the round and passes input to the rules in src/logic/catch.ts. */
export class PlayScene extends Phaser.Scene {
  round: Round = startRound(0);
  private report!: PlayEvents;
  private player!: Phaser.GameObjects.Container;
  private stars = new Map<number, Phaser.GameObjects.Star>();
  private keys!: Record<'LEFT' | 'RIGHT' | 'A' | 'D', Phaser.Input.Keyboard.Key>;
  private targetX: number | null = null;

  init(events: PlayEvents): void {
    this.report = events;
    this.round = startRound(freshSeed());
    this.stars.clear();
    this.targetX = null;
  }

  create(): void {
    useGameUnits(this);
    this.drawSky();
    this.player = this.drawPlayer();

    // No capture: Space and Enter must keep working on the HTML buttons.
    this.keys = this.input.keyboard!.addKeys('LEFT,RIGHT,A,D', false) as typeof this.keys;
    // A key let go while the game is paused is never reported.
    this.events.on(Phaser.Scenes.Events.PAUSE, this.letGo, this);
    this.game.events.on(Phaser.Core.Events.BLUR, this.letGo, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, this.letGo, this);
      this.game.events.off(Phaser.Core.Events.BLUR, this.letGo, this);
    });

    const follow = (pointer: Phaser.Input.Pointer) => {
      this.targetX = this.cameras.main.getWorldPoint(pointer.x, pointer.y).x;
    };
    // The newest finger leads, even while another rests on the screen.
    let leader = -1;
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      leader = pointer.id;
      follow(pointer);
    });
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (!pointer.wasTouch || pointer.id === leader) follow(pointer);
    });
  }

  override update(_time: number, delta: number): void {
    const left = this.keys.LEFT.isDown || this.keys.A.isDown;
    const right = this.keys.RIGHT.isDown || this.keys.D.isDown;
    if (left || right) this.targetX = null;

    // A slow moment, such as another tab, must not make the stars jump.
    const step = stepRound(
      this.round,
      { direction: Number(right) - Number(left), targetX: this.targetX },
      Math.min(delta, 50),
    );
    this.round = step.round;

    this.player.x = this.round.playerX;
    this.drawStars();
    for (const star of step.caught) this.pop(star);
    if (step.caught.length > 0) this.report.onCatch(this.round.score);
    this.report.onTime(this.round.timeLeftMs / RULES.roundMs);
    if (isOver(this.round)) {
      this.scene.pause();
      this.report.onOver(this.round.score);
    }
  }

  private letGo(): void {
    this.input.keyboard?.resetKeys();
    this.targetX = null;
  }

  private drawStars(): void {
    const falling = new Set<number>();
    for (const star of this.round.stars) {
      falling.add(star.id);
      let shape = this.stars.get(star.id);
      if (!shape) {
        const { radius } = RULES.star;
        shape = this.add.star(star.x, star.y, 5, radius * 0.55, radius, color.star);
        this.stars.set(star.id, shape);
      }
      shape.setPosition(star.x, star.y);
      if (!prefersReducedMotion()) shape.setAngle(star.y * 0.25);
    }
    for (const [id, shape] of this.stars) {
      if (falling.has(id)) continue;
      shape.destroy();
      this.stars.delete(id);
    }
  }

  /** A quick ring where a star was caught, and a hop of the player. */
  private pop(star: Star): void {
    if (prefersReducedMotion()) return;
    const ring = this.add.circle(star.x, star.y, RULES.star.radius).setStrokeStyle(8, color.star);
    this.tweens.add({
      targets: ring,
      scale: 2.4,
      alpha: 0,
      duration: theme.motion.pressMs * 3,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
    this.tweens.killTweensOf(this.player);
    this.player.setScale(1.14, 0.84);
    this.tweens.add({ targets: this.player, scale: 1, duration: theme.motion.pressMs * 3, ease: 'Back.easeOut' });
  }

  private drawPlayer(): Phaser.GameObjects.Container {
    const { halfWidth, y } = RULES.player;
    const depth = 78;
    const bowl = this.add.graphics();
    bowl.fillStyle(color.player);
    bowl.beginPath();
    bowl.moveTo(-halfWidth + 8, 0);
    bowl.lineTo(halfWidth - 8, 0);
    bowl.lineTo(halfWidth - 34, depth);
    bowl.lineTo(-halfWidth + 34, depth);
    bowl.closePath();
    bowl.fillPath();
    bowl.fillStyle(color.rim);
    bowl.fillRoundedRect(-halfWidth, -14, halfWidth * 2, 28, 14);
    bowl.fillCircle(-24, 38, 7);
    bowl.fillCircle(24, 38, 7);
    bowl.lineStyle(6, color.rim);
    bowl.beginPath();
    bowl.arc(0, 42, 15, 0.35, Math.PI - 0.35);
    bowl.strokePath();
    return this.add.container(this.round.playerX, y, [bowl]).setDepth(1);
  }

  private drawSky(): void {
    const sky = this.add.graphics();
    // Fixed places, so the sky is the same every time.
    for (let index = 0; index < 46; index += 1) {
      const x = (index * 397) % RULES.width;
      const y = (index * 233) % 620;
      sky.fillStyle(color.rim, 0.14 + (index % 4) * 0.1);
      sky.fillCircle(x, y, 1.5 + (index % 3));
    }
  }
}
