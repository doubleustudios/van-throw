import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { themeToCss, toPhaserColor } from './kit/theme-css.ts';
import { theme } from './theme.ts';

const { colors } = theme;

describe('the theme', () => {
  it('becomes the custom properties CSS uses', () => {
    const css = themeToCss(theme);
    expect(css['--color-ink']).toBe(colors.ink);
    expect(css['--font-size-body']).toBe(`${theme.font.sizes.body}px`);
    expect(css['--font-family']).toBe(theme.font.family);
    expect(css['--radius']).toBe(`${theme.radius}px`);
    expect(css['--motion-screen-ms']).toBe(`${theme.motion.screenMs}ms`);
    expect(css['--motion-press-ms']).toBe(`${theme.motion.pressMs}ms`);
  });

  it('becomes the numbers Phaser uses', () => {
    expect(toPhaserColor('#ffc53d')).toBe(0xffc53d);
    expect(() => toPhaserColor('red')).toThrow();
    for (const value of Object.values(colors)) expect(value).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it.each([
    ['ink', 'panel'],
    ['panel', 'primary'],
    ['panel', 'go'],
    ['panel', 'stop'],
    ['panel', 'background'],
    ['highlight', 'background'],
  ] as const)('keeps %s easy to read on %s', (front, back) => {
    expect(contrast(colors[front], colors[back])).toBeGreaterThanOrEqual(4.5);
  });
});

describe('colours and type sizes', () => {
  const files = globSync('src/{ui,scenes,kit}/**/*.{ts,css}').filter((file) => !file.endsWith('.test.ts'));
  const patterns: [string, RegExp][] = [
    ['a hex colour', /#[0-9a-f]{3,8}\b/i],
    ['a hex number', /\b0x[0-9a-f]{6,8}\b/i],
    ['a colour function', /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i],
    // In CSS as a value, and in TypeScript in quotes; a constant may be called `white`.
    ['a colour name', /^\s*[\w-]+:[^;{]*\b(white|black|red|green|blue|yellow|orange|purple|pink|gr[ae]y|gold|navy|teal|brown)\b[^;{]*;|['"](white|black|red|green|blue|yellow|orange|purple|pink|gr[ae]y|gold|navy|teal|brown)['"]/i],
    ['a type size', /font-?size['"]?\s*[:=]\s*['"]?[\d.]/i],
    ['a type size in the font shorthand', /\bfont\s*:[^;\n]*\d(px|rem|em|pt)/i],
  ];

  it.each(patterns)('%s is never written outside src/theme.ts', (_name, pattern) => {
    expect(files.length).toBeGreaterThan(15);
    const found = files.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, index) => (pattern.test(line) ? [`${file}:${index + 1} ${line.trim()}`] : [])),
    );
    expect(found).toEqual([]);
  });
});

function contrast(one: string, two: string): number {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((start) => {
      const part = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [low, high] = [light(one), light(two)].sort((a, b) => a - b) as [number, number];
  return (high + 0.05) / (low + 0.05);
}
