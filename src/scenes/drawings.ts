import type Phaser from 'phaser';
import { toPhaserColor } from '../kit/theme-css.ts';
import { RULES, type ItemKind, type Walker } from '../logic/throw.ts';
import { theme } from '../theme.ts';

/**
 * The pictures in the park, drawn with shapes. Each one is drawn around 0, 0
 * unless it says otherwise.
 */
type Pen = Phaser.GameObjects.Graphics;

type ColorName = keyof typeof theme.colors;
export const color = Object.fromEntries(
  Object.entries(theme.colors).map(([name, value]) => [name, toPhaserColor(value)]),
) as Record<ColorName, number>;

/** The colour of the drops that fly when something lands. */
export const splashColor: Record<ItemKind, number> = {
  sock: color.rose,
  jelly: color.jelly,
  pie: color.cream,
  balloon: color.water,
};

export function drawItem(pen: Pen, kind: ItemKind): void {
  pen.clear();
  if (kind === 'sock') {
    drawSock(pen);
  } else if (kind === 'jelly') {
    // A wobbly dome on a plate.
    pen.fillStyle(color.ink);
    pen.fillEllipse(0, 18, 68, 15);
    pen.fillRoundedRect(-26, -24, 52, 42, { tl: 24, tr: 24, bl: 6, br: 6 });
    pen.fillStyle(color.cream);
    pen.fillEllipse(0, 18, 61, 9);
    pen.fillStyle(color.jelly);
    pen.fillRoundedRect(-22.5, -20.5, 45, 35, { tl: 21, tr: 21, bl: 4, br: 4 });
    pen.fillStyle(color.panel, 0.75);
    pen.fillEllipse(-10, -7, 8, 14);
  } else if (kind === 'pie') {
    pen.fillStyle(color.ink);
    pen.fillEllipse(0, 11, 66, 25);
    pen.fillStyle(color.crust);
    pen.fillEllipse(0, 11, 59, 18);
    pen.fillStyle(color.ink);
    for (const [x, y, radius] of CREAM) pen.fillCircle(x, y, radius + 3);
    pen.fillStyle(color.cream);
    for (const [x, y, radius] of CREAM) pen.fillCircle(x, y, radius);
    pen.fillStyle(color.cherry);
    pen.fillCircle(0, -22, 7);
  } else {
    pen.fillStyle(color.ink);
    pen.fillCircle(0, 2, 25);
    pen.fillTriangle(-9, -30, 9, -30, 0, -16);
    pen.fillStyle(color.water);
    pen.fillCircle(0, 2, 21.5);
    pen.fillTriangle(-5, -27, 5, -27, 0, -17);
    pen.fillStyle(color.panel, 0.7);
    pen.fillEllipse(-8, -5, 9, 13);
  }
}

/** A stripy sock, hanging down with its toe to the right. */
function drawSock(pen: Pen): void {
  for (const [shade, edge] of [
    [color.ink, 3.5],
    [color.cream, 0],
  ] as const) {
    pen.fillStyle(shade);
    pen.fillRoundedRect(-17 - edge, -26 - edge, 24 + edge * 2, 46 + edge * 2, 9);
    pen.fillRoundedRect(-17 - edge, 0 - edge, 43 + edge * 2, 22 + edge * 2, 11);
  }
  pen.fillStyle(color.rose);
  pen.fillRect(-17, -17, 24, 7);
  pen.fillRect(-17, -4, 24, 7);
  pen.fillRoundedRect(12, 0, 14, 22, { tl: 2, tr: 11, bl: 2, br: 11 });
}

const CREAM = [
  [-17, 2, 11],
  [17, 2, 11],
  [0, -4, 15],
] as const;

interface Look {
  skin: ColorName;
  hair: ColorName;
  top: ColorName;
  head: 'cap' | 'bun' | 'bobble' | 'curls' | 'sunhat' | 'spikes';
}

