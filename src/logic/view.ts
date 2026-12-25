/**
 * What the monkey sees: where a place in the park is on the screen, and which
 * place a tap on the screen means. Places are in metres, with the middle of the
 * cage at 0, 0. The screen is in game units (1280x720).
 */
export const VIEW = {
  width: 1280,
  height: 720,
  horizon: 300,
  /** How big something one metre wide looks from one metre away. */
  focal: 700,
  /** How high the monkey's eyes are. */
  eye: 1.15,
  /** Nothing nearer than this is drawn. */
  near: 0.35,
} as const;

/** Somewhere on the ground. */
export interface Place {
  readonly x: number;
  readonly z: number;
}

export interface Eyes extends Place {
  /** Which way they look, in radians. 0 looks along z, and more turns right. */
  readonly heading: number;
}

export interface Spot {
  readonly x: number;
  readonly y: number;
  /** Game units for each metre at this distance. */
  readonly scale: number;
}

export const distance = (one: Place, two: Place) => Math.hypot(one.x - two.x, one.z - two.z);
export const headingTo = (from: Place, to: Place) => Math.atan2(to.x - from.x, to.z - from.z);
export const ahead = (from: Place, heading: number, metres: number): Place => ({
  x: from.x + Math.sin(heading) * metres,
  z: from.z + Math.cos(heading) * metres,
});
/** The shortest way to turn from one heading to another, from -PI to PI. */
export const turnBetween = (from: number, to: number) => {
  const turn = (to - from) % (Math.PI * 2);
  if (turn > Math.PI) return turn - Math.PI * 2;
  return turn < -Math.PI ? turn + Math.PI * 2 : turn;
};

/** How far to the right of the eyes a place is, and how far in front. */
export function fromEyes(eyes: Eyes, place: Place): { side: number; depth: number } {
  const [x, z] = [place.x - eyes.x, place.z - eyes.z];
  const [sin, cos] = [Math.sin(eyes.heading), Math.cos(eyes.heading)];
  return { side: x * cos - z * sin, depth: x * sin + z * cos };
}

export const spotAt = (side: number, depth: number, height: number): Spot => {
  const scale = VIEW.focal / depth;
  return { x: VIEW.width / 2 + side * scale, y: VIEW.horizon + (VIEW.eye - height) * scale, scale };
};

/** Where something is on the screen, or null when it is behind. */
export function project(eyes: Eyes, place: Place, height = 0): Spot | null {
  const { side, depth } = fromEyes(eyes, place);
  return depth < VIEW.near ? null : spotAt(side, depth, height);
}

/** The part of a straight line that is in front, or null when all of it is behind. */
export function projectLine(eyes: Eyes, from: Place, to: Place, height = 0): readonly [Spot, Spot] | null {
  const [one, two] = [fromEyes(eyes, from), fromEyes(eyes, to)];
  if (one.depth < VIEW.near && two.depth < VIEW.near) return null;
  const cut = (end: typeof one, other: typeof one): Spot => {
    if (end.depth >= VIEW.near) return spotAt(end.side, end.depth, height);
    const part = (VIEW.near - end.depth) / (other.depth - end.depth);
    return spotAt(end.side + (other.side - end.side) * part, VIEW.near, height);
  };
  return [cut(one, two), cut(two, one)];
}

/** Which way a place across the screen is. */
export const headingAt = (eyes: Eyes, x: number) => eyes.heading + Math.atan((x - VIEW.width / 2) / VIEW.focal);

/** The place on the ground at a spot on the screen, or null for the sky. */
export function groundAt(eyes: Eyes, x: number, y: number): Place | null {
  if (y <= VIEW.horizon + 1) return null;
  const depth = (VIEW.focal * VIEW.eye) / (y - VIEW.horizon);
  const side = ((x - VIEW.width / 2) * depth) / VIEW.focal;
  const [sin, cos] = [Math.sin(eyes.heading), Math.cos(eyes.heading)];
  return { x: eyes.x + side * cos + depth * sin, z: eyes.z - side * sin + depth * cos };
}

/** How far it is to a circle around the middle, looking from inside it. */
export const toCircle =
  (radius: number) =>
  ({ x, z }: Place, heading: number): number => {
    const along = x * Math.sin(heading) + z * Math.cos(heading);
    return -along + Math.sqrt(along ** 2 + radius ** 2 - x ** 2 - z ** 2);
  };

/** How far it is to the side of a square around the middle, `half` as wide. */
export const toSquare =
  (half: number) =>
  ({ x, z }: Place, heading: number): number => {
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    return Math.min((half - x * Math.sign(sin)) / Math.abs(sin), (half - z * Math.sign(cos)) / Math.abs(cos));
  };

/** How far down the screen an edge on the ground is, such as `toSquare(8)`. */
export function edgeAt(eyes: Eyes, edge: (from: Place, heading: number) => number, x: number): number {
  const heading = headingAt(eyes, x);
  return VIEW.horizon + (VIEW.focal * VIEW.eye) / (edge(eyes, heading) * Math.cos(heading - eyes.heading));
}
