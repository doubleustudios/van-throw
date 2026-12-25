import Phaser from 'phaser';
import { useGameUnits } from '../kit/phaser-game.ts';
import { RULES } from '../logic/throw.ts';
import { ahead, VIEW, type Eyes, type Place } from '../logic/view.ts';
import { theme } from '../theme.ts';
import { arc, color, paintTextures, scatter, stand, Workshop, type Mesh, type World } from './workshop.ts';

const MIDDLE: Place = { x: 0, z: 0 };
const { half } = RULES.cage;
const BAR = { every: 1.25, wide: 0.034, tall: 3.3, rail: 0.09 } as const;
const PATH = { inner: 10.9, outer: 18.4 } as const;
const EDGE = 95;

/**
 * The 3D picture is taller than the game, with its extra part above the top of
 * the screen. That puts its middle on the horizon, so the camera sees exactly
 * what src/logic/view.ts says, and a tap lands on what it touches.
 */
const PICTURE = {
  width: VIEW.width,
  height: (VIEW.height - VIEW.horizon) * 2,
} as const;

/** How many pixels across the picture may be, and its shadows, from the best down. */
const DETAIL = [
  { most: 2048, shadows: 2048 },
  { most: 1280, shadows: 1024 },
  { most: 854, shadows: 0 },
] as const;
/** An iPad saving its battery takes 33 for each frame, which is fine. Longer is too slow. */
const SLOW_MS = 37;
/** Slower than this goes straight to the simplest picture. */
const VERY_SLOW_MS = 80;
/** Kept from one round to the next, as the device stays the same. */
let detail = 0;

/** How many splats stay on the ground. */
const PUDDLES = 14;

/**
 * The park, its light, the cage and the camera, in 3D. A device needs a moment
 * to get ready for 3D, so this scene starts once, behind the title screen, and
 * stays for every round. The play scene shows it, moves it, and hides it again.
 */
export class Park extends Phaser.Scene {
  shop!: Workshop;
  world!: World;
  private swaying: { mesh: Mesh; offset: number }[] = [];
  private clouds!: Mesh;
  /** A soft light by the monkey's eyes, so that faces are never too dark. */
  private glow!: Phaser.GameObjects.Light3D;
  /** One burst of drops for each colour, used again and again. */
  private drops = new Map<number, Phaser.GameObjects.ParticleEmitter3D>();
  private puddles: Mesh[] = [];
  private inUse = false;
  private swayMs = 0;
  private frames: number[] = [];

