/**
 * Every colour, type size, corner and motion time in the game.
 *
 * CSS reads these as custom properties (--color-ink, --font-size-body,
 * --motion-screen-ms); Phaser scenes import this object. Restyling a game
 * means editing this file and nothing else.
 */
export const theme = {
  colors: {
    // A game adds its own colours for its scene to this list, such as snow.
    /** Text on light panels, and the darkest outlines. */
    ink: '#221c44',
    /** Panels, and text on top of dark or coloured areas. */
    panel: '#fffaf0',
    /** The main button on a screen, and the player. */
    primary: '#6a3fd4',
    /** Start, carry on, correct. */
    go: '#12784f',
    /** Stop, leave. */
    stop: '#b8323e',
    /** Things to collect, progress, and the keyboard-focus ring. */
    highlight: '#ffc53d',
    /** Behind the menus. Light words sit on it, so it stays dark. */
    background: '#1b2260',
  },
  font: {
    family: "'Fredoka Variable', ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif",
    /** Pixels when the game is shown at 1280x720. */
    sizes: { small: 24, body: 32, button: 36, title: 104 },
  },
  /** Corner radius of buttons and panels, in pixels. */
  radius: 28,
  motion: {
    /** How long a button takes to press in or spring back. */
    pressMs: 110,
    /** How long a change of screen takes, from start to finish. */
    screenMs: 420,
  },
} as const;

export type Theme = typeof theme;
