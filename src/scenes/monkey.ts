import type { ItemKind } from '../logic/throw.ts';
import { VIEW, type Eyes } from '../logic/view.ts';
import { makeToy } from './toys.ts';
import { color, ease, stand, type Mesh, type Workshop } from './workshop.ts';

/** Where a hand is, in metres from the eyes: across, down and in front. */
interface Reach {
  x: number;
  y: number;
  z: number;
}

const EMPTY: Reach = { x: 0.32, y: -0.36, z: -0.78 };
const FULL: Reach = { x: 0.17, y: -0.37, z: -0.8 };
/** Where a throw ends, and how long the arms take to come back. */
const THROW = { y: 0.16, z: -0.34, ms: 420 } as const;
const GRAB = { y: -0.16, ms: 260 } as const;

/** The monkey's own arms, which are all you see of yourself. */
export class Monkey {
  private body: Mesh;
  private arms: readonly Mesh[];
  private toy: Mesh | null = null;
  private holding: ItemKind | null = null;
  private hands: Reach = { ...EMPTY };
  private threwMs = Infinity;
  private grabbedMs = Infinity;
  private shrugMs = Infinity;
  private stride = 0;
  private effort = 0;

  constructor(private shop: Workshop) {
    this.arms = [-1, 1].map((side) => this.makeArm(side));
    this.body = shop.group(0, VIEW.eye, 0, [...this.arms]);
  }

  remove(): void {
    this.body.destroy();
  }

  threw(): void {
    this.threwMs = 0;
  }

  /** Nothing to throw: the arms come up, and they are empty. */
  shrug(): void {
    this.shrugMs = 0;
  }

  show(eyes: Eyes, holding: ItemKind | null, isRunning: boolean, ms: number, calm: boolean): void {
    if (holding !== this.holding) {
      this.toy?.destroy();
      this.toy = holding && makeToy(this.shop, holding).setScale(0.36);
      if (this.toy) this.body.add(this.toy);
      if (holding) this.grabbedMs = 0;
      this.holding = holding;
    }
    this.threwMs += ms;
    this.grabbedMs += ms;
    this.shrugMs += ms;
    this.stride += (ms / 1000) * (isRunning ? 11 : 1.8);
    this.effort = ease(this.effort, isRunning ? 1 : 0.12, ms, 8);

    const rest = holding ? FULL : EMPTY;
    for (const way of ['x', 'y', 'z'] as const) this.hands[way] = ease(this.hands[way], rest[way], ms, 16);
    // From 1 as the throw or grab starts, down to 0.
    const swing = calm ? 0 : hump(this.threwMs / THROW.ms);
    const scoop = calm ? 0 : hump(this.grabbedMs / GRAB.ms);
    const shrug = calm ? 0 : hump(this.shrugMs / THROW.ms);
    const bob = calm ? 0 : this.effort;
    const sway = Math.sin(this.stride);

    this.arms.forEach((arm, index) => {
      const side = index === 0 ? -1 : 1;
      const pump = holding ? 0 : sway * side * bob;
      arm.setPosition(
        side * (this.hands.x + shrug * 0.08) + sway * bob * 0.012,
        this.hands.y + swing * THROW.y + scoop * GRAB.y + shrug * 0.12 + pump * 0.045 + Math.abs(sway) * bob * 0.014,
        this.hands.z + swing * THROW.z + pump * 0.07,
      );
      arm.rotationX = 0.42 + swing * 0.5 + pump * 0.18;
      arm.rotationZ = side * (0.1 - shrug * 0.5);
    });
    if (this.toy) {
      const wobble = calm ? 0 : Math.sin(this.stride * 2) * bob;
      this.toy.setPosition(
        sway * bob * 0.014,
        this.hands.y + 0.055 + scoop * GRAB.y + Math.abs(sway) * bob * 0.02,
        -0.82,
      );
      this.toy.setRotation(-0.12, Math.PI + 0.22, wobble * 0.07);
      this.toy.setScale(0.36 * (1 + wobble * 0.02), 0.36 * (1 - wobble * 0.03), 0.36);
    }
    stand(this.body, eyes, VIEW.eye, eyes.heading);
  }

  /** A furry hand at 0, 0, 0 with its arm reaching back past the eyes. */
  private makeArm(side: number): Mesh {
    const { shop } = this;
    const fur = (mesh: Mesh) => mesh.setTexture('fur');
    const plain = color.cream;
    const fingers = [-0.046, -0.001, 0.043].map((x, index) =>
      fur(shop.ball(plain, x * side, index === 1 ? 0.062 : 0.05, -0.012, 0.026, 0.034, 0.028)),
    );
    const parts = [
      fur(shop.ball(plain, 0, 0, 0, 0.07, 0.066, 0.05)),
      shop.ball(color.furLight, -side * 0.005, 0.004, 0.028, 0.048, 0.044, 0.028),
      ...fingers,
      fur(shop.ball(plain, -side * 0.068, 0.012, -0.012, 0.024, 0.042, 0.025)).setRotation(0, 0, side * 0.7),
      // The forearm goes back and out, and into a sleeve.
      shop.group(side * 0.012, -0.03, 0.015, [
        fur(limb(shop, plain, 'monkey wrist', 0.2, 0.05, 0.058)),
        limb(shop, color.primary, 'monkey sleeve', 0.6, 0.088, 0.13).setPosition(0, -0.11, 0),
        // The cuff is not shaded, so it is exactly the theme's colour. A browser test looks at it.
        shop.ball(color.primary, 0, -0.092, 0, 0.094, 0.034, 0.094).setLighting(false),
      ]),
    ];
    parts.at(-1)!.setRotation(-0.75, 0, side * 0.5);
    const arm = shop.group(0, 0, 0, parts);
    // Shadows of arms with no body would look odd.
    for (const part of [...parts, ...parts.at(-1)!.children]) part.setCastShadow(false);
    return arm;
  }
}

/** Up quickly, and slowly back down, as `part` goes from 0 to 1. */
const hump = (part: number) => (part >= 1 ? 0 : Math.sin(Math.PI * Math.sqrt(part)));

const limb = (shop: Workshop, shade: number, name: string, length: number, top: number, bottom: number) =>
  shop.tube(
    shade,
    name,
    [
      [0, 0],
      [0, -length / 2],
      [0, -length],
    ],
    [top, (top + bottom) / 2, bottom],
  );
