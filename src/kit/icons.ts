/** Simple line icons. They take the colour of the text around them. */
const PATHS = {
  play: '<path d="M8 5.2v13.6a1 1 0 0 0 1.5.9l11-6.8a1 1 0 0 0 0-1.8l-11-6.8A1 1 0 0 0 8 5.2Z" fill="currentColor"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14" stroke-width="4"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  close: '<path d="M6 6l12 12M18 6L6 18" stroke-width="3"/>',
  home: '<path d="M4 11.5 12 4.5l8 7M6.5 10v9h11v-9"/>',
  again: '<path d="M19 12a7 7 0 1 1-2.2-5.1M19.5 3.5v4.2h-4.2"/>',
  speak:
    '<path d="M4 9.5v5h3.5L13 19V5L7.5 9.5H4Z" fill="currentColor"/><path d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.2a8.2 8.2 0 0 1 0 11.6"/>',
  soundOn: '<path d="M9 17.5V6l10-2v11.5"/><circle cx="6.5" cy="17.5" r="2.5" fill="currentColor"/><circle cx="16.5" cy="15.5" r="2.5" fill="currentColor"/>',
  soundOff:
    '<path d="M9 17.5V6l10-2v11.5"/><circle cx="6.5" cy="17.5" r="2.5" fill="currentColor"/><circle cx="16.5" cy="15.5" r="2.5" fill="currentColor"/><path d="M3.5 3.5l17 17" stroke-width="3"/>',
  turn: '<rect x="3" y="8" width="18" height="12" rx="2.5"/><path d="M8 4.5A9 9 0 0 1 16 4l-2-2M16 4l-2 2"/>',
  /** A ball on its way, with lines behind it. */
  throw: '<circle cx="16" cy="8" r="5" fill="currentColor"/><path d="M9.5 14.500 4 20M7.500 10.500 3.500 14.500M13.500 16.500 9.500 20.500"/>',
  star: '<path d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8L12 3Z" fill="currentColor"/>',
  heart: '<path d="M12 20C5 15.2 3 11.8 3 8.800A4.8 4.8 0 0 1 12 6.600a4.8 4.8 0 0 1 9 2.200c0 3-2 6.4-9 11.200Z" fill="currentColor"/>',
  coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5" fill="currentColor"/>',
  fish: '<path d="M2.5 12c2.6-4.4 6-6.2 9.4-6.2 2.6 0 4.7 1.4 6 3.4L22 6v12l-4.1-3.2c-1.3 2-3.4 3.4-6 3.4-3.4 0-6.8-1.8-9.4-6.200Z" fill="currentColor"/>',
  smile:
    '<circle cx="12" cy="12" r="9.2"/><path d="M6.600 9.800c.7-1.500 2.300-1.500 3 0M14.400 9.800c.7-1.500 2.300-1.500 3 0"/><path d="M6.800 13.200h10.400a5.2 5.2 0 0 1-10.400 0Z" fill="currentColor"/>',
  monkey:
    '<circle cx="3.900" cy="11" r="2.400"/><circle cx="20.100" cy="11" r="2.400"/><path d="M6 11a6 6.500 0 0 1 12 0c1 1.200 1.500 2.500 1.500 3.800 0 3.400-3.400 5.700-7.500 5.700s-7.500-2.300-7.500-5.700c0-1.300.5-2.600 1.500-3.800Z"/><path d="M9.500 10.300v.8M14.500 10.300v.8" stroke-width="2.800"/><path d="M8.200 15.200h7.600a3.800 3 0 0 1-7.600 0Z" fill="currentColor"/>',
} as const;

export type IconName = keyof typeof PATHS;

export const iconNames = Object.keys(PATHS) as IconName[];

export function icon(name: IconName): HTMLElement {
  const holder = document.createElement('span');
  holder.className = 'icon';
  holder.setAttribute('aria-hidden', 'true');
  holder.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`;
  return holder;
}
