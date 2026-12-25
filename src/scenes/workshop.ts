import Phaser from 'phaser';
import { nextRandom } from '../kit/random.ts';
import { toPhaserColor } from '../kit/theme-css.ts';
import type { Place } from '../logic/view.ts';
import { theme } from '../theme.ts';

export type World = Phaser.GameObjects.World3D;
export type Mesh = Phaser.GameObjects.Mesh3D;
type Point = readonly [x: number, y: number];

type ColorName = keyof typeof theme.colors;
export const color = Object.fromEntries(
  Object.entries(theme.colors).map(([name, value]) => [name, toPhaserColor(value)]),
) as Record<ColorName, number>;

/** Stands a model on a place in the park, facing a heading. In 3D, forward is -z. */
export function stand(model: Mesh, place: Place, height = 0, heading = 0): void {
  model.setPosition(place.x, height, -place.z);
  model.rotationY = -heading;
}

/** Part of the way from one number to another, the same at any frame rate. */
export const ease = (from: number, to: number, ms: number, quickness = 12) =>
  from + (to - from) * (1 - Math.exp((-quickness * ms) / 1000));

/**
 * Makes the parts that models are built from. Each shape is made once for a
 * world, however many models use it, which keeps drawing fast.
 */
export class Workshop {
  private made = new Set<string>();

  constructor(readonly world: World) {}

  /** Parts that move together, around 0, 0, 0 of the group. */
  group(x: number, y: number, z: number, parts: Mesh[] = []): Mesh {
    return this.world.addContainer(x, y, z, parts);
  }

  ball(shade: number, x: number, y: number, z: number, wide: number, tall = wide, deep = wide): Mesh {
    const radius = 0.5;
    // Small things need fewer sides to look round.
    const sides = Math.max(wide, tall, deep) < 0.07 ? 8 : 14;
    return this.world
      .addSphere(x, y, z, radius, undefined, undefined, sides)
      .setScale(wide / radius, tall / radius, deep / radius)
      .setTint(shade);
  }

  /** An upright tube. Turn it to lay it down. */
  rod(shade: number, x: number, y: number, z: number, radius: number, length: number): Mesh {
    return this.world.addCylinder(x, y, z, radius, length, undefined, undefined, 14).setTint(shade);
  }

  /** A box with rounded corners, seen from the front. */
  block(shade: number, x: number, y: number, z: number, [wide, tall, deep]: readonly number[], round = 0.04): Mesh {
    const key = `block ${wide} ${tall} ${deep} ${round}`;
    this.once(key, () => {
      const points: number[] = [];
      for (const [side, up, turn] of [
        [1, 1, 0],
        [-1, 1, 1],
        [-1, -1, 2],
        [1, -1, 3],
      ] as const) {
        for (let step = 0; step <= 4; step += 1) {
          const angle = ((turn + step / 4) * Math.PI) / 2;
          points.push(
            side * (wide! / 2 - round) + Math.cos(angle) * round,
            up * (tall! / 2 - round) + Math.sin(angle) * round,
          );
        }
      }
      this.world.createExtrude(key, points, deep);
    });
    return this.world.addMesh(x, y, z, key).setTint(shade);
  }

  /** A flat outline given some depth. */
  cut(shade: number, name: string, points: readonly Point[], depth: number): Mesh {
    const key = `cut ${name}`;
    this.once(key, () => this.world.createExtrude(key, points.flat(), depth));
    return this.world.addMesh(0, 0, 0, key).setTint(shade);
  }

  /** An outline turned all the way around, as a potter does. */
  turned(shade: number, name: string, points: readonly Point[], sides = 18): Mesh {
    const key = `turned ${name}`;
    this.once(key, () => this.world.createLathe(key, points.flat(), sides));
    return this.world.addMesh(0, 0, 0, key).setTint(shade);
  }