const LOOK: readonly Look[] = [
  { skin: 'skinLight', hair: 'cherry', top: 'sky', head: 'cap' },
  { skin: 'skinDark', hair: 'ink', top: 'rose', head: 'bun' },
  { skin: 'skinMid', hair: 'plum', top: 'highlight', head: 'bobble' },
  { skin: 'skinDark', hair: 'ink', top: 'leaf', head: 'curls' },
  { skin: 'skinLight', hair: 'straw', top: 'plum', head: 'sunhat' },
  { skin: 'skinMid', hair: 'ink', top: 'cherry', head: 'spikes' },
];

/** A little person: strolling, or giggling with something splatted on them. */
export function drawWalker(pen: Pen, { look, fancy, splat, speed }: Walker): void {
  const { skin, hair, top, head } = LOOK[look % LOOK.length]!;
  const facing = Math.sign(speed) || 1;
  pen.clear();

  pen.fillStyle(color.ink, 0.18);
  pen.fillEllipse(0, 56, 66, 14);
  // Legs and shoes.
  pen.fillStyle(color.ink);
  pen.fillRoundedRect(-16, 36, 12, 18, 4);
  pen.fillRoundedRect(4, 36, 12, 18, 4);
  pen.fillEllipse(-10 + facing * 3, 54, 20, 10);
  pen.fillEllipse(10 + facing * 3, 54, 20, 10);
  // Arms go up when giggling.
  pen.lineStyle(10, color[skin]);
  pen.lineBetween(-22, 12, splat ? -40 : -31, splat ? -12 : 30);
  pen.lineBetween(22, 12, splat ? 40 : 31, splat ? -12 : 30);
  // Body.
  pen.fillStyle(color.ink);
  pen.fillRoundedRect(-28, -6, 56, 48, 18);
  pen.fillStyle(fancy ? color.plum : color[top]);
  pen.fillRoundedRect(-25, -3, 50, 42, 15);
  if (fancy) {
    pen.fillStyle(color.highlight);
    pen.fillTriangle(-14, 2, -14, 16, 0, 9);
    pen.fillTriangle(14, 2, 14, 16, 0, 9);
    pen.fillCircle(0, 24, 4);
    pen.fillCircle(0, 34, 4);
  }

  if (!fancy) drawHairBehind(pen, head, color[hair]);
  pen.fillStyle(color.ink);
  pen.fillCircle(0, -28, 29);
  pen.fillStyle(color[skin]);
  pen.fillCircle(0, -28, 26);
  if (fancy) drawTopHat(pen);
  else drawHat(pen, head, color[hair], facing);

  if (splat) drawSplat(pen, splat);
  drawFace(pen, facing, splat !== null);
}

function drawFace(pen: Pen, facing: number, giggling: boolean): void {
  if (!giggling) {
    pen.fillStyle(color.ink);
    pen.fillCircle(facing * 8 - 8, -28, 3.6);
    pen.fillCircle(facing * 8 + 8, -28, 3.6);
    pen.lineStyle(3, color.ink);
    pen.beginPath();
    pen.arc(facing * 8, -20, 7, 0.3, Math.PI - 0.3);
    pen.strokePath();
    return;
  }
  // Eyes squeezed shut and a big open laugh.
  pen.lineStyle(4, color.ink);
  for (const x of [-10, 10]) {
    pen.beginPath();
    pen.arc(x, -27, 6, Math.PI + 0.2, -0.2);
    pen.strokePath();
  }
  pen.fillStyle(color.ink);
  pen.slice(0, -21, 13, 0, Math.PI);
  pen.fillPath();
  pen.fillStyle(color.cherry);
  pen.fillEllipse(0, -12, 12, 6);
}

function drawHairBehind(pen: Pen, head: Look['head'], hair: number): void {
  pen.fillStyle(hair);
  if (head === 'bun') pen.fillCircle(0, -62, 13);
  if (head === 'curls') {
    for (let turn = 0; turn <= 8; turn += 1) {
      const angle = Math.PI + (turn / 8) * Math.PI;
      pen.fillCircle(Math.cos(angle) * 27, -32 + Math.sin(angle) * 27, 12);
    }
  }
  if (head === 'spikes') {
    for (let spike = -2; spike <= 2; spike += 1) {
      pen.fillTriangle(spike * 11 - 11, -44, spike * 11 + 11, -44, spike * 14, -72 + Math.abs(spike) * 6);
    }
  }
}

