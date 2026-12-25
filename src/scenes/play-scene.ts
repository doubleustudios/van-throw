import Phaser from 'phaser';
import { prefersReducedMotion } from '../kit/motion.ts';
import { useGameUnits } from '../kit/phaser-game.ts';
import { freshSeed } from '../kit/random.ts';
import {
  heightOf,
  isOver,
  placeOf,
  readTap,
  RULES,
  startRound,
  stepRound,
  type Item,
  type ItemKind,
  type Move,
  type Round,
  type Walker,
} from '../logic/throw.ts';
import { distance, fromEyes, project, turnBetween, VIEW, type Place, type Spot } from '../logic/view.ts';
import { theme } from '../theme.ts';
import { color, drawArms, drawItem, drawTree, drawVan, drawWalker, splashColor } from './drawings.ts';
import { drawBars, drawGround, drawSky, LANDMARKS } from './scenery.ts';

/** What the scene tells the rest of the game. */
export interface PlayEvents {
  onPickUp: () => void;
  onThrow: () => void;
  onGiggle: (score: number) => void;
  onTime: (fractionLeft: number) => void;
  onOver: (score: number) => void;
}

type Pen = Phaser.GameObjects.Graphics;

/** What is in front of what. Things and people also go by how near they are. */
const DEPTH = { sky: -300, ground: -290, outside: -200, bars: -100, inside: 0, hints: 50, arms: 60 } as const;
/** How big the drawings are: this much of each one is a metre. */
const UNITS = { item: 110, walker: 66, landmark: 100 } as const;
/** From the middle of a drawn person to their feet. */
const FEET = 56;
/** A finger or mouse that moves further than this is dragging, not tapping. */
const DRAG = 14;
/** How near the side of the screen a mouse turns the view. */
const SIDE = 120;
/** The buttons and the score are above this. */
const HUD_BOTTOM = 130;
const HINT = { fromSide: 74, y: 400, reach: 80 } as const;

/** Draws what the monkey sees and passes input to the rules in src/logic/throw.ts. */
export class PlayScene extends Phaser.Scene {
  round: Round = startRound(0);
  private report!: PlayEvents;
  private sky!: Pen;
  private ground!: Pen;
  private bars!: Pen;
  private hints!: Pen;
  private arms!: Phaser.GameObjects.Container;
  private sleeves!: Pen;
  private held!: Pen;
  private landmarks: Pen[] = [];
  private shownHolding: ItemKind | null = null;
  private people = new Map<number, { pen: Pen; splat: ItemKind | null; facing: number }>();
  private things = new Map<number, Pen>();
  private keys!: Record<'LEFT' | 'RIGHT' | 'UP' | 'DOWN' | 'A' | 'D' | 'W' | 'S' | 'SPACE', Phaser.Input.Keyboard.Key>;
  private asked = nothing();
  private drag: { id: number; from: number; x: number; moved: boolean } | null = null;
  /** The mouse at the side of the screen, from -1, far left, to 1, far right. */
  private side = 0;
  /** Throwing with the keys goes to the middle, which is shown with a ring. */
  private usingKeys = false;

  init(events: PlayEvents): void {
    this.report = events;
    this.round = startRound(freshSeed());
    this.people.clear();
    this.things.clear();
    this.shownHolding = null;
    this.asked = nothing();
    this.drag = null;
    this.side = 0;
    this.usingKeys = false;
  }

