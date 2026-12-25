import { placeOf, type ItemKind, type Walker } from '../logic/throw.ts';
import { headingTo, turnBetween, type Place } from '../logic/view.ts';
import { makeToy, splashColor, WORN } from './toys.ts';
import { arc, color, ease, stand, type Mesh, type Workshop } from './workshop.ts';

interface Look {
  skin: number;
  hair: number;
  top: number;
  legs: number;
  head: 'cap' | 'bun' | 'bobble' | 'curls' | 'sunhat' | 'spikes';
}

const LOOK: readonly Look[] = [
  {
    skin: color.skinLight,
    hair: color.cherry,
    top: color.sky,
    legs: color.vanDark,
    head: 'cap',
  },
  {
    skin: color.skinDark,
    hair: color.ink,
    top: color.rose,
    legs: color.plum,
    head: 'bun',
  },
  {
    skin: color.skinMid,
    hair: color.plum,
    top: color.highlight,
    legs: color.van,
    head: 'bobble',
  },
  {
    skin: color.skinDark,
    hair: color.ink,
    top: color.leaf,
    legs: color.floor,
    head: 'curls',
  },
  {
    skin: color.skinLight,
    hair: color.straw,
    top: color.plum,
    legs: color.rose,
    head: 'sunhat',
  },
  {
    skin: color.skinMid,
    hair: color.ink,
    top: color.cherry,
    legs: color.sky,
    head: 'spikes',
  },
];

/** Metres. The hips are the middle of a person; everything hangs from them. */
const BODY = {
  hips: 0.62,
  shoulders: 0.44,
  neck: 0.56,
  arm: 0.21,
  leg: 0.28,
  head: 0.29,
} as const;

/** An arm or a leg: it turns at the top, and bends in the middle. */
interface Limb {
  top: Mesh;
  bend: Mesh;
}

/** Somebody strolling around the park, with joints that move. */
export class Person {
  private root: Mesh;
  private hips: Mesh;
  private neck: Mesh;
  private arms: readonly [Limb, Limb];
  private legs: readonly [Limb, Limb];
  private openEyes: Mesh;
  private smile: Mesh;
  private laugh: Mesh;
  private drips: Mesh | null = null;
  private worn: Mesh | null = null;
  private heading: number | null = null;
  /** How far through a step they are. */
  private stride: number;
  private age: number;
  /** How long ago they were hit. */
  private since = 0;
  /** From 0, strolling, to 1, giggling. */
  private giggle = 0;
  private fancy: boolean;

  constructor(
    private shop: Workshop,
    { id, look, fancy }: Walker,
  ) {
    this.fancy = fancy;
    const style = LOOK[look % LOOK.length]!;
    const dress: Look = fancy ? { ...style, top: color.plum, legs: color.ink } : style;
    // Nobody walks or blinks in time with anybody else.
    this.stride = id * 1.7;
    this.age = id * 613;

    this.openEyes = this.makeEyes();
    this.smile = shop.tube(color.ink, 'smile', arc(0, 0, 0.068, -Math.PI + 0.45, -0.45), 0.01);
    this.smile.setPosition(0, -0.05, -0.264).setRotation(-0.28, 0, 0);
    this.laugh = this.makeLaugh();
    this.neck = shop.group(0, BODY.neck, 0, [
      shop.ball(dress.skin, 0, 0.2, 0, BODY.head, BODY.head * 0.98, BODY.head * 0.95),
      shop.ball(dress.skin, -BODY.head, 0.18, 0, 0.055, 0.07, 0.04),
      shop.ball(dress.skin, BODY.head, 0.18, 0, 0.055, 0.07, 0.04),
      shop.group(0, 0.2, 0, [
        this.openEyes,
        this.smile,
        this.laugh,
        shop.ball(dress.skin, 0, -0.01, -BODY.head * 0.98, 0.042, 0.036),
        ...[-1, 1].map((side) => shop.ball(color.rose, side * 0.17, -0.06, -0.2, 0.045, 0.028, 0.02)),
        ...(fancy ? topHat(shop) : HEAD[dress.head](shop, dress.hair)),
      ]),
    ]);
    this.arms = [this.makeArm(-1, dress), this.makeArm(1, dress)];
    this.legs = [this.makeLeg(-1, dress), this.makeLeg(1, dress)];
    this.hips = shop.group(0, BODY.hips, 0, [
      shop.turned(dress.top, 'body', [
        [0, -0.1],
        [0.15, -0.09],
        [0.235, 0.0],
        [0.25, 0.12],
        [0.22, 0.28],
        [0.17, 0.42],
        [0.1, 0.52],
        [0, 0.55],
      ]),
      ...(fancy ? bowTie(shop) : []),
      this.neck,
      ...this.arms.map(({ top }) => top),
      ...this.legs.map(({ top }) => top),
    ]);
    this.root = shop.group(0, 0, 0, [this.hips]);
  }