function drawHat(pen: Pen, head: Look['head'], hair: number, facing: number): void {
  pen.fillStyle(hair);
  if (head !== 'sunhat') {
    pen.slice(0, -34, 27, Math.PI, 0);
    pen.fillPath();
  }
  if (head === 'cap') pen.fillRoundedRect(facing > 0 ? 0 : -40, -40, 40, 8, 4);
  if (head === 'bobble') {
    pen.fillStyle(color.cream);
    pen.fillRoundedRect(-29, -42, 58, 11, 5);
    pen.fillCircle(0, -64, 9);
  }
  if (head === 'sunhat') {
    pen.fillEllipse(0, -42, 84, 16);
    pen.slice(0, -42, 24, Math.PI, 0);
    pen.fillPath();
    pen.fillStyle(color.rose);
    pen.fillRect(-23, -49, 46, 7);
  }
}

function drawTopHat(pen: Pen): void {
  pen.fillStyle(color.ink);
  pen.fillRoundedRect(-36, -52, 72, 10, 5);
  pen.fillRoundedRect(-23, -90, 46, 42, 5);
  pen.fillStyle(color.highlight);
  pen.fillRect(-23, -62, 46, 9);
}

function drawSplat(pen: Pen, splat: ItemKind): void {
  if (splat === 'sock') {
    // Worn as a hat.
    pen.save();
    pen.translateCanvas(2, -62);
    drawSock(pen);
    pen.restore();
    return;
  }
  const paint = splashColor[splat];
  pen.fillStyle(paint);
  if (splat === 'pie') {
    // Cream all over the face, which the laugh is drawn on top of.
    for (let turn = 0; turn < 9; turn += 1) {
      const angle = (turn / 9) * Math.PI * 2;
      pen.fillCircle(Math.cos(angle) * 19, -26 + Math.sin(angle) * 17, 11);
    }
    pen.fillCircle(0, -26, 20);
    pen.fillCircle(-22, 4, 7);
    return;
  }
  pen.fillEllipse(0, -52, 52, 20);
  for (const [x, length] of [
    [-20, 26],
    [-7, 13],
    [8, 17],
    [21, 30],
  ] as const) {
    pen.fillRoundedRect(x - 5, -54, 10, length, 5);
  }
  if (splat === 'balloon') {
    pen.fillStyle(paint, 0.75);
    pen.fillEllipse(0, 58, 88, 16);
  }
}

/** The monkey, with its feet 60 below the middle. */
export function drawMonkey(pen: Pen, armsUp: boolean): void {
  pen.clear();
  // Tail.
  pen.lineStyle(9, color.fur);
  pen.beginPath();
  pen.arc(-48, 26, 20, 0.4, Math.PI * 1.45);
  pen.strokePath();
  pen.lineBetween(-30, 34, -14, 42);
  // Arms: up to hold something, or down by the sides.
  const hand = armsUp ? { x: 27, y: -88 } : { x: 45, y: 30 };
  pen.lineStyle(14, color.fur);
  for (const side of [-1, 1]) {
    const elbow = { x: side * 45, y: armsUp ? -28 : 8 };
    pen.lineBetween(side * 26, 0, elbow.x, elbow.y);
    pen.lineBetween(elbow.x, elbow.y, side * hand.x, hand.y);
    pen.fillStyle(color.fur);
    pen.fillCircle(elbow.x, elbow.y, 7);
    pen.fillStyle(color.furLight);
    pen.fillCircle(side * hand.x, hand.y, 9);
  }
  // Legs, body and waistcoat.
  pen.fillStyle(color.fur);
  pen.fillEllipse(-20, 52, 34, 18);
  pen.fillEllipse(20, 52, 34, 18);
  pen.fillRoundedRect(-33, -14, 66, 68, 28);
  pen.fillStyle(color.primary);
  pen.fillRoundedRect(-33, -10, 66, 50, 20);
  pen.fillStyle(color.furLight);
  pen.fillEllipse(0, 18, 22, 50);
  // Head.
  pen.fillStyle(color.fur);
  pen.fillCircle(-38, -44, 15);
  pen.fillCircle(38, -44, 15);
  pen.fillCircle(0, -46, 36);
  pen.fillTriangle(-9, -78, 9, -78, 4, -92);
  pen.fillStyle(color.furLight);
  pen.fillCircle(-38, -44, 8);
  pen.fillCircle(38, -44, 8);
  pen.fillCircle(-11, -50, 16);
  pen.fillCircle(11, -50, 16);
  pen.fillEllipse(0, -31, 56, 32);
  pen.fillStyle(color.ink);
  pen.fillCircle(-11, -49, 5);
  pen.fillCircle(11, -49, 5);
  pen.slice(0, -33, 16, 0.1, Math.PI - 0.1);
  pen.fillPath();
}