  /** A soft sausage along a path, with round ends. Its thickness can change on the way. */
  tube(shade: number, name: string, path: readonly Point[], radius: number | readonly number[]): Mesh {
    const key = `tube ${name}`;
    this.once(key, () => {
      const { vertices, uvs, indices, normals } = tubeShape(path, radius);
      this.world.createGeometry(key, vertices, uvs, indices, normals);
    });
    return this.world.addMesh(0, 0, 0, key).setTint(shade);
  }

  /** Flat ground between two circles, with the texture laid straight across it. */
  ring(name: string, inner: number, outer: number, texture: string, metresAcross: number): Mesh {
    const key = `ring ${name}`;
    this.once(key, () => {
      const [vertices, uvs, indices, normals]: number[][] = [[], [], [], []];
      const sides = 72;
      for (let side = 0; side <= sides; side += 1) {
        const angle = (side / sides) * Math.PI * 2;
        for (const radius of [inner, outer]) {
          const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
          vertices!.push(x, 0, z);
          uvs!.push(x / (outer * 2) + 0.5, z / (outer * 2) + 0.5);
          normals!.push(0, 1, 0);
        }
        if (side < sides) {
          const at = side * 2;
          indices!.push(at, at + 2, at + 1, at + 1, at + 2, at + 3);
        }
      }
      this.world.createGeometry(key, vertices!, uvs!, indices!, normals!);
    });
    return this.world.addMesh(0, 0, 0, key, texture).setTextureRepeat((outer * 2) / metresAcross);
  }

  private once(key: string, make: () => void): void {
    if (this.made.has(key)) return;
    this.made.add(key);
    make();
  }
}