  create(): void {
    useGameUnits(this);
    this.cameras.main.setBackgroundColor(theme.colors.grass);
    this.sky = this.add.graphics().setDepth(DEPTH.sky);
    this.ground = this.add.graphics().setDepth(DEPTH.ground);
    this.bars = this.add.graphics().setDepth(DEPTH.bars);
    this.hints = this.add.graphics().setDepth(DEPTH.hints);
    this.landmarks = LANDMARKS.map(({ kind }, index) => {
      const pen = this.add.graphics();
      if (kind === 'van') drawVan(pen);
      else drawTree(pen, index);
      return pen;
    });
    this.sleeves = this.add.graphics();
    this.held = this.add.graphics({ x: VIEW.width / 2, y: 618 }).setScale(2.5);
    drawArms(this.sleeves, false);
    this.arms = this.add.container(0, 0, [this.sleeves, this.held]).setDepth(DEPTH.arms);
    this.show();

    this.listenToKeys();
    this.listenToPointers();
    // A key let go while the game is paused is never reported.
    this.events.on(Phaser.Scenes.Events.PAUSE, this.letGo, this);
    this.game.events.on(Phaser.Core.Events.BLUR, this.letGo, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, this.letGo, this);
      this.game.events.off(Phaser.Core.Events.BLUR, this.letGo, this);
    });
  }

  override update(_time: number, delta: number): void {
    // A slow moment, such as another tab, must not make people jump.
    const step = stepRound(this.round, this.readMove(), Math.min(delta, 50));
    this.round = step.round;

    this.show();
    for (const { x, z, kind } of step.hits) this.splash({ x, z }, 1.2, kind);
    for (const thrown of step.landed) this.splash(thrown, 0, thrown.kind);
    if (step.threw) this.push(-70);
    if (step.emptyHanded) this.push(46);
    if (step.picked) this.report.onPickUp();
    if (step.threw) this.report.onThrow();
    if (step.hits.length > 0) this.report.onGiggle(this.round.score);
    this.report.onTime(this.round.timeLeftMs / RULES.roundMs);
    if (isOver(this.round)) {
      this.scene.pause();
      this.report.onOver(this.round.score);
    }
  }

  private listenToKeys(): void {
    // No capture: Space and Enter must keep working on the HTML buttons.
    this.keys = this.input.keyboard!.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,SPACE', false) as typeof this.keys;
    const { SPACE, ...running } = this.keys;
    // Running gives up the focus a button had, so that Space is for throwing again.
    for (const key of Object.values(running)) {
      key.on(Phaser.Input.Keyboard.Events.DOWN, () => {
        this.usingKeys = true;
        this.side = 0;
        focusedButton()?.blur();
      });
    }
    // Not JustDown, which misses a press shorter than one frame.
    SPACE.on(Phaser.Input.Keyboard.Events.DOWN, () => {
      if (focusedButton()) return;
      this.usingKeys = true;
      this.side = 0;
      this.asked.throwAt = this.round.player.heading;
    });
  }

  /** Tap to grab, run or throw. Drag, or put the mouse at the side, to look around. */
  private listenToPointers(): void {
    const at = (pointer: Phaser.Input.Pointer) => this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      const { x } = at(pointer);
      this.usingKeys = false;
      this.side = 0;
      this.drag = { id: pointer.id, from: x, x, moved: false };
    });
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      const { x, y } = at(pointer);
      if (this.drag?.id === pointer.id && pointer.isDown) {
        this.drag.moved ||= Math.abs(x - this.drag.from) > DRAG;
        // The park moves with the finger, so the eyes turn the other way.
        if (this.drag.moved) this.asked.look -= (x - this.drag.x) / VIEW.focal;
        if (this.drag.moved) this.drag.x = x;
      } else if (!pointer.wasTouch) {
        const over = Math.abs(x - VIEW.width / 2) - (VIEW.width / 2 - SIDE);
        this.side = over > 0 && y > HUD_BOTTOM ? Math.sign(x - VIEW.width / 2) * Math.min(1, 0.3 + over / SIDE) : 0;
      }
    });
    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (this.drag?.id !== pointer.id) return;
      const { moved } = this.drag;
      this.drag = null;
      if (moved) return;
      const { x, y } = at(pointer);
      const hint = this.hiddenItem();
      const onHint = hint && Math.hypot(x - hintX(hint.side), y - HINT.y) < HINT.reach;
      Object.assign(this.asked, onHint ? { goTo: hint.item } : readTap(this.round, x, y));
    });
    this.input.on(Phaser.Input.Events.GAME_OUT, () => {
      this.side = 0;
    });
  }

  private readMove(): Move {
    const { LEFT, RIGHT, UP, DOWN, A, D, W, S } = this.keys;
    const forward = Number(UP.isDown || W.isDown) - Number(DOWN.isDown || S.isDown);
    const turn = Number(RIGHT.isDown || D.isDown) - Number(LEFT.isDown || A.isDown);
    const move = { ...this.asked, forward, turn: turn || this.side };
    this.asked = nothing();
    return move;
  }

  private letGo(): void {
    this.input.keyboard?.resetKeys();
    this.asked = nothing();
    this.drag = null;
    this.side = 0;
  }

  private show(): void {
    const { player, holding, walkers, items, thrown, target } = this.round;
    const calm = prefersReducedMotion();
    drawSky(this.sky, player);
    drawGround(this.ground, player);
    drawBars(this.bars, player);
    this.landmarks.forEach((pen, index) => {
      this.put(pen, project(player, LANDMARKS[index]!), UNITS.landmark, DEPTH.outside);
    });

    for (const walker of walkers) this.showWalker(walker, calm);
    removeOthers(this.people, walkers, ({ pen }) => pen.destroy());
    for (const item of items) {
      this.put(this.thing(item.id, item.kind), project(player, item, 0.28), UNITS.item, DEPTH.inside);
    }
    for (const flying of thrown) {
      const { half } = RULES.cage;
      const isInside = Math.abs(flying.x) < half && Math.abs(flying.z) < half;
      const pen = this.thing(flying.id, flying.kind);
      this.put(pen, project(player, flying, heightOf(flying)), UNITS.item, isInside ? DEPTH.inside : DEPTH.outside);
      if (!calm) pen.setAngle(flying.gone * 50);
    }
    removeOthers(this.things, [...items, ...thrown], (pen) => pen.destroy());

    if (holding !== this.shownHolding) {
      this.shownHolding = holding;
      drawArms(this.sleeves, holding !== null);
      if (holding) drawItem(this.held, holding);
      else this.held.clear();
    }
    // Only the arms move with each step. The view itself never shakes.
    const running = target !== null || this.keys?.UP.isDown || this.keys?.W.isDown;
    this.arms.x = running && !calm ? Math.sin(this.time.now / 90) * 10 : 0;
    this.showHints(calm);
  }

  /** Puts a drawing where it is seen, as big as it looks from here. */
  private put(pen: Pen, spot: Spot | null, units: number, depth: number, feet = 0): void {
    const isSeen = spot !== null && spot.x > -400 && spot.x < VIEW.width + 400;
    pen.setVisible(isSeen);
    if (!isSeen) return;
    const scale = spot.scale / units;
    // Further away is further back. Everything here is within 60 metres.
    pen.setPosition(spot.x, spot.y - feet * scale).setScale(scale).setDepth(depth - VIEW.focal / spot.scale);
  }

  private showWalker(walker: Walker, calm: boolean): void {
    const { player } = this.round;
    const place = placeOf(walker);
    // Which way they go across the screen depends on which side of them we are.
    const next = placeOf({ ...walker, angle: walker.angle + Math.sign(walker.speed) * 0.02 });
    const facing = Math.sign(fromEyes(player, next).side - fromEyes(player, place).side) || 1;
    let person = this.people.get(walker.id);
    if (!person || person.splat !== walker.splat || person.facing !== facing) {
      const pen = person?.pen ?? this.add.graphics();
      drawWalker(pen, walker, facing);
      person = { pen, splat: walker.splat, facing };
      this.people.set(walker.id, person);
    }
    const giggling = walker.giggleMs > 0;
    const step = giggling ? this.time.now / 55 : this.time.now / (walker.splat || walker.fancy ? 70 : 130) + walker.id;
    const hop = calm ? 0 : Math.abs(Math.sin(step)) * 0.09;
    this.put(person.pen, project(player, place, hop), UNITS.walker, DEPTH.outside, FEET);
    person.pen.setAngle(calm ? 0 : Math.sin(step) * (giggling ? 7 : 3));
  }

  /** The picture of something on the floor or in the air. */
  private thing(id: number, kind: ItemKind): Pen {
    let pen = this.things.get(id);
    if (!pen) {
      pen = this.add.graphics();
      drawItem(pen, kind);
      this.things.set(id, pen);
    }
    return pen;
  }

  /** An arrow over the nearest thing to grab, or a ring where the keys throw. */
  private showHints(calm: boolean): void {
    const { player, holding, items, target } = this.round;
    const pen = this.hints.clear();
    if (holding) {
      if (!this.usingKeys) return;
      pen.lineStyle(5, color.panel, 0.9);
      pen.strokeCircle(VIEW.width / 2, VIEW.horizon, 26);
      pen.fillStyle(color.panel, 0.9);
      pen.fillCircle(VIEW.width / 2, VIEW.horizon, 5);
      return;
    }
    if (target) return;
    const bob = calm ? 0 : Math.abs(Math.sin(this.time.now / 260)) * 14;
    const hidden = this.hiddenItem();
    if (hidden) {
      arrow(pen, hintX(hidden.side) + hidden.side * bob, HINT.y, hidden.side, 0, 30);
      return;
    }
    const spots = items
      .map((item) => ({ away: distance(player, item), spot: project(player, item, 0.28) }))
      .filter((one): one is { away: number; spot: Spot } => isOnScreen(one.spot))
      .sort((one, two) => one.away - two.away);
    const spot = spots[0]?.spot;
    if (spot) arrow(pen, spot.x, spot.y - spot.scale * 0.42 - 22 - bob, 0, 1, 20);
  }

  /** The nearest thing, and which way to turn for it, when none can be seen. */
  private hiddenItem(): { item: Item; side: number } | null {
    const { player, items, holding } = this.round;
    if (holding || items.some((item) => isOnScreen(project(player, item, 0.28)))) return null;
    const item = [...items].sort((one, two) => distance(player, one) - distance(player, two))[0];
    if (!item) return null;
    const way = Math.atan2(item.x - player.x, item.z - player.z);
    return { item, side: turnBetween(player.heading, way) < 0 ? -1 : 1 };
  }

  /** Drops fly out from where something landed. */
  private splash(place: Place, height: number, kind: ItemKind): void {
    const spot = project(this.round.player, place, height);
    if (!spot || prefersReducedMotion()) return;
    const size = Math.max(40, spot.scale);
    for (let index = 0; index < 11; index += 1) {
      const angle = (index / 11) * Math.PI * 2;
      const drop = this.add
        .circle(spot.x, spot.y, size * (0.09 + (index % 3) * 0.04), splashColor[kind])
        .setDepth(DEPTH.bars - 1);
      this.tweens.add({
        targets: drop,
        x: spot.x + Math.cos(angle) * size * 1.1,
        y: spot.y + Math.sin(angle) * size * 0.8,
        scale: 0.2,
        duration: theme.motion.pressMs * 4,
        ease: 'Quad.easeOut',
        onComplete: () => drop.destroy(),
      });
    }
  }

  /** The arms go up for a throw, or droop when there is nothing in them. */
  private push(to: number): void {
    if (prefersReducedMotion()) return;
    this.tweens.killTweensOf(this.arms);
    this.arms.y = to;
    this.tweens.add({ targets: this.arms, y: 0, duration: theme.motion.pressMs * 3, ease: 'Back.easeOut' });
  }
}

const nothing = (): { look: number; goTo: Place | null; throwAt: number | null } => ({
  look: 0,
  goTo: null,
  throwAt: null,
});

const hintX = (side: number) => (side < 0 ? HINT.fromSide : VIEW.width - HINT.fromSide);
const isOnScreen = (spot: Spot | null): spot is Spot =>
  spot !== null && spot.x > 40 && spot.x < VIEW.width - 40 && spot.y < VIEW.height - 20;

const focusedButton = (): HTMLButtonElement | null =>
  document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;

/** A fat arrowhead with a dark edge, pointing across or down. */
function arrow(pen: Pen, x: number, y: number, across: number, down: number, size: number): void {
  for (const [shade, big] of [
    [color.ink, size * 1.5],
    [color.highlight, size],
  ] as const) {
    pen.fillStyle(shade);
    const [backX, backY] = [x - across * big * 0.7, y - down * big * 0.7];
    pen.fillTriangle(
      x + across * big * 0.9,
      y + down * big * 0.9,
      backX - down * big,
      backY - across * big,
      backX + down * big,
      backY + across * big,
    );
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
