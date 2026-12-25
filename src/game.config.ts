/**
 * Which game this is. Everything that needs the name or the save key reads it
 * from here, so making a new game starts by changing this file.
 */
export const gameConfig = {
  /** Lowercase words joined by hyphens. Must be different for every game. */
  id: 'star-catcher',
  /** Shown on the title screen, the browser tab and the iPad Home Screen. */
  title: 'Star Catcher',
  /** Game coordinates. These never change with the size of the screen. */
  width: 1280,
  height: 720,
} as const;