  /** Moves every joint on by `ms`. `calm` leaves out all that is only for show. */
  show(walker: Walker, player: Place, ms: number, calm: boolean): void {
    const { angle, speed, splat, giggleMs } = walker;
    const place = placeOf(walker);
    this.age += ms;
    if (splat && !this.drips) this.wear(splat);
    if (splat) this.since += ms;

    const isGiggling = giggleMs > 0;
    const isRunning = splat !== null && !isGiggling;
    // They turn to see who threw it, then run off across the grass.
    const along = angle + (Math.sign(speed) * Math.PI) / 2;
    const facing = isGiggling ? headingTo(place, player) : isRunning ? angle : along;
    this.heading ??= facing;
    this.heading = ease(0, turnBetween(this.heading, facing), ms, 9) + this.heading;
    this.giggle = ease(this.giggle, isGiggling ? 1 : 0, ms, 14);

    const pace = isGiggling ? 0 : isRunning ? 6 : Math.abs(speed);
    this.stride += (ms / 1000) * (3.4 + pace * 2.3) * (pace > 0 ? 1 : 0);
    const reach = pace === 0 ? 0 : Math.min(0.95, 0.42 + pace * 0.13);
    const wave = Math.sin(this.stride);

    this.legs.forEach(({ top, bend }, index) => {
      const step = this.stride + index * Math.PI;
      top.rotationX = ease(top.rotationX, Math.sin(step) * reach, ms, 30);
      bend.rotationX = ease(bend.rotationX, -Math.max(0, Math.cos(step)) * reach * 1.5, ms, 30);
    });
    const shake = calm ? 0 : Math.sin(this.age / 48);
    this.arms.forEach(({ top, bend }, index) => {
      const side = index === 0 ? -1 : 1;
      const up = isGiggling ? 2.35 + shake * 0.22 * side : isRunning ? 2.6 + wave * 0.3 : 0.16;
      const swing = isGiggling || isRunning ? 0.2 : -Math.sin(this.stride + index * Math.PI) * reach * 0.85;
      top.rotationZ = ease(top.rotationZ, side * up, ms, 13);
      top.rotationX = ease(top.rotationX, swing, ms, 20);
      bend.rotationX = ease(bend.rotationX, isGiggling ? 0.75 : 0.35 + reach * 0.5, ms, 13);
    });

    // A squash when it lands, which springs back.
    const spring = calm || !splat ? 0 : Math.exp(-this.since / 170) * Math.cos(this.since / 55);
    const bounce = calm ? 0 : Math.abs(Math.cos(this.stride)) * 0.05 * (pace > 0 ? 1 : 0);
    const breath = calm ? 0 : Math.sin(this.age / 420) * 0.008;
    const laughing = this.giggle * shake;
    this.hips.y = BODY.hips + bounce + Math.max(0, laughing) * 0.045 - spring * 0.07;
    this.hips.rotationX = ease(this.hips.rotationX, isRunning ? -0.22 : isGiggling ? 0.12 : -0.05, ms, 10);
    this.hips.rotationY = isGiggling ? 0 : wave * 0.1;
    this.hips.rotationZ = calm ? 0 : wave * 0.035 * (1 - this.giggle) + laughing * 0.05;
    this.root.setScale(1 + spring * 0.13, 1 - spring * 0.2 + breath, 1 + spring * 0.13);
    this.neck.rotationX = ease(this.neck.rotationX, isGiggling ? 0.24 : 0.03, ms, 12) + spring * 0.02;
    this.neck.rotationZ = calm ? 0 : -wave * 0.05 * (1 - this.giggle) + this.giggle * Math.sin(this.age / 190) * 0.16;

    const isMerry = splat !== null;
    this.openEyes.setVisible(!isMerry);
    this.smile.setVisible(!isMerry);
    this.laugh.setVisible(isMerry);
    if (isMerry) this.laugh.scaleY = 1 + laughing * 0.12;
    else this.openEyes.scaleY = this.age % 3100 < 130 ? 0.12 : 1;

    // Splats run down slowly, and a toy wobbles on its new head.
    if (this.drips) this.drips.scaleY = calm ? 1 : Math.min(1, 0.35 + this.since / 900);
    if (this.worn && !calm) this.worn.rotationZ = 0.12 + Math.sin(this.age / 90) * 0.12;
    stand(this.root, place, 0, this.heading);
  }