/** Points along part of a circle, for a tube to follow. Angles are in radians. */
export const arc = (x: number, y: number, radius: number, from: number, to: number, steps = 8): Point[] =>
  Array.from({ length: steps + 1 }, (_, step) => {
    const angle = from + ((to - from) * step) / steps;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

function tubeShape(path: readonly Point[], radius: number | readonly number[]) {
  const sides = 12;
  const thick = (index: number) => (typeof radius === 'number' ? radius : radius[index]!);
  const way = (index: number): Point => {
    const [from, to] = [path[Math.max(0, index - 1)]!, path[Math.min(path.length - 1, index + 1)]!];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  };
  // Each ring is a middle, a direction, how wide it is, and how much it faces along the path.
  const rings: { at: Point; way: Point; wide: number; along: number }[] = [];
  const cap = (index: number, end: -1 | 1) => {
    for (let step = 0; step <= 4; step += 1) {
      const angle = ((end < 0 ? 4 - step : step) / 4) * (Math.PI / 2);
      const [x, y] = path[index]!;
      const [dx, dy] = way(index);
      const push = end * Math.sin(angle) * thick(index);
      const wide = Math.max(0.0001, Math.cos(angle) * thick(index));
      rings.push({
        at: [x + dx * push, y + dy * push],
        way: [dx, dy],
        wide,
        along: end * Math.sin(angle),
      });
    }
  };
  cap(0, -1);
  for (let index = 1; index < path.length - 1; index += 1) {
    rings.push({
      at: path[index]!,
      way: way(index),
      wide: thick(index),
      along: 0,
    });
  }
  cap(path.length - 1, 1);

  const [vertices, uvs, indices, normals]: number[][] = [[], [], [], []];
  rings.forEach(({ at: [x, y], way: [dx, dy], wide, along }, ring) => {
    const out = Math.sqrt(1 - along ** 2);
    for (let side = 0; side <= sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      vertices!.push(x - dy * cos * wide, y + dx * cos * wide, sin * wide);
      normals!.push(-dy * cos * out + dx * along, dx * cos * out + dy * along, sin * out);
      uvs!.push(side / sides, ring / (rings.length - 1));
      if (side === sides || ring === rings.length - 1) continue;
      const here = ring * (sides + 1) + side;
      const next = here + sides + 1;
      indices!.push(here, here + 1, next, next, here + 1, next + 1);
    }
  });
  return {
    vertices: vertices!,
    uvs: uvs!,
    indices: indices!,
    normals: normals!,
  };
}

/** Numbers that look random and are the same every time. */
export function scatter(seed: number): () => number {
  let next = seed;
  return () => {
    const rolled = nextRandom(next);
    next = rolled.seed;
    return rolled.value;
  };
}

/** Paints the few textures the park needs, the first time the scene starts. */
export function paintTextures(textures: Phaser.Textures.TextureManager): void {
  const paint = (key: string, wide: number, tall: number, draw: (pen: CanvasRenderingContext2D) => void) => {
    if (textures.exists(key)) return;
    const texture = textures.createCanvas(key, wide, tall)!;
    draw(texture.getContext());
    texture.refresh();
  };
  const { colors } = theme;
  /** Little strokes all over, which wrap around so the texture has no seams. */
  const strokes = (pen: CanvasRenderingContext2D, size: number, { count, length, wide, shades, upright }: Strokes) => {
    const random = scatter(count);
    pen.lineCap = 'round';
    for (let stroke = 0; stroke < count; stroke += 1) {
      const [x, y] = [random() * size, random() * size];
      const angle = upright ? Math.PI / 2 + (random() - 0.5) * 0.7 : random() * Math.PI;
      const [dx, dy] = [Math.cos(angle) * length, Math.sin(angle) * length];
      pen.strokeStyle = shades[stroke % shades.length]!;
      pen.lineWidth = wide;
      pen.globalAlpha = 0.16 + random() * 0.3;
      for (const [left, up] of [
        [0, 0],
        [size, 0],
        [0, size],
        [size, size],
      ] as const) {
        pen.beginPath();
        pen.moveTo(x - left, y - up);
        pen.lineTo(x - left + dx, y - up + dy);
        pen.stroke();
      }
    }
    pen.globalAlpha = 1;
  };
  const surface = (key: string, base: string, look: Strokes) =>
    paint(key, 256, 256, (pen) => {
      pen.fillStyle = base;
      pen.fillRect(0, 0, 256, 256);
      strokes(pen, 256, look);
    });

  surface('grass', colors.grass, {
    count: 900,
    length: 12,
    wide: 2.4,
    shades: [colors.grassDark, colors.straw, colors.leaf],
    upright: true,
  });
  surface('path', colors.path, {
    count: 260,
    length: 3,
    wide: 5,
    shades: [colors.straw, colors.floor, colors.panel],
  });
  surface('floor', colors.floor, {
    count: 420,
    length: 30,
    wide: 3,
    shades: [colors.straw, colors.crust, colors.panel],
  });
  surface('fur', colors.fur, {
    count: 1100,
    length: 20,
    wide: 1.8,
    shades: [colors.ink, colors.crust, colors.bark],
    upright: true,
  });
  paint('sky', 64, 512, (pen) => {
    const fade = pen.createLinearGradient(0, 0, 0, 512);
    fade.addColorStop(0, colors.skyTop);
    fade.addColorStop(0.36, colors.air);
    fade.addColorStop(0.5, colors.haze);
    fade.addColorStop(1, colors.haze);
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 64, 512);
  });
  paint('drop', 64, 64, (pen) => {
    pen.fillStyle = colors.cream;
    pen.beginPath();
    pen.arc(32, 32, 28, 0, Math.PI * 2);
    pen.fill();
  });
  paint('splat', 128, 128, (pen) => {
    const random = scatter(5);
    pen.fillStyle = colors.cream;
    pen.beginPath();
    pen.arc(64, 64, 32, 0, Math.PI * 2);
    pen.fill();
    for (let blob = 0; blob < 13; blob += 1) {
      const angle = (blob / 13) * Math.PI * 2;
      const away = 30 + random() * 22;
      pen.beginPath();
      pen.arc(64 + Math.cos(angle) * away, 64 + Math.sin(angle) * away, 5 + random() * 7, 0, Math.PI * 2);
      pen.fill();
    }
  });
}

interface Strokes {
  count: number;
  length: number;
  wide: number;
  shades: readonly string[];
  upright?: boolean;
}
