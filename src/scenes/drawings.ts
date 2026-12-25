import Phaser from 'phaser';
import { toPhaserColor } from '../kit/theme-css.ts';
import type { ItemKind, Walker } from '../logic/throw.ts';
import { theme } from '../theme.ts';

/**
 * The pictures of things and people, drawn with shapes around 0, 0. The scene
 * makes them bigger or smaller by how far away they are.
 */
type Pen = Phaser.GameObjects.Graphics;

type ColorName = keyof typeof theme.colors;
export const color = Object.fromEntries(
  Object.entries(theme.colors).map(([name, value]) => [name, toPhaserColor(value)]),
) as Record<ColorName, number>;

/** The colour of the splat that each thing makes. */
export const splashColor: Record<ItemKind, number> = {
  pie: color.cream,
  waterGun: color.water,
  robot: color.rose,
  truck: color.highlight,
  tablet: color.sky,
  jelly: color.jelly,
  balloon: color.water,
  sock: color.rose,
};

export function drawItem(pen: Pen, kind: ItemKind): void {
  pen.clear();
  ITEM[kind](pen);
}

const ITEM: Record<ItemKind, (pen: Pen) => void> = {
  pie: drawPie,
  waterGun: drawWaterGun,
  robot: drawRobot,
  truck: drawTruck,
  tablet: drawTablet,
  jelly: drawJelly,
  balloon: drawBalloon,
  sock: drawSock,
};

/** A box with a dark edge around it. */
function box(pen: Pen, shade: number, x: number, y: number, width: number, height: number, radius = 5): void {
  pen.fillStyle(color.ink);
  pen.fillRoundedRect(x - 3, y - 3, width + 6, height + 6, radius + 2);
  pen.fillStyle(shade);
  pen.fillRoundedRect(x, y, width, height, radius);
}

/** A ball with a dark edge around it. */
function ball(pen: Pen, shade: number, x: number, y: number, radius: number): void {
  pen.fillStyle(color.ink);
  pen.fillCircle(x, y, radius + 3);
  pen.fillStyle(shade);
  pen.fillCircle(x, y, radius);
}

function drawPie(pen: Pen): void {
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
}

/** A water gun shaped like a banana, with its tank on top. */
function drawWaterGun(pen: Pen): void {
  box(pen, color.water, -14, -27, 24, 16, 7);
  box(pen, color.cherry, 27, -13, 12, 9, 3);
  box(pen, color.highlight, -20, 0, 13, 25, 5);
  for (const [width, shade] of [
    [24, color.ink],
    [17, color.highlight],
  ] as const) {
    pen.lineStyle(width, shade);
    pen.beginPath();
    pen.arc(2, -34, 38, 0.75, Math.PI - 0.55);
    pen.strokePath();
  }
  ball(pen, color.bark, -30, -14, 5);
  pen.fillStyle(color.panel, 0.7);
  pen.fillRoundedRect(-9, -23, 13, 4, 2);
}

/** A robot that is half truck: a grille for a tummy, and wheels for shoulders. */
function drawRobot(pen: Pen): void {
  box(pen, color.vanDark, -17, 14, 12, 16, 3);
  box(pen, color.vanDark, 5, 14, 12, 16, 3);
  box(pen, color.plum, -18, -10, 36, 25, 5);
  pen.fillStyle(color.bar);
  for (let y = -4; y <= 8; y += 6) pen.fillRoundedRect(-11, y, 22, 3, 1);
  for (const side of [-1, 1]) {
    ball(pen, color.bar, side * 25, -4, 7);
    pen.fillStyle(color.ink);
    pen.fillCircle(side * 25, -4, 3);
    box(pen, color.plum, side * 25 - 4, 6, 8, 12, 3);
  }
  box(pen, color.van, -13, -31, 26, 18, 6);
  pen.fillStyle(color.highlight);
  pen.fillCircle(-6, -23, 4);
  pen.fillCircle(6, -23, 4);
  ball(pen, color.cherry, 0, -37, 3);
}

/** A little dump truck with its tipper full. */
function drawTruck(pen: Pen): void {
  ball(pen, color.bark, -18, -12, 9);
  ball(pen, color.bark, -4, -12, 9);
  pen.fillStyle(color.ink);
  pen.fillPoints(corners([-37, -13], [10, -13], [5, 12], [-30, 12]), true);
  pen.fillStyle(color.highlight);
  pen.fillPoints(corners([-32, -9], [5, -9], [2, 9], [-27, 9]), true);
  box(pen, color.cherry, 10, -14, 21, 24, 6);
  box(pen, color.glass, 17, -9, 10, 9, 3);
  box(pen, color.vanDark, -30, 10, 62, 6, 3);
  for (const x of [-19, 19]) {
    ball(pen, color.ink, x, 20, 8);
    pen.fillStyle(color.bar);
    pen.fillCircle(x, 20, 4);
  }
}

/** A tablet with a happy face on it. */
function drawTablet(pen: Pen): void {
  box(pen, color.bar, -31, -23, 62, 46, 8);
  pen.fillStyle(color.sky);
  pen.fillRoundedRect(-24, -17, 48, 34, 4);
  pen.fillStyle(color.panel);
  pen.fillCircle(-9, -5, 4);
  pen.fillCircle(9, -5, 4);
  pen.slice(0, 2, 10, 0, Math.PI);
  pen.fillPath();
}

