import { describe, expect, it } from 'vitest';
import { fitGame } from './fit.ts';

describe('fitGame', () => {
  it('draws at least 2560x1440 pixels for 1280x720 on a screen with a ratio of 2', () => {
    expect(fitGame(1280, 720, 2, 1280, 720)).toEqual({
      pixelWidth: 2560,
      pixelHeight: 1440,
      cssWidth: 1280,
      cssHeight: 720,
      scale: 1,
    });
  });

  it.each([
    [1920, 1080, 1],
    [1440, 789, 2],
    [1180, 820, 2],
    [600, 900, 1.5],
    [2000, 400, 1.25],
    [333, 777, 3],
  ])('fits a %ix%i window at ratio %d without leaving it or stretching', (width, height, ratio) => {
    const fit = fitGame(width, height, ratio, 1280, 720);
    expect(fit.cssWidth).toBeLessThanOrEqual(width + 0.5);
    expect(fit.cssHeight).toBeLessThanOrEqual(height + 0.5);
    expect(Math.min(width - fit.cssWidth, height - fit.cssHeight)).toBeLessThan(1);
    expect(Math.abs(fit.pixelHeight - (fit.pixelWidth * 720) / 1280)).toBeLessThanOrEqual(0.5);
  });
});
