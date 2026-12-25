import Phaser from 'phaser';
import { prefersReducedMotion } from '../kit/motion.ts';
import { useGameUnits } from '../kit/phaser-game.ts';
import { freshSeed } from '../kit/random.ts';
import {
  heightOf,
  isOver,
  personAhead,
  placeOf,
  readTap,
  RULES,
  standStill,
  startRound,
  stepRound,
  type Item,
  type ItemKind,
  type Move,
  type Round,
} from '../logic/throw.ts';
import { distance, project, turnBetween, VIEW, type Place, type Spot } from '../logic/view.ts';
import { Monkey } from './monkey.ts';
import type { Park } from './park.ts';
import { Person } from './person.ts';
import { makeToy, splashColor, TOY_FOOT } from './toys.ts';
import { color, stand, type Mesh } from './workshop.ts';

/** What the scene tells the rest of the game. */
export interface PlayEvents {
  onPickUp: () => void;
  onThrow: () => void;
  onGiggle: (score: number) => void;
  onTime: (fractionLeft: number) => void;
  onOver: (score: number) => void;
}

type Pen = Phaser.GameObjects.Graphics;

/** The name of the scene that holds the park, which is already there when a round starts. */
export const PARK = 'park';
/** Where to point at a toy on the floor. */
const TOY_HEIGHT = 0.28;
/** A finger or mouse that moves further than this is dragging, not tapping. */
const DRAG = 14;
/** The middle of somebody standing up. */
const PERSON_MIDDLE = 0.85;
const HINT = { fromSide: 74, y: 400, reach: 80 } as const;

/** Draws what the monkey sees and passes input to the rules in src/logic/throw.ts. */
export class PlayScene extends Phaser.Scene {
  round: Round = startRound(0);
  private report!: PlayEvents;
  private park!: Park;
  private monkey!: Monkey;
  private hints!: Pen;
  private people = new Map<number, Person>();
  private things = new Map<number, { model: Mesh; kind: ItemKind; age: number }>();
  private keys!: Record<'LEFT' | 'RIGHT' | 'UP' | 'DOWN' | 'A' | 'D' | 'W' | 'S' | 'SPACE', Phaser.Input.Keyboard.Key>;
  private asked = nothing();
  private drag: { id: number; from: number; x: number; moved: boolean } | null = null;
  /** How the stick on the screen is being pushed. */
  private stick: Pick<Move, 'forward' | 'turn'> = { forward: 0, turn: 0 };

  init(events: PlayEvents): void {
    this.report = events;
    this.round = startRound(freshSeed());
    this.people.clear();
    this.things.clear();
    this.asked = nothing();
    this.drag = null;
    this.stick = { forward: 0, turn: 0 };
  }

  /** The stick on the screen. */
  steer(stick: Pick<Move, 'forward' | 'turn'>): void {
    this.stick = stick;
  }

  /** Throws at whoever has the ring around them, or straight ahead. */
  throwAhead(): void {
    this.asked.throwAt = 'ahead';
  }