  create(): void {
    useGameUnits(this);
    this.cameras.main.setBackgroundColor(theme.colors.haze);
    paintTextures(this.textures);
    if (hasNoGraphicsChip(this.renderer)) detail = DETAIL.length - 1;
    this.world = this.add.world3D(VIEW.width / 2, VIEW.horizon, PICTURE.width, PICTURE.height);
    this.shop = new Workshop(this.world);
    const { world } = this;
    const fov = 2 * Math.atan(PICTURE.height / 2 / VIEW.focal);
    world.camera.setPerspective((fov * 180) / Math.PI, 0.15, 160);
    world.setSky('sky');
    world.setAmbientColor(color.shade);
    world.setDirectionalLight(-0.55, -1, 0.45, color.sunlight, 0.36);
    this.glow = world.addLight(0, VIEW.eye, 0, 48, color.sunlight, 0.34);
    world.setFog(color.haze, 26, 125);

    this.layGround();
    this.buildCage();
    this.plant();
    this.raiseHills();
    this.clouds = this.hangClouds();
    this.parkVan();
    this.fit();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fit, this);
    // Under the ground, so that the first real splash does not have to wait.
    this.splash(MIDDLE, -9, color.cream);
  }

  override update(): void {
    // Drawn behind the title until it is as sharp as this device can manage, then
    // not again until it is played in.
    const isSettled = this.keepUp(this.game.loop.rawDelta);
    if (!this.inUse && isSettled) this.scene.setVisible(false);
  }

  /** Shows the park for a round. */
  open(): void {
    this.inUse = true;
    this.frames = [];
    this.scene.setVisible(true);
  }

  /** Cleans the park up after a round, and hides it. */
  close(): void {
    this.inUse = false;
    for (const puddle of this.puddles) puddle.destroy();
    this.puddles = [];
    this.scene.setVisible(false);
  }

  /** Drops fly out from where something landed. */
  splash({ x, z }: Place, height: number, tint: number): void {
    let burst = this.drops.get(tint);
    if (!burst) {
      burst = this.world.addParticles(0, 0, 0, 'drop', {
        emitting: false,
        maxParticles: 90,
        lifespan: { min: 450, max: 900 },
        speed: { min: 1.6, max: 4.2 },
        direction: { x: 0, y: 1, z: 0 },
        spread: 100,
        gravityY: -9,
        size: { start: 0.24, end: 0.05 },
        scale: { min: 0.4, max: 1.3 },
        alpha: { start: 1, end: 0.7 },
        tint,
      });
      this.drops.set(tint, burst);
    }
    burst.explode(26, x, height, -z);
  }

  /** What misses leaves a splat on the ground. The oldest one goes. */
  leavePuddle({ x, z }: Place, tint: number, turn: number): void {
    this.puddles.push(this.world.addDecal(x, 0, -z, 0, 1, 0, 1.5, 'splat', undefined, turn).setTint(tint));
    if (this.puddles.length > PUDDLES) this.puddles.shift()!.destroy();
  }

  /**
   * Draws the 3D picture as sharp as the screen, or as sharp as this device can
   * keep up with. These are the screen's own pixels, not game units.
   */
  fit(): void {
    const { most, shadows } = DETAIL[detail]!;
    const pixels = this.scale.width;
    // An ordinary screen gets more than it can show, to smooth the edges.
    const wide = Math.round(Math.min(most, window.devicePixelRatio >= 2 ? pixels : pixels * 1.5));
    this.world.resize(wide, Math.round((wide * PICTURE.height) / PICTURE.width));
    this.world.setDisplaySize(PICTURE.width, PICTURE.height);
    if (shadows > 0) this.world.setShadows(42, shadows, 0.62);
    else this.world.clearShadows();
  }

  /**
   * Smooth matters more than sharp: a device that cannot keep up gets a simpler
   * picture. Says whether it has watched for long enough and is happy. `ms` must
   * be the real time, as the one Phaser gives to scenes leaves long frames out.
   */
  private keepUp(ms: number): boolean {
    this.frames.push(ms);
    const { length } = this.frames;
    const watched = this.frames.reduce((sum, frame) => sum + frame, 0);
    // A very slow device is not left waiting for all 30.
    if (length < 30 && (length < 5 || watched < 1000)) return false;
    // The middle one, so that a single long frame, such as another tab, does not count.
    const usual = this.frames.sort((one, two) => one - two)[length >> 1]!;
    this.frames = [];
    const simplest = DETAIL.length - 1;
    if (usual <= SLOW_MS || detail === simplest) return true;
    detail = usual > VERY_SLOW_MS ? simplest : detail + 1;
    this.fit();
    return false;
  }

  /** Looks through the monkey's eyes. */
  show(eyes: Eyes, ms: number, calm: boolean): void {
    this.world.camera.setPosition(eyes.x, VIEW.eye, -eyes.z).setRotation(0, -eyes.heading, 0);
    this.glow.setPosition(eyes.x, VIEW.eye + 0.6, -eyes.z);
    if (calm) return;
    this.swayMs += ms;
    for (const { mesh, offset } of this.swaying) {
      mesh.rotationZ = Math.sin(this.swayMs / 1100 + offset) * 0.022;
      mesh.rotationX = Math.cos(this.swayMs / 1400 + offset) * 0.016;
    }
    this.clouds.rotationY = this.swayMs / 260_000;
  }

  private layGround(): void {
    const { shop } = this;
    // Nothing in the middle, where the floor is. A corner right under the camera would tear the picture.
    shop.ring('lawn', half * 0.8, PATH.inner, 'grass', 3.2);
    shop.ring('path', PATH.inner, PATH.outer, 'path', 3);
    shop.ring('meadow', PATH.outer, EDGE, 'grass', 3.2);
    // The floor stands just above the grass, so the two never flicker.
    this.world.addPlane(0, 0.03, 0, half * 2, half * 2, 'floor').setTextureRepeat(5);
    const random = scatter(11);
    for (let index = 0; index < 90; index += 1) {
      const place = {
        x: (random() * 2 - 1) * (half - 0.3),
        z: (random() * 2 - 1) * (half - 0.3),
      };
      const straw = this.world.addBox(0, 0, 0, 0.32, 0.014, 0.022).setTint(index % 3 ? color.straw : color.crust);
      stand(straw, place, 0.042, random() * Math.PI);
      straw.setCastShadow(false);
    }
  }

  private buildCage(): void {
    const { shop, world } = this;
    const count = Math.round((half * 2) / BAR.every);
    for (let side = 0; side < 4; side += 1) {
      const turn = (side * Math.PI) / 2;
      const wall = shop.group(0, 0, 0);
      for (let index = 0; index < count; index += 1) {
        const bar = world.addCylinder(
          -half + index * BAR.every,
          BAR.tall / 2,
          -half,
          BAR.wide,
          BAR.tall,
          undefined,
          undefined,
          8,
        );
        wall.add(bar.setTint(color.bar).setReflection(0.2));
      }
      for (const [height, wide] of [
        [0.07, 0.2],
        [BAR.tall, 0.16],
      ] as const) {
        wall.add(
          world
            .addBox(0, height, -half, half * 2, BAR.rail * 1.8, wide)
            .setTint(color.vanDark)
            .setReflection(0.12),
        );
      }
      wall.add(
        world
          .addCylinder(-half, BAR.tall / 2, -half, 0.12, BAR.tall + 0.1, undefined, undefined, 12)
          .setTint(color.vanDark),
      );
      wall.add(shop.ball(color.highlight, -half, BAR.tall + 0.2, -half, 0.2).setReflection(0.3));
      wall.rotationY = turn;
    }
  }

  private plant(): void {
    const { shop, world } = this;
    const random = scatter(3);
    // Trees, all around apart from where the van is.
    for (let index = 0; index < 24; index += 1) {
      const place = ahead(MIDDLE, 0.78 + (index / 24) * (Math.PI * 2 - 0.68), 21.5 + random() * 11);
      this.swaying.push({
        mesh: this.makeTree(place, 0.85 + random() * 0.4, index),
        offset: random() * 6,
      });
    }
    const spot = (index: number) =>
      ahead(MIDDLE, random() * Math.PI * 2, index % 4 === 0 ? 9 + random() * 1.6 : 19 + random() * 16);
    for (let index = 0; index < 110; index += 1) {
      const shade = index % 2 ? color.grassDark : color.hill;
      const tuft = shop.group(
        0,
        0,
        0,
        [-1, 0, 1].map((lean) =>
          world
            .addCone(lean * 0.05, 0.08, 0, 0.022, 0.2 - Math.abs(lean) * 0.05, undefined, undefined, 5)
            .setRotation(0, 0, -lean * 0.45)
            .setTint(shade)
            .setCastShadow(false),
        ),
      );
      stand(tuft, spot(index), 0, random() * Math.PI);
    }
    const petals = [color.rose, color.cream, color.highlight, color.plum];
    for (let index = 0; index < 60; index += 1) {
      const flower = shop.group(0, 0, 0, [
        shop.rod(color.leaf, 0, 0.12, 0, 0.014, 0.24),
        ...[0, 1, 2, 3, 4].map((petal) => {
          const turn = (petal / 5) * Math.PI * 2;
          return shop.ball(petals[index % 4]!, Math.cos(turn) * 0.065, 0.25, Math.sin(turn) * 0.065, 0.05, 0.025);
        }),
        shop.ball(index % 4 === 2 ? color.cherry : color.highlight, 0, 0.265, 0, 0.035, 0.028),
      ]);
      flower.setScale(0.9 + random() * 0.5);
      stand(flower, spot(index), 0, random() * 6);
    }
    for (let index = 0; index < 16; index += 1) {
      const size = 0.45 + random() * 0.4;
      const bush = shop.group(0, 0, 0, [
        shop.ball(color.leaf, 0, size * 0.5, 0, size, size * 0.8),
        shop.ball(color.grassDark, size * 0.8, size * 0.35, 0.1, size * 0.7, size * 0.6),
        shop.ball(color.leaf, -size * 0.75, size * 0.35, -0.1, size * 0.72, size * 0.58),
      ]);
      stand(bush, ahead(MIDDLE, 0.9 + index * 0.35, 19.6 + random() * 1.5), 0, random() * 6);
    }
  }

  private makeTree(place: Place, size: number, index: number): Mesh {
    const { shop } = this;
    const [light, dark] = index % 3 === 0 ? [color.grassDark, color.leaf] : [color.leaf, color.hill];
    const puffs = [
      [0, 3.2, 0, 1.15],
      [-0.85, 2.55, 0.2, 0.85],
      [0.85, 2.5, -0.1, 0.9],
      [0.1, 2.45, -0.75, 0.85],
      [-0.1, 2.5, 0.8, 0.8],
      [0.35, 3.85, 0.1, 0.75],
      [-0.5, 3.5, -0.4, 0.75],
    ] as const;
    const tree = shop.group(0, 0, 0, [
      shop.turned(color.bark, 'trunk', [
        [0.42, 0],
        [0.25, 0.25],
        [0.19, 0.9],
        [0.18, 1.7],
        [0.28, 2.5],
      ]),
      ...puffs.map(([x, y, z, radius], puff) =>
        shop.ball(puff % 3 === 1 ? dark! : light!, x, y, z, radius, radius * 0.92),
      ),
    ]);
    tree.setScale(size);
    stand(tree, place, 0, index);
    return tree;
  }

  private raiseHills(): void {
    const random = scatter(8);
    for (let index = 0; index < 18; index += 1) {
      const place = ahead(MIDDLE, (index / 18) * Math.PI * 2, 78 + random() * 14);
      const hill = this.shop.ball(index % 2 ? color.hill : color.leaf, 0, 0, 0, 19 + random() * 8, 7 + random() * 9);
      stand(hill, place, -1);
      hill.setCastShadow(false);
    }
  }

  private hangClouds(): Mesh {
    const { shop } = this;
    const random = scatter(21);
    const sky = shop.group(0, 0, 0);
    for (let index = 0; index < 13; index += 1) {
      const puffs = [-1.6, -0.7, 0.3, 1.2, 2].map((x, puff) => {
        const size = 3.4 - Math.abs(x) * 0.8 + random();
        return shop.ball(color.cream, x * 3, puff % 2, random() * 2, size, size * 0.62);
      });
      const cloud = shop.group(0, 0, 0, puffs);
      for (const puff of puffs) puff.setLighting(false).setAlpha(1).setCastShadow(false);
      stand(
        cloud,
        ahead(MIDDLE, (index / 13) * Math.PI * 2 + random() * 0.3, 88),
        27 + random() * 17,
        (index / 13) * Math.PI * 2,
      );
      sky.add(cloud);
    }
    return sky;
  }

  /** The van that brought the monkey, with a monkey's face on its side. */
  private parkVan(): void {
    const { shop } = this;
    const side = -1.02;
    const van = shop.group(0, 0, 0, [
      shop.block(color.van, -0.5, 1.45, 0, [3.9, 2.1, 1.9], 0.3).setReflection(0.15),
      shop.block(color.van, 1.7, 1.05, 0, [1.5, 1.3, 1.86], 0.35).setReflection(0.15),
      shop.block(color.panel, 0.2, 0.78, 0, [4.96, 0.16, 1.98], 0.06),
      shop.block(color.glass, 1.75, 1.35, 0, [0.95, 0.5, 1.92], 0.12).setReflection(0.4),
      shop.block(color.vanDark, 0.1, 0.42, 0, [4.7, 0.3, 1.7], 0.1),
      ...[-0.7, 0.7].map((z) => shop.ball(color.highlight, 2.42, 0.95, z, 0.14)),
      shop.ball(color.fur, -1.25, 1.75, side, 0.24, 0.24, 0.08),
      shop.ball(color.fur, -0.15, 1.75, side, 0.24, 0.24, 0.08),
      shop.ball(color.fur, -0.7, 1.7, side, 0.55, 0.55, 0.12),
      shop.ball(color.furLight, -0.7, 1.52, side - 0.07, 0.42, 0.27, 0.09),
      ...[-0.86, -0.54].flatMap((x) => [
        shop.ball(color.furLight, x, 1.8, side - 0.07, 0.19, 0.22, 0.07),
        shop.ball(color.ink, x, 1.79, side - 0.13, 0.07, 0.09, 0.03),
      ]),
      shop
        .tube(color.ink, 'van smile', arc(0, 0, 0.2, -Math.PI + 0.3, -0.3), 0.03)
        .setPosition(-0.7, 1.55, side - 0.15),
      ...[-1.6, 1.6].flatMap((x) =>
        [-0.9, 0.9].flatMap((z) => [
          shop.rod(color.ink, x, 0.4, z, 0.42, 0.3).setRotation(Math.PI / 2, 0, 0),
          shop.rod(color.bar, x, 0.4, z * 1.17, 0.2, 0.04).setRotation(Math.PI / 2, 0, 0),
        ]),
      ),
    ]);
    // Its painted side looks at the cage.
    stand(van, ahead(MIDDLE, 0.42, 21), 0, 0.42 + Math.PI);
  }
}

/** Some computers draw with their main chip, which is far too slow for the full picture. */
function hasNoGraphicsChip(renderer: Phaser.Scene['renderer']): boolean {
  if (!('gl' in renderer)) return false;
  const { gl } = renderer;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return info !== null && /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)));
}
