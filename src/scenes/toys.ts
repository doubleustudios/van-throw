import type { ItemKind } from '../logic/throw.ts';
import { arc, color, type Mesh, type Workshop } from './workshop.ts';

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

/** These stay on the head they land on, like a silly hat. */
export const WORN: readonly ItemKind[] = ['waterGun', 'robot', 'truck', 'tablet', 'sock'];

/** How far below its middle each toy ends, so that it can stand on the floor. */
export const TOY_FOOT: Record<ItemKind, number> = {
  pie: 0.12,
  waterGun: 0.26,
  robot: 0.37,
  truck: 0.27,
  tablet: 0.23,
  jelly: 0.2,
  balloon: 0.28,
  sock: 0.2,
};

/** Makes a toy, a little over half a metre across, around its own middle. */
export const makeToy = (shop: Workshop, kind: ItemKind): Mesh => shop.group(0, 0, 0, TOY[kind](shop));

const shiny = (mesh: Mesh, amount = 0.25) => mesh.setReflection(amount);

const TOY: Record<ItemKind, (shop: Workshop) => Mesh[]> = {
  pie: (shop) => {
    const cream = Array.from({ length: 8 }, (_, index) => {
      const angle = (index / 8) * Math.PI * 2;
      return shop.ball(color.cream, Math.cos(angle) * 0.19, 0.04, Math.sin(angle) * 0.19, 0.085, 0.075);
    });
    return [
      shop.turned(color.crust, 'pie tin', [
        [0, -0.12],
        [0.2, -0.12],
        [0.31, 0.02],
        [0.33, 0.05],
        [0.28, 0.05],
        [0, 0.04],
      ]),
      ...cream,
      shop.turned(color.cream, 'pie swirl', [
        [0, 0.02],
        [0.19, 0.04],
        [0.17, 0.12],
        [0.11, 0.13],
        [0.1, 0.19],
        [0.04, 0.2],
        [0, 0.26],
      ]),
      shiny(shop.ball(color.cherry, 0, 0.27, 0, 0.055)),
    ];
  },

  // A water gun shaped like a banana, with its tank on top.
  waterGun: (shop) => [
    shop.tube(
      color.highlight,
      'banana',
      arc(0, 0.34, 0.38, -Math.PI + 0.5, -0.55, 10),
      [0.04, 0.062, 0.08, 0.09, 0.095, 0.097, 0.095, 0.09, 0.08, 0.066, 0.05],
    ),
    shop.ball(color.bark, -0.345, 0.14, 0, 0.045),
    shiny(shop.rod(color.cherry, 0.355, 0.16, 0, 0.055, 0.09).setRotation(0, 0, -0.95)),
    shiny(shop.ball(color.water, 0, 0.17, 0, 0.15, 0.1, 0.1), 0.4),
    shop.rod(color.cherry, 0, 0.09, 0, 0.035, 0.1),
    shop.block(color.highlight, -0.1, -0.16, 0, [0.11, 0.2, 0.1], 0.04).setRotation(0, 0, -0.2),
    shop.tube(color.cherry, 'trigger', arc(0.02, -0.07, 0.055, -Math.PI, 0, 6), 0.014),
  ],

  // A robot that is half truck: a grille for a tummy, and wheels for shoulders.
  robot: (shop) => [
    ...[-1, 1].flatMap((side) => [
      shop.block(color.vanDark, side * 0.09, -0.25, 0, [0.12, 0.2, 0.14]),
      shop.block(color.bar, side * 0.09, -0.33, -0.03, [0.14, 0.07, 0.22], 0.03),
      shiny(shop.rod(color.ink, side * 0.25, 0.06, 0, 0.09, 0.09).setRotation(0, 0, Math.PI / 2)),
      shop.rod(color.bar, side * 0.3, 0.06, 0, 0.045, 0.02).setRotation(0, 0, Math.PI / 2),
      shop.block(color.plum, side * 0.25, -0.09, 0, [0.08, 0.17, 0.09]),
      shop.ball(color.bar, side * 0.25, -0.2, 0, 0.055),
      shop.ball(color.highlight, side * 0.055, 0.26, -0.12, 0.035).setLighting(false),
      shiny(shop.ball(color.highlight, side * 0.13, 0.06, -0.12, 0.035)),
    ]),
    shiny(shop.block(color.plum, 0, -0.02, 0, [0.38, 0.28, 0.22], 0.05), 0.15),
    ...[-0.09, -0.045, 0].map((y) => shop.block(color.bar, 0, y, -0.115, [0.22, 0.025, 0.03], 0.01)),
    shop.rod(color.bar, 0, 0.14, 0, 0.05, 0.06),
    shiny(shop.block(color.van, 0, 0.25, 0, [0.27, 0.19, 0.21], 0.06), 0.15),
    shop.block(color.ink, 0, 0.26, -0.1, [0.21, 0.08, 0.02], 0.03),
    shop.rod(color.bar, 0, 0.38, 0, 0.012, 0.1),
    shiny(shop.ball(color.cherry, 0, 0.44, 0, 0.035)),
  ],

  // A little dump truck with its tipper full.
  truck: (shop) => [
    ...[-0.2, 0.2].flatMap((x) =>
      [-1, 1].flatMap((side) => [
        shop.rod(color.ink, x, -0.17, side * 0.14, 0.1, 0.08).setRotation(Math.PI / 2, 0, 0),
        shop.rod(color.bar, x, -0.17, side * 0.185, 0.05, 0.02).setRotation(Math.PI / 2, 0, 0),
      ]),
    ),
    shop.block(color.vanDark, 0, -0.1, 0, [0.64, 0.07, 0.2], 0.03),
    shop.cut(
      color.highlight,
      'tipper',
      [
        [-0.27, -0.06],
        [0.04, -0.06],
        [0.09, 0.14],
        [-0.36, 0.14],
      ],
      0.34,
    ),
    shop.ball(color.bark, -0.22, 0.14, 0.04, 0.1, 0.09),
    shop.ball(color.bark, -0.06, 0.14, -0.05, 0.11, 0.1),
    shop.ball(color.fur, -0.13, 0.17, 0.05, 0.08),
    shiny(shop.block(color.cherry, 0.21, 0.03, 0, [0.21, 0.26, 0.3], 0.06), 0.15),
    shiny(shop.block(color.glass, 0.23, 0.07, 0, [0.12, 0.1, 0.31], 0.03), 0.4),
    shiny(shop.block(color.glass, 0.31, 0.07, 0, [0.02, 0.1, 0.22], 0.01), 0.4),
    shop.block(color.bar, 0.33, -0.09, 0, [0.05, 0.06, 0.3], 0.02),
    ...[-1, 1].map((side) => shop.ball(color.highlight, 0.315, -0.02, side * 0.1, 0.03).setLighting(false)),
  ],

  // A tablet with a happy face on it.
  tablet: (shop) => [
    shiny(shop.block(color.bar, 0, 0, 0, [0.62, 0.46, 0.05], 0.07)),
    // The same on both sides, so it is always looking at you.
    ...[0, Math.PI].map((turn) =>
      shop
        .group(0, 0, 0, [
          shop.block(color.sky, 0, 0, -0.018, [0.52, 0.36, 0.03], 0.04).setLighting(false),
          ...[-1, 1].map((side) =>
            shop.ball(color.panel, side * 0.09, 0.06, -0.035, 0.036, 0.05, 0.01).setLighting(false),
          ),
          shop
            .tube(color.panel, 'tablet smile', arc(0, 0.02, 0.12, -Math.PI + 0.35, -0.35), 0.017)
            .setPosition(0, 0, -0.035)
            .setLighting(false),
        ])
        .setRotation(0, turn, 0),
    ),
  ],

  // A wobbly dome on a plate.
  jelly: (shop) => [
    shiny(
      shop.turned(color.cream, 'plate', [
        [0, -0.2],
        [0.2, -0.2],
        [0.35, -0.15],
        [0.34, -0.14],
        [0, -0.17],
      ]),
    ),
    shiny(
      shop.turned(color.jelly, 'jelly', [
        [0.25, -0.17],
        [0.245, -0.03],
        [0.2, 0.0],
        [0.195, 0.09],
        [0.15, 0.12],
        [0.13, 0.19],
        [0.07, 0.23],
        [0, 0.24],
      ]),
      0.45,
    ),
    shiny(shop.ball(color.cherry, 0, 0.27, 0, 0.05)),
  ],

  balloon: (shop) => [
    shiny(shop.ball(color.water, 0, -0.03, 0, 0.23, 0.25), 0.5),
    shop.turned(color.water, 'knot', [
      [0.02, 0.2],
      [0.03, 0.23],
      [0.065, 0.29],
      [0, 0.27],
    ]),
    shop.rod(color.sky, 0, 0.225, 0, 0.034, 0.025),
  ],

  // A stripy sock, with its toe to the right.
  sock: (shop) => [
    ...[0.24, 0.16, 0.08, 0].map((y, index) =>
      shop.rod(index % 2 === 0 ? color.rose : color.cream, -0.08, y + 0.02, 0, 0.105 - index * 0.004, 0.081),
    ),
    shop.tube(color.cream, 'sock foot', [...arc(0.02, 0, 0.1, Math.PI, Math.PI * 1.5, 5), [0.16, -0.1]], 0.1),
    shop.ball(color.rose, 0.18, -0.1, 0, 0.105),
    shop.ball(color.rose, -0.07, -0.09, 0, 0.1),
    shop.ball(color.ink, -0.08, 0.301, 0, 0.09, 0.004),
  ],
};