  create(): void {
    useGameUnits(this);
    this.park = this.scene.get<Park>(PARK);
    this.park.open();
    this.monkey = new Monkey(this.park.shop);
    this.hints = this.add.graphics();
    this.show(0);

    this.listenToKeys();
    this.listenToPointers();
    // A key let go while the game is paused is never reported.
    this.events.on(Phaser.Scenes.Events.PAUSE, this.letGo, this);
    this.game.events.on(Phaser.Core.Events.BLUR, this.letGo, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const person of this.people.values()) person.remove();
      for (const { model } of this.things.values()) model.destroy();
      this.monkey.remove();
      this.park.close();
      this.events.off(Phaser.Scenes.Events.PAUSE, this.letGo, this);
      this.game.events.off(Phaser.Core.Events.BLUR, this.letGo, this);
    });
  }

  override update(_time: number, delta: number): void {
    // A slow moment, such as another tab, must not make people jump.
    const ms = Math.min(delta, 50);
    const step = stepRound(this.round, this.readMove(), ms);
    this.round = step.round;

    if (step.threw) this.monkey.threw();
    if (step.emptyHanded) this.monkey.shrug();
    this.show(ms);
    const calm = prefersReducedMotion();
    for (const hit of step.hits) if (!calm) this.park.splash(hit, 1.4, splashColor[hit.kind]);
    for (const thrown of step.landed) {
      if (!calm) this.park.splash(thrown, 0.1, splashColor[thrown.kind]);
      this.park.leavePuddle(thrown, splashColor[thrown.kind], thrown.id);
    }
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
      key.on(Phaser.Input.Keyboard.Events.DOWN, () => focusedButton()?.blur());
    }
    // Not JustDown, which misses a press shorter than one frame.
    SPACE.on(Phaser.Input.Keyboard.Events.DOWN, () => {
      if (!focusedButton()) this.throwAhead();
    });
  }

  /** Tap to grab, run or throw. Drag to look around. */
  private listenToPointers(): void {
    const at = (pointer: Phaser.Input.Pointer) => this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      const { x } = at(pointer);
      // Playing gives up the focus a button had, so that Space is for throwing again.
      focusedButton()?.blur();
      this.drag = { id: pointer.id, from: x, x, moved: false };
    });
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (this.drag?.id !== pointer.id || !pointer.isDown) return;
      const { x } = at(pointer);
      const { drag } = this;
      if (!drag.moved) {
        if (Math.abs(x - drag.from) <= DRAG) return;
        // Starts from here, so that the view does not jump.
        drag.moved = true;
        drag.x = drag.from + Math.sign(x - drag.from) * DRAG;
      }
      // The park moves with the finger, so the eyes turn the other way.
      this.asked.look -= (x - drag.x) / VIEW.focal;
      drag.x = x;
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
  }

  private readMove(): Move {
    const { LEFT, RIGHT, UP, DOWN, A, D, W, S } = this.keys;
    const forward = Number(UP.isDown || W.isDown) - Number(DOWN.isDown || S.isDown);
    const turn = Number(RIGHT.isDown || D.isDown) - Number(LEFT.isDown || A.isDown);
    const { stick } = this;
    const move = { ...this.asked, forward: forward || stick.forward, turn: turn || stick.turn };
    this.asked = nothing();
    return move;
  }

  private letGo(): void {
    this.input.keyboard?.resetKeys();
    this.asked = nothing();
    this.drag = null;
    this.round = standStill(this.round);
  }

  private show(ms: number): void {
    const { player, holding, walkers, items, thrown } = this.round;
    const calm = prefersReducedMotion();
    this.park.show(player, ms, calm);

    for (const walker of walkers) {
      let person = this.people.get(walker.id);
      if (!person) {
        person = new Person(this.park.shop, walker);
        this.people.set(walker.id, person);
      }
      person.show(walker, player, ms, calm);
    }
    removeOthers(this.people, walkers, (person) => person.remove());

    for (const item of items) {
      const thing = this.thing(item.id, item.kind);
      thing.age += ms;
      // Toys drop in with a bounce, facing the start, then turn slowly to show themselves off.
      const drop = calm ? 0 : Math.abs(Math.cos(thing.age / 130)) * Math.exp(-thing.age / 260) * 1.3;
      const spin = calm ? Math.PI : Math.PI + thing.age / 1500;
      stand(thing.model, item, 0.06 + TOY_FOOT[item.kind] + drop, spin);
      if (item.kind === 'jelly' && !calm) {
        const wobble = Math.sin(thing.age / 110) * 0.05;
        thing.model.setScale(1 + wobble, 1 - wobble, 1 + wobble);
      }
    }
    for (const flying of thrown) {
      const { model } = this.thing(flying.id, flying.kind);
      stand(model, flying, heightOf(flying), flying.heading);
      if (!calm) model.setRotation(-flying.gone * 0.75, -flying.heading, flying.gone * 0.3);
    }
    removeOthers(this.things, [...items, ...thrown], ({ model }) => model.destroy());

    // Only the arms move with each step. The view itself never shakes.
    this.monkey.show(player, holding, Math.abs(this.round.pace) > 1, ms, calm);
    this.showHints(calm);
  }

  /** The model of something on the floor or in the air. */
  private thing(id: number, kind: ItemKind) {
    let thing = this.things.get(id);
    if (!thing) {
      thing = { model: makeToy(this.park.shop, kind), kind, age: 0 };
      this.things.set(id, thing);
    }
    return thing;
  }

  /** An arrow over the nearest thing to grab, or a ring around whoever a throw would go to. */
  private showHints(calm: boolean): void {
    const { player, holding, items, target } = this.round;
    const pen = this.hints.clear();
    if (holding) {
      const person = personAhead(this.round);
      const spot = person && project(player, placeOf(person), PERSON_MIDDLE);
      if (spot) ring(pen, spot.x, spot.y, Math.max(44, spot.scale * 1.05));
      else ring(pen, VIEW.width / 2, VIEW.horizon, 22);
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
      .map((item) => ({
        away: distance(player, item),
        spot: project(player, item, TOY_HEIGHT),
      }))
      .filter((one): one is { away: number; spot: Spot } => isOnScreen(one.spot))
      .sort((one, two) => one.away - two.away);
    const spot = spots[0]?.spot;
    if (spot) arrow(pen, spot.x, spot.y - spot.scale * 0.6 - 22 - bob, 0, 1, 20);
  }

  /** The nearest thing, and which way to turn for it, when none can be seen. */
  private hiddenItem(): { item: Item; side: number } | null {
    const { player, items, holding } = this.round;
    if (holding || items.some((item) => isOnScreen(project(player, item, TOY_HEIGHT)))) return null;
    const item = [...items].sort((one, two) => distance(player, one) - distance(player, two))[0];
    if (!item) return null;
    const way = Math.atan2(item.x - player.x, item.z - player.z);
    return { item, side: turnBetween(player.heading, way) < 0 ? -1 : 1 };
  }
}

const nothing = (): {
  look: number;
  goTo: Place | null;
  throwAt: Move['throwAt'];
} => ({
  look: 0,
  goTo: null,
  throwAt: null,
});

const hintX = (side: number) => (side < 0 ? HINT.fromSide : VIEW.width - HINT.fromSide);
const isOnScreen = (spot: Spot | null): spot is Spot =>
  spot !== null && spot.x > 40 && spot.x < VIEW.width - 40 && spot.y < VIEW.height - 20;

const focusedButton = (): HTMLButtonElement | null =>
  document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;

/** A bright ring with a dark edge, which shows up on grass, sky and people. */
function ring(pen: Pen, x: number, y: number, radius: number): void {
  pen.lineStyle(12, color.ink, 0.75);
  pen.strokeCircle(x, y, radius);
  pen.lineStyle(6, color.highlight);
  pen.strokeCircle(x, y, radius);
}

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