/** A wobbly dome on a plate. */
function drawJelly(pen: Pen): void {
  pen.fillStyle(color.ink);
  pen.fillEllipse(0, 18, 68, 15);
  pen.fillRoundedRect(-26, -24, 52, 42, { tl: 24, tr: 24, bl: 6, br: 6 });
  pen.fillStyle(color.cream);
  pen.fillEllipse(0, 18, 61, 9);
  pen.fillStyle(color.jelly);
  pen.fillRoundedRect(-22.5, -20.5, 45, 35, { tl: 21, tr: 21, bl: 4, br: 4 });
  pen.fillStyle(color.panel, 0.75);
  pen.fillEllipse(-10, -7, 8, 14);
}

function drawBalloon(pen: Pen): void {
  pen.fillStyle(color.ink);
  pen.fillTriangle(-9, -30, 9, -30, 0, -16);
  ball(pen, color.water, 0, 2, 22);
  pen.fillStyle(color.water);
  pen.fillTriangle(-5, -27, 5, -27, 0, -17);
  pen.fillStyle(color.panel, 0.7);
  pen.fillEllipse(-8, -5, 9, 13);
}

const corners = (...points: [number, number][]) => points.map(([x, y]) => new Phaser.Math.Vector2(x, y));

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
export function drawWalker(pen: Pen, { look, fancy, splat }: Walker, facing: number): void {
  const { skin, hair, top, head } = LOOK[look % LOOK.length]!;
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

/** These stay on the head they land on, like a silly hat. */
const WORN: readonly ItemKind[] = ['waterGun', 'robot', 'truck', 'tablet', 'sock'];

function drawSplat(pen: Pen, splat: ItemKind): void {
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
  if (paint === color.water) {
    pen.fillStyle(paint, 0.75);
    pen.fillEllipse(0, 58, 88, 16);
  }
  if (WORN.includes(splat)) {
    pen.save();
    pen.translateCanvas(0, -78);
    pen.scaleCanvas(0.85, 0.85);
    ITEM[splat](pen);
    pen.restore();
  }
}

/** The monkey's own arms, at the bottom of the screen, drawn in place. */
export function drawArms(pen: Pen, holding: boolean): void {
  pen.clear();
  for (const side of [-1, 1]) {
    const hand = holding ? { x: 640 + side * 108, y: 668 } : { x: 640 + side * 262, y: 668 };
    const elbow = { x: 640 + side * 440, y: 830 };
    const cuff = { x: hand.x + (elbow.x - hand.x) * 0.14, y: hand.y + (elbow.y - hand.y) * 0.14 };
    pen.lineStyle(104, color.ink);
    pen.lineBetween(cuff.x, cuff.y, elbow.x, elbow.y);
    pen.lineStyle(92, color.primary);
    pen.lineBetween(cuff.x, cuff.y, elbow.x, elbow.y);
    ball(pen, color.fur, hand.x + side * 12, hand.y + 8, 46);
    for (const [x, y] of [
      [-34, -22],
      [-12, -42],
      [16, -40],
    ] as const) {
      ball(pen, color.fur, hand.x + side * x * -1, hand.y + y, 17);
    }
    pen.fillStyle(color.fur);
    pen.fillCircle(hand.x + side * 12, hand.y + 4, 40);
    pen.fillStyle(color.furLight);
    pen.fillEllipse(hand.x + side * 8, hand.y + 4, 46, 38);
  }
}

/** A tree, 4 metres tall at 100 for a metre, standing on 0, 0. */
export function drawTree(pen: Pen, kind: number): void {
  box(pen, color.bark, -20, -150, 40, 150, 8);
  const leaf = kind % 3 === 0 ? color.grassDark : color.leaf;
  const puffs = [
    [-70, -190, 72],
    [70, -190, 72],
    [0, -280, 92],
    [0, -190, 80],
  ] as const;
  pen.fillStyle(color.ink);
  for (const [x, y, radius] of puffs) pen.fillCircle(x, y, radius + 6);
  pen.fillStyle(leaf);
  for (const [x, y, radius] of puffs) pen.fillCircle(x, y, radius);
}

/** The van that brought the monkey, at 100 for a metre, standing on 0, 0. */
export function drawVan(pen: Pen): void {
  box(pen, color.van, -260, -250, 370, 210, 30);
  box(pen, color.van, 80, -170, 170, 130, 40);
  box(pen, color.glass, 120, -150, 90, 56, 18);
  box(pen, color.panel, -262, -76, 512, 18, 6);
  ball(pen, color.highlight, 240, -100, 12);
  // A monkey's face on its side.
  ball(pen, color.fur, -128, -160, 20);
  ball(pen, color.fur, -22, -160, 20);
  ball(pen, color.fur, -75, -165, 48);
  pen.fillStyle(color.furLight);
  pen.fillEllipse(-75, -145, 72, 42);
  pen.fillCircle(-90, -172, 20);
  pen.fillCircle(-60, -172, 20);
  pen.fillStyle(color.ink);
  pen.fillCircle(-88, -172, 6);
  pen.fillCircle(-62, -172, 6);
  pen.slice(-75, -148, 18, 0, Math.PI);
  pen.fillPath();
  for (const x of [-170, 160]) {
    ball(pen, color.ink, x, -40, 40);
    pen.fillStyle(color.bar);
    pen.fillCircle(x, -40, 18);
  }
}
