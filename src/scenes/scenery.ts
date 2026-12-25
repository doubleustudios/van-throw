import Phaser from 'phaser';
import { RULES } from '../logic/throw.ts';
import {
  ahead,
  edgeAt,
  project,
  projectLine,
  toCircle,
  toSquare,
  turnBetween,
  VIEW,
  type Eyes,
  type Place,
} from '../logic/view.ts';
import { color } from './drawings.ts';

type Pen = Phaser.GameObjects.Graphics;

const MIDDLE: Place = { x: 0, z: 0 };
const { half } = RULES.cage;
const CORNERS: readonly Place[] = [
  { x: -half, z: -half },
  { x: -half, z: half },
  { x: half, z: half },
  { x: half, z: -half },
];
const BAR = { every: 1.25, wide: 0.07, tall: 3.3, rail: 0.14 } as const;
/** Bars around all four sides, evenly apart. */
const BARS: readonly Place[] = CORNERS.flatMap((from, side) => {
  const to = CORNERS[(side + 1) % 4]!;
  const count = Math.round((half * 2) / BAR.every);
  return Array.from({ length: count }, (_, index) => ({
    x: from.x + ((to.x - from.x) * index) / count,
    z: from.z + ((to.z - from.z) * index) / count,
  }));
});

/** Straw on the floor and flowers on the grass. They show how fast you run. */
const STRAW: readonly Place[] = Array.from({ length: 60 }, (_, index) => ({
  x: (((index * 0.618) % 1) * 2 - 1) * (half - 0.4),
  z: (((index * 0.367 + 0.2) % 1) * 2 - 1) * (half - 0.4),
}));
const FLOWERS: readonly Place[] = Array.from({ length: 50 }, (_, index) =>
  ahead(MIDDLE, index * 2.4, index % 5 === 0 ? 10.4 : 19 + ((index * 0.618) % 1) * 7),
);

/** The sky, the hills and the clouds, which are too far away to come closer. */
export function drawSky(pen: Pen, { heading }: Eyes): void {
  pen.clear();
  pen.fillStyle(color.air);
  pen.fillRect(0, 0, VIEW.width, VIEW.horizon);
  const across = (index: number, count: number, draw: (x: number) => void) => {
    const turn = turnBetween(heading, (index / count) * Math.PI * 2);
    if (Math.abs(turn) < 1) draw(VIEW.width / 2 + Math.tan(turn) * VIEW.focal);
  };
  pen.fillStyle(color.panel, 0.9);
  for (let cloud = 0; cloud < 7; cloud += 1) {
    across(cloud + (cloud % 2) * 0.3, 7, (x) => {
      const y = 150 + (cloud % 3) * 32;
      pen.fillEllipse(x, y, 190, 46);
      pen.fillCircle(x - 34, y - 18, 34);
      pen.fillCircle(x + 26, y - 26, 42);
    });
  }
  pen.fillStyle(color.hill);
  for (let hill = 0; hill < 16; hill += 1) {
    across(hill, 16, (x) => {
      const tall = 70 + ((hill * 7) % 5) * 13;
      pen.fillEllipse(x, VIEW.horizon, 400 + tall * 2, tall * 2);
    });
  }
}

/** The round path the people walk on, and the square floor of the cage. */
export function drawGround(pen: Pen, eyes: Eyes): void {
  pen.clear();
  const columns = Array.from({ length: 33 }, (_, index) => index * 40);
  // The corners of the floor are exact, wherever they come between columns.
  const xs = [...columns, ...CORNERS.map((corner) => project(eyes, corner)?.x ?? -1)]
    .filter((x) => x >= 0 && x <= VIEW.width)
    .sort((one, two) => one - two);
  const edge = (to: Parameters<typeof edgeAt>[1]) => xs.map((x) => new Phaser.Math.Vector2(x, edgeAt(eyes, to, x)));
  // Behind the hills' feet, which reach below the horizon.
  pen.fillStyle(color.grass);
  pen.fillRect(0, VIEW.horizon, VIEW.width, 130);
  pen.fillStyle(color.path);
  pen.fillPoints([...edge(toCircle(18.4)), ...edge(toCircle(10.9)).reverse()], true);
  pen.fillStyle(color.floor);
  pen.fillPoints(
    [
      ...edge(toSquare(half)),
      new Phaser.Math.Vector2(VIEW.width, VIEW.height),
      new Phaser.Math.Vector2(0, VIEW.height),
    ],
    true,
  );
  STRAW.forEach((place, index) => {
    const spot = project(eyes, place);
    if (!spot || spot.y > VIEW.height + 20) return;
    pen.fillStyle(index % 3 === 0 ? color.crust : color.straw);
    pen.fillEllipse(spot.x, spot.y, spot.scale * 0.34, spot.scale * 0.05);
  });
  FLOWERS.forEach((place, index) => {
    const spot = project(eyes, place);
    if (!spot) return;
    pen.fillStyle(color.grassDark);
    pen.fillEllipse(spot.x, spot.y, spot.scale * 0.5, spot.scale * 0.1);
    pen.fillStyle([color.rose, color.panel, color.highlight][index % 3]!);
    pen.fillCircle(spot.x, spot.y - spot.scale * 0.12, spot.scale * 0.1);
  });
}

export function drawBars(pen: Pen, eyes: Eyes): void {
  pen.clear();
  pen.fillStyle(color.bar);
  for (const place of BARS) {
    const foot = project(eyes, place);
    const top = project(eyes, place, BAR.tall);
    if (!foot || !top || foot.x < -60 || foot.x > VIEW.width + 60) continue;
    const wide = Math.max(3, foot.scale * BAR.wide);
    pen.fillRect(foot.x - wide / 2, top.y, wide, foot.y - top.y);
  }
  pen.fillStyle(color.vanDark);
  CORNERS.forEach((from, side) => {
    const to = CORNERS[(side + 1) % 4]!;
    for (const height of [0, BAR.tall]) {
      const low = projectLine(eyes, from, to, height);
      const high = projectLine(eyes, from, to, height + BAR.rail);
      if (!low || !high) continue;
      const points = [low[0], low[1], high[1], high[0]].map(({ x, y }) => new Phaser.Math.Vector2(x, y));
      pen.fillPoints(points, true);
    }
  });
}

/** Trees and the van, standing around the park. */
export const LANDMARKS: readonly (Place & { readonly kind: 'tree' | 'van' })[] = [
  { kind: 'van', ...ahead(MIDDLE, 0.42, 20.5) },
  ...Array.from({ length: 22 }, (_, index) => ({
    kind: 'tree' as const,
    ...ahead(MIDDLE, 0.75 + (index / 22) * (Math.PI * 2 - 0.66), 21 + ((index * 0.618) % 1) * 9),
  })),
];