  remove(): void {
    this.root.destroy();
  }

  private makeEyes(): Mesh {
    const { shop } = this;
    // Each eye is set into the head, and looks a little outwards.
    const eyes = [-1, 1].map((side) =>
      shop
        .group(side * 0.1, 0, 0, [
          shop.ball(color.cream, 0, 0, 0, 0.06, 0.076, 0.024),
          shop.ball(color.ink, -side * 0.004, -0.004, -0.014, 0.038, 0.05, 0.015).setReflection(0.3),
          shop.ball(color.cream, 0.012, 0.016, -0.027, 0.011, 0.013, 0.006).setLighting(false),
        ])
        .setRotation(0, -side * 0.34, 0),
    );
    return shop.group(0, 0.055, -0.246, eyes);
  }

  /** Eyes squeezed shut and a big open laugh. */
  private makeLaugh(): Mesh {
    const { shop } = this;
    const mouth = arc(0, 0, 0.115, -Math.PI, 0, 12);
    const parts = [-1, 1].map((side) =>
      shop
        .tube(color.ink, 'shut eye', arc(0, 0, 0.048, 0.25, Math.PI - 0.25, 6), 0.012)
        .setPosition(side * 0.105, 0.045, -0.262),
    );
    parts.push(
      shop.cut(color.ink, 'laugh', mouth, 0.05).setPosition(0, -0.045, -0.262).setRotation(-0.15, 0, 0),
      shop.ball(color.cream, 0, -0.057, -0.289, 0.075, 0.014, 0.008),
      shop.ball(color.cherry, 0, -0.125, -0.272, 0.055, 0.028, 0.02),
    );
    return shop.group(0, 0, 0, parts);
  }

  private makeArm(side: number, { top, skin }: Look): Limb {
    const { shop } = this;
    const { arm } = BODY;
    const bend = shop.group(0, -arm, 0, [
      hanging(shop, skin, 'forearm', arm * 0.85, 0.05, 0.045),
      shop.ball(skin, 0, -arm, 0, 0.066, 0.07, 0.055),
      shop.ball(skin, -side * 0.045, -arm + 0.02, -0.03, 0.025, 0.035),
    ]);
    const upper = hanging(shop, top, 'sleeve', arm, 0.075, 0.062);
    return {
      top: shop.group(side * 0.19, BODY.shoulders, 0, [upper, bend]),
      bend,
    };
  }

