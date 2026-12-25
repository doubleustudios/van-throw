import Phaser from 'phaser';
import { prefersReducedMotion } from '../kit/motion.ts';
import { useGameUnits } from '../kit/phaser-game.ts';
import { freshSeed } from '../kit/random.ts';
import {
  isOver,
  RULES,
  startRound,
  stepRound,
  type Hit,
  type ItemKind,
  type Move,
  type Point,
  type Round,
  type Walker,
} from '../logic/throw.ts';
import { theme } from '../theme.ts';
import { color, drawItem, drawMonkey, drawPark, drawVan, drawWalker, splashColor } from './drawings.ts';

/** What the scene tells the rest of the game. */
export interface PlayEvents {
  onPickUp: () => void;
  onThrow: () => void;
  onGiggle: (score: number) => void;
  onTime: (fractionLeft: number) => void;
  onOver: (score: number) => void;
}

type Pen = Phaser.GameObjects.Graphics;

/** What is in front of what. People nearer the van are in front of those behind. */
const DEPTH = { walkers: 1, van: 10, monkey: 11, items: 12, thrown: 13 } as const;
/** Where the monkey holds something, from its middle. */
const HELD_Y = -112;

/** Draws the round and passes input to the rules in src/logic/throw.ts. */
export class PlayScene extends Phaser.Scene {
  round: Round = startRound(0);
  private report!: PlayEvents;
  private monkey!: Phaser.GameObjects.Container;
  private body!: Pen;
  private held!: Pen;
  private aim!: Pen;
  private shownHolding: ItemKind | null = null;
  private people = new Map<number, { pen: Pen; splat: ItemKind | null }>();
  private things = new Map<number, Pen>();
  private keys!: Record<'LEFT' | 'RIGHT' | 'UP' | 'A' | 'D' | 'W', Phaser.Input.Keyboard.Key>;
  private goTo: number | null = null;
  private throwAt: Point | null = null;
  /** Aiming with the keys is shown with dots, because there is no pointer. */
  private usingKeys = false;

  init(events: PlayEvents): void {
    this.report = events;
    this.round = startRound(freshSeed());
    this.people.clear();
    this.things.clear();
    this.shownHolding = null;
    this.goTo = null;
    this.throwAt = null;
    this.usingKeys = false;
  }

