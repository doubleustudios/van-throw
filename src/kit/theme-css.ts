type ThemeValue = string | number | { readonly [key: string]: ThemeValue };

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Group names are singular in CSS: colors.ink becomes --color-ink. */
const GROUPS: Record<string, string> = { colors: 'color', sizes: 'size' };

/** Turns the theme into CSS custom properties, e.g. { '--font-size-body': '32px' }. */
export function themeToCss(theme: { readonly [key: string]: ThemeValue }): Record<string, string> {
  const result: Record<string, string> = {};
  const visit = (value: ThemeValue, path: string[]) => {
    if (typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) visit(child, [...path, GROUPS[key] ?? kebab(key)]);
      return;
    }
    const name = `--${path.join('-')}`;
    if (typeof value === 'string') result[name] = value;
    else result[name] = name.endsWith('-ms') ? `${value}ms` : `${value}px`;
  };
  visit(theme, []);
  return result;
}

export function applyTheme(
  theme: { readonly [key: string]: ThemeValue },
  target: HTMLElement = document.documentElement,
): void {
  for (const [name, value] of Object.entries(themeToCss(theme))) target.style.setProperty(name, value);
}

/** A theme colour, written #rrggbb, as the number Phaser wants. */
export function toPhaserColor(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Theme colours are written as #rrggbb, not "${hex}".`);
  return Number.parseInt(hex.slice(1), 16);
}