/** Everything behind the people. Drawn in place. */
export function drawPark(pen: Pen): void {
  // Tufts of grass in fixed places, so the park is the same every time.
  pen.fillStyle(color.grassDark);
  for (let index = 0; index < 40; index += 1) {
    const x = (index * 397) % RULES.width;
    const y = 120 + ((index * 233) % 330);
    pen.fillTriangle(x - 9, y, x - 3, y, x - 8, y - 13);
    pen.fillTriangle(x - 3, y, x + 4, y, x + 1, y - 17);
    pen.fillTriangle(x + 3, y, x + 9, y, x + 10, y - 12);
  }
  for (const { y, scale } of RULES.lanes) {
    pen.fillStyle(color.path);
    pen.fillRect(0, y + 30 * scale, RULES.width, 42 * scale);
  }
  pen.fillStyle(color.leaf);
  pen.fillRect(0, 0, RULES.width, 84);
  for (let x = 20; x < RULES.width + 40; x += 62) pen.fillCircle(x, 82 + ((x * 7) % 5) * 3, 38);
}

/** The cage on the back of the van. Drawn in place, behind the monkey. */
export function drawVan(pen: Pen): void {
  const { cageTop } = RULES;
  const floor = 652;
  pen.fillStyle(color.ink, 0.2);
  pen.fillEllipse(640, 706, 1260, 30);
  // Inside the cage.
  pen.fillStyle(color.ink, 0.32);
  pen.fillRect(36, cageTop, 968, floor - cageTop);
  pen.fillStyle(color.bar);
  for (let x = 44; x <= 992; x += 79) pen.fillRoundedRect(x - 5, cageTop, 10, floor - cageTop, 4);
  pen.fillStyle(color.vanDark);
  pen.fillRoundedRect(24, cageTop - 4, 992, 20, 10);
  // Straw to stand on.
  pen.fillStyle(color.straw);
  pen.fillRoundedRect(36, floor - 14, 968, 20, 10);
  // The cab, facing right.
  pen.fillStyle(color.van);
  pen.fillRoundedRect(1004, cageTop + 8, 232, 214, { tl: 18, tr: 74, bl: 0, br: 20 });
  pen.fillStyle(color.glass);
  pen.fillRoundedRect(1060, cageTop + 36, 138, 78, { tl: 14, tr: 52, bl: 14, br: 14 });
  pen.fillStyle(color.vanDark);
  pen.fillRoundedRect(1062, cageTop + 136, 40, 10, 5);
  pen.fillStyle(color.highlight);
  pen.fillEllipse(1224, cageTop + 144, 26, 36);
  // The bed, the bumper and the wheels.
  pen.fillStyle(color.van);
  pen.fillRoundedRect(24, floor, 1212, 32, 12);
  pen.fillStyle(color.panel);
  pen.fillRoundedRect(1196, floor + 8, 62, 18, 9);
  for (const x of [190, 800, 1120]) {
    pen.fillStyle(color.ink);
    pen.fillCircle(x, 684, 34);
    pen.fillStyle(color.bar);
    pen.fillCircle(x, 684, 15);
  }
}