  create(): void {
    useGameUnits(this);
    this.cameras.main.setBackgroundColor(theme.colors.grass);
    drawPark(this.add.graphics());
    drawVan(this.add.graphics().setDepth(DEPTH.van));
    this.aim = this.drawAim();
    this.body = this.add.graphics();
    this.held = this.add.graphics({ y: HELD_Y });
    drawMonkey(this.body, false);
    this.monkey = this.add
      .container(this.round.playerX, RULES.player.y, [this.body, this.held])
      .setDepth(DEPTH.monkey);
    this.show();

    // No capture: Space and Enter must keep working on the HTML buttons.
    this.keys = this.input.keyboard!.addKeys('LEFT,RIGHT,UP,A,D,W', false) as typeof this.keys;
    // Not JustDown, which misses a press shorter than one frame.
    const throwUp = () => {
      this.usingKeys = true;
      this.throwAt = { x: this.round.playerX, y: 0 };
    };
    this.keys.UP.on(Phaser.Input.Keyboard.Events.DOWN, throwUp);
    this.keys.W.on(Phaser.Input.Keyboard.Events.DOWN, throwUp);
    // A key let go while the game is paused is never reported.
    this.events.on(Phaser.Scenes.Events.PAUSE, this.letGo, this);
    this.game.events.on(Phaser.Core.Events.BLUR, this.letGo, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, this.letGo, this);
      this.game.events.off(Phaser.Core.Events.BLUR, this.letGo, this);
    });

    // A tap in the cage walks there; a tap in the park throws there.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.usingKeys = false;
      if (y >= RULES.cageTop) this.goTo = x;
      else this.throwAt = { x, y };
    });
  }

  override update(_time: number, delta: number): void {
    // A slow moment, such as another tab, must not make people jump.
    const step = stepRound(this.round, this.readMove(), Math.min(delta, 50));
    this.round = step.round;

    this.show();
    for (const hit of step.hits) this.splash(hit);
    if (step.emptyHanded) this.shrug();
    if (step.picked) this.report.onPickUp();
    if (step.threw) this.report.onThrow();
    if (step.hits.length > 0) this.report.onGiggle(this.round.score);
    this.report.onTime(this.round.timeLeftMs / RULES.roundMs);
    if (isOver(this.round)) {
      this.scene.pause();
      this.report.onOver(this.round.score);
    }
  }

  private readMove(): Move {
    const { LEFT, RIGHT, A, D } = this.keys;
    const direction = Number(RIGHT.isDown || D.isDown) - Number(LEFT.isDown || A.isDown);
    if (direction !== 0) this.usingKeys = true;
    const move = { direction, goTo: this.goTo, throwAt: this.throwAt };
    this.goTo = null;
    this.throwAt = null;
    return move;
  }

  private letGo(): void {
    this.input.keyboard?.resetKeys();
    this.goTo = null;
    this.throwAt = null;
  }

  private show(): void {
    const { playerX, holding, walkers, items, thrown } = this.round;
    const moved = playerX - this.monkey.x;
    this.monkey.x = playerX;
    if (holding !== this.shownHolding) {
      this.shownHolding = holding;
      drawMonkey(this.body, holding !== null);
      if (holding) drawItem(this.held, holding);
      else this.held.clear();
    }
    this.aim.setVisible(this.usingKeys && holding !== null).setX(playerX);

    const calm = prefersReducedMotion();
    this.monkey.y = RULES.player.y - (moved === 0 || calm ? 0 : Math.abs(Math.sin(playerX / 26)) * 12);
    for (const walker of walkers) this.showWalker(walker, calm);
    removeOthers(this.people, walkers, ({ pen }) => pen.destroy());

    // Things on the floor bob while the monkey's hands are empty: take one!
    const bob = holding || calm ? 0 : Math.abs(Math.sin(this.time.now / 260)) * 9;
    for (const { id, kind, x } of items) this.thing(id, kind, DEPTH.items).setPosition(x, RULES.items.y - bob);
    for (const { id, kind, x, y } of thrown) {
      const pen = this.thing(id, kind, DEPTH.thrown).setPosition(x, y);
      if (!calm) pen.setAngle((RULES.thrown.startY - y) * 1.6);
    }
    removeOthers(this.things, [...items, ...thrown], (pen) => pen.destroy());
  }

  private showWalker(walker: Walker, calm: boolean): void {
    const { y, scale } = RULES.lanes[walker.lane]!;
    let person = this.people.get(walker.id);
    if (!person || person.splat !== walker.splat) {
      const pen = person?.pen ?? this.add.graphics().setScale(scale).setDepth(DEPTH.walkers + walker.lane);
      drawWalker(pen, walker);
      person = { pen, splat: walker.splat };
      this.people.set(walker.id, person);
    }
    const giggling = walker.giggleMs > 0;
    const step = giggling ? this.time.now / 55 : walker.x / 14;
    person.pen.setPosition(walker.x, y - (calm ? 0 : Math.abs(Math.sin(step)) * 6 * scale));
    person.pen.setAngle(calm ? 0 : Math.sin(step) * (giggling ? 7 : 3));
  }

  /** The picture of something on the floor or in the air. */
  private thing(id: number, kind: ItemKind, depth: number): Pen {
    let pen = this.things.get(id);
    if (!pen) {
      pen = this.add.graphics().setDepth(depth);
      drawItem(pen, kind);
      this.things.set(id, pen);
    }
    return pen;
  }

  /** Drops fly out from where something landed. */
  private splash({ x, y, kind }: Hit): void {
    if (prefersReducedMotion()) return;
    for (let index = 0; index < 9; index += 1) {
      const angle = (index / 9) * Math.PI * 2;
      const drop = this.add.circle(x, y - 20, 7 + (index % 3) * 3, splashColor[kind]).setDepth(DEPTH.thrown);
      this.tweens.add({
        targets: drop,
        x: x + Math.cos(angle) * 84,
        y: y - 20 + Math.sin(angle) * 64,
        scale: 0.2,
        duration: theme.motion.pressMs * 4,
        ease: 'Quad.easeOut',
        onComplete: () => drop.destroy(),
      });
    }
  }

  /** A shake of the head: there is nothing in these hands. */
  private shrug(): void {
    if (prefersReducedMotion()) return;
    this.tweens.killTweensOf(this.monkey);
    this.monkey.setAngle(-7);
    this.tweens.add({
      targets: this.monkey,
      angle: 7,
      duration: theme.motion.pressMs,
      yoyo: true,
      repeat: 1,
      onComplete: () => this.monkey.setAngle(0),
    });
  }

  /** Dots straight up from the monkey, from the cage to the hedge. */
  private drawAim(): Pen {
    const dots = this.add.graphics().setDepth(DEPTH.van);
    dots.fillStyle(color.panel, 0.85);
    for (let y = RULES.cageTop - 30; y > 130; y -= 34) dots.fillCircle(0, y, 5);
    return dots;
  }
}

/** Takes away the picture of everything that is no longer there. */
function removeOthers<Picture>(
  pictures: Map<number, Picture>,
  keep: readonly { id: number }[],
  remove: (picture: Picture) => void,
): void {
  const ids = new Set(keep.map(({ id }) => id));
  for (const [id, picture] of pictures) {
    if (ids.has(id)) continue;
    remove(picture);
    pictures.delete(id);
  }
}