  private makeLeg(side: number, { legs }: Look): Limb {
    const { shop } = this;
    const { leg } = BODY;
    const bend = shop.group(0, -leg, 0, [
      hanging(shop, legs, 'shin', leg * 0.8, 0.07, 0.06),
      shop.ball(color.cream, 0, -leg - 0.035, -0.045, 0.085, 0.028, 0.13),
      shop.ball(color.cherry, 0, -leg + 0.0, -0.04, 0.08, 0.06, 0.12),
    ]);
    const upper = hanging(shop, legs, 'thigh', leg, 0.095, 0.075);
    return { top: shop.group(side * 0.115, 0, 0, [upper, bend]), bend };
  }

  /** Puts the splat on, and the toy on top if it is one that stays. */
  private wear(kind: ItemKind): void {
    const { shop } = this;
    const paint = splashColor[kind];
    const blob = (x: number, y: number, z: number, wide: number, tall: number, deep = wide) =>
      shop.ball(paint, x, y, z, wide, tall, deep).setReflection(0.3);
    const isPie = kind === 'pie';
    const parts = isPie
      ? // Cream all around the face, with the laugh in the middle of it.
        Array.from({ length: 11 }, (_, index) => {
          const turn = (index / 11) * Math.PI * 2;
          const size = 0.075 + (index % 3) * 0.016;
          return blob(Math.cos(turn) * 0.2, 0.01 + Math.sin(turn) * 0.19, -0.2, size, size, 0.055);
        }).concat(blob(0, 0.13, -0.25, 0.1, 0.05, 0.04), blob(0, -0.005, -0.3, 0.055, 0.045, 0.04))
      : // Over the forehead, and running down the sides, but never on the eyes.
        [
          blob(0, 0.27, 0, 0.3, 0.09),
          ...Array.from({ length: 9 }, (_, index) => {
            const turn = (index / 9) * Math.PI * 2;
            const isFront = Math.cos(turn) < -0.4;
            const long = isFront ? 0.07 : 0.13 + (index % 3) * 0.04;
            return blob(Math.sin(turn) * 0.262, 0.245 - long * 0.5, Math.cos(turn) * 0.262, 0.08, long, 0.055);
          }),
        ];
    this.drips = shop.group(0, 0.2, 0, parts);
    this.neck.add(this.drips);
    // Some of it always lands on their clothes.
    this.hips.add([
      blob(0.07, 0.24, -0.215, 0.085, 0.075, 0.035),
      blob(-0.02, 0.19, -0.232, 0.05, 0.06, 0.03),
      blob(0.13, 0.13, -0.2, 0.04, 0.055, 0.03),
      blob(-0.11, 0.31, -0.18, 0.035, 0.035, 0.025),
    ]);
    if (!WORN.includes(kind)) return;
    this.worn = makeToy(shop, kind)
      .setPosition(0, this.fancy ? 0.98 : 0.7, 0)
      .setScale(0.85);
    this.worn.rotationZ = 0.12;
    this.neck.add(this.worn);
  }
}

/** A soft tapering part that hangs down from its joint. */
const hanging = (shop: Workshop, shade: number, name: string, length: number, top: number, bottom: number) =>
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

const DOME = arc(0, 0, 0.302, 0, Math.PI / 2, 8);
/** Hair or a hat, from the top of the head to just above the eyes. */
const dome = (shop: Workshop, shade: number, tilt = 0.42) =>
  shop.turned(shade, 'dome', DOME).setPosition(0, 0.045, 0.012).setRotation(tilt, 0, 0);

