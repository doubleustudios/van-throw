/**
 * Every colour, type size, corner and motion time in the game.
 *
 * CSS reads these as custom properties (--color-ink, --font-size-body,
 * --motion-screen-ms); Phaser scenes import this object. Restyling a game
 * means editing this file and nothing else.
 */
export const theme = {
  colors: {
    /** Text on light panels, and the darkest outlines. */
    ink: '#33201a',
    /** Panels, and text on top of dark or coloured areas. */
    panel: '#fff8ea',
    /** The main button on a screen, and the monkey's sleeves. */
    primary: '#b8400f',
    /** Start, carry on, correct. */
    go: '#12784f',
    /** Stop, leave. */
    stop: '#a3264a',
    /** Giggles, progress, and the keyboard-focus ring. */
    highlight: '#ffc933',
    /** Behind the menus. Light words sit on it, so it stays dark. */
    background: '#16424d',

    // The park.
    grass: '#93cf6c',
    grassDark: '#74b555',
    path: '#f1ddb0',
    leaf: '#3f8f52',
    bark: '#8d6245',
    hill: '#7cbf73',
    air: '#a9defa',
    skyTop: '#4fa9ea',
    /** Far away, where the hills meet the sky. */
    haze: '#e3f3f4',
    /** The light of the sun, and the light in the shade. */
    sunlight: '#fff0cf',
    shade: '#bcc0cc',
    // The cage, and the van it came in.
    floor: '#dfb878',
    van: '#2f9fb0',
    vanDark: '#1d7482',
    bar: '#dfe8ea',
    glass: '#c9eef5',
    straw: '#f3d489',
    // The monkey and the people.
    fur: '#7d4e33',
    furLight: '#f0c79c',
    skinLight: '#f7cfab',
    skinMid: '#c98f63',
    skinDark: '#8a5638',
    plum: '#7a4fb5',
    sky: '#4aa3e8',
    rose: '#ef7fa4',
    cherry: '#e6473c',
    // Things to throw. None is red when it lands, so nobody looks hurt.
    jelly: '#c9ea3a',
    cream: '#fffdf5',
    crust: '#d9964a',
    water: '#5cc3f5',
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
