export interface Fit {
  /** Size of the drawing, in the screen's own pixels. */
  pixelWidth: number;
  pixelHeight: number;
  /** Size on the page, in CSS pixels. */
  cssWidth: number;
  cssHeight: number;
  /** CSS pixels per game unit. */
  scale: number;
}

/**
 * The largest undistorted game that fits in the window, drawn with one canvas
 * pixel for every pixel of the screen.
 */
export function fitGame(
  windowWidth: number,
  windowHeight: number,
  pixelRatio: number,
  gameWidth: number,
  gameHeight: number,
): Fit {
  const ratio = pixelRatio > 0 ? pixelRatio : 1;
  const scale = Math.min(windowWidth / gameWidth, windowHeight / gameHeight);
  // The tiny addition stops 1280 * 1.5 from landing on 1919.9999 and losing a pixel.
  const pixelWidth = Math.max(1, Math.floor(gameWidth * scale * ratio + 1e-6));
  const pixelHeight = Math.max(1, Math.round((pixelWidth * gameHeight) / gameWidth));
  const cssWidth = pixelWidth / ratio;
  return { pixelWidth, pixelHeight, cssWidth, cssHeight: pixelHeight / ratio, scale: cssWidth / gameWidth };
}