const HEAD: Record<Look['head'], (shop: Workshop, hair: number) => Mesh[]> = {
  cap: (shop, hair) => [
    dome(shop, hair, 0.12),
    shop.ball(hair, 0, 0.09, -0.32, 0.17, 0.02, 0.16).setRotation(-0.12, 0, 0),
    shop.ball(color.cream, 0, 0.35, 0.03, 0.03, 0.02),
    shop.ball(color.bark, 0, -0.02, 0.1, 0.27, 0.16, 0.22),
  ],
  bun: (shop, hair) => [
    dome(shop, hair),
    shop.ball(hair, 0, 0.38, 0.06, 0.12),
    shop.turned(color.rose, 'bun band', arc(0.09, 0, 0.022, 0, Math.PI * 2, 8)).setPosition(0, 0.3, 0.05),
    shop.ball(hair, 0, -0.03, 0.1, 0.28, 0.2, 0.21),
  ],
  bobble: (shop, hair) => [
    dome(shop, hair, 0.1),
    shop.turned(color.cream, 'hat band', arc(0.285, 0, 0.042, 0, Math.PI * 2, 10)).setPosition(0, 0.09, 0),
    shop.ball(color.cream, 0, 0.39, 0.03, 0.085),
    shop.ball(color.ink, 0, -0.03, 0.09, 0.27, 0.18, 0.22),
  ],
  curls: (shop, hair) =>
    Array.from({ length: 17 }, (_, index) => {
      // Evenly over the top and the back of the head.
      const turn = index * 2.4;
      const high = 1 - (index / 17) * 0.98;
      const wide = Math.sqrt(1 - high ** 2) * 0.27;
      const back = high < 0.45 && Math.cos(turn) < -0.2 ? 0.16 : 0;
      return shop.ball(hair, Math.sin(turn) * wide, 0.05 + high * 0.27 + back, -Math.cos(turn) * -wide + 0.03, 0.115);
    }),
  sunhat: (shop, hair) => [
    shop
      .turned(hair, 'sunhat', [
        [0, 0.27],
        [0.16, 0.25],
        [0.26, 0.14],
        [0.29, 0.03],
        [0.52, -0.03],
        [0.5, -0.045],
        [0.27, 0.0],
      ])
      .setPosition(0, 0.09, 0.02)
      .setRotation(0.1, 0, 0),
    shop.turned(color.rose, 'ribbon', arc(0.28, 0, 0.026, 0, Math.PI * 2, 8)).setPosition(0, 0.145, 0.015),
    shop.ball(color.bark, 0, -0.06, 0.09, 0.28, 0.25, 0.22),
  ],
  spikes: (shop, hair) => [
    dome(shop, hair),
    ...Array.from({ length: 9 }, (_, index) => {
      const side = (index % 3) - 1;
      const back = Math.floor(index / 3);
      return shop.world
        .addCone(
          side * 0.15,
          0.36 - Math.abs(side) * 0.05 - back * 0.05,
          -0.1 + back * 0.13,
          0.08,
          0.2,
          undefined,
          undefined,
          8,
        )
        .setRotation(-0.35 + back * 0.4, 0, -side * 0.45)
        .setTint(hair);
    }),
  ],
};

const topHat = (shop: Workshop): Mesh[] => [
  shop
    .turned(color.ink, 'top hat', [
      [0, 0.38],
      [0.22, 0.38],
      [0.235, 0.36],
      [0.2, 0.03],
      [0.36, 0.03],
      [0.37, 0.015],
      [0.35, 0],
      [0, 0],
    ])
    .setPosition(0, 0.19, 0.02)
    .setRotation(0.06, 0, 0)
    .setReflection(0.15),
  shop.rod(color.highlight, 0, 0.27, 0.025, 0.215, 0.07).setRotation(0.06, 0, 0),
  shop.ball(color.bark, 0, 0.02, 0.09, 0.27, 0.2, 0.21),
];

const bowTie = (shop: Workshop): Mesh[] => [
  ...[-1, 1].map((side) => shop.ball(color.highlight, side * 0.065, 0.46, -0.15, 0.06, 0.045, 0.025)),
  shop.ball(color.cherry, 0, 0.46, -0.165, 0.025),
  ...[0.3, 0.19].map((y) => shop.ball(color.highlight, 0, y, -0.235 + (y - 0.19) * 0.25, 0.022)),
];
