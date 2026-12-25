/** True when the player has asked their device for less movement. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
