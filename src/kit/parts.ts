import { icon, type IconName } from './icons.ts';
import { onPress } from './press.ts';

export type ButtonKind = 'primary' | 'go' | 'stop' | 'plain';

/** Called for every press of every button, before its own action. */
let pressListener: (() => void) | null = null;
export function onAnyPress(listener: (() => void) | null): void {
  pressListener = listener;
}

export interface ButtonOptions {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  disabled?: boolean;
}

function makeButton(className: string, options: { onPress: () => void; disabled?: boolean }): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.disabled = options.disabled ?? false;
  onPress(button, () => {
    pressListener?.();
    options.onPress();
  });
  return button;
}

/** A big button with words on it. */
export function button(options: ButtonOptions): HTMLButtonElement {
  const element = makeButton(`button button-${options.kind ?? 'primary'}`, options);
  if (options.icon) element.append(icon(options.icon));
  const label = document.createElement('span');
  label.textContent = options.label;
  element.append(label);
  return element;
}

/** A square button with only a picture. The label is for screen readers. */
export function iconButton(options: ButtonOptions & { icon: IconName }): HTMLButtonElement {
  const element = makeButton(`button button-icon button-${options.kind ?? 'plain'}`, options);
  setIcon(element, options.icon, options.label);
  return element;
}

export function setIcon(element: HTMLButtonElement, name: IconName, label: string): void {
  element.replaceChildren(icon(name));
  element.setAttribute('aria-label', label);
  element.title = label;
}

export function text(tag: 'h1' | 'h2' | 'p', content: string, className = ''): HTMLElement {
  const element = document.createElement(tag);
  element.textContent = content;
  if (className) element.className = className;
  return element;
}

export function row(...children: (Node | null)[]): HTMLElement {
  return group('row', children);
}

export function panel(...children: (Node | null)[]): HTMLElement {
  return group('panel', children);
}

function group(className: string, children: (Node | null)[]): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  element.append(...children.filter((child) => child !== null));
  return element;
}

export interface ProgressBar {
  readonly element: HTMLElement;
  /** From 0 (empty) to 1 (full). */
  set(fraction: number): void;
}

export function progressBar(label: string, fraction = 0): ProgressBar {
  const element = document.createElement('div');
  element.className = 'progress';
  element.setAttribute('role', 'progressbar');
  element.setAttribute('aria-label', label);
  element.setAttribute('aria-valuemin', '0');
  element.setAttribute('aria-valuemax', '100');
  const fill = document.createElement('div');
  fill.className = 'progress-fill';
  element.append(fill);
  const set = (next: number) => {
    const safe = Number.isFinite(next) ? Math.min(1, Math.max(0, next)) : 0;
    fill.style.transform = `scaleX(${safe})`;
    element.setAttribute('aria-valuenow', String(Math.round(safe * 100)));
  };
  set(fraction);
  return { element, set };
}

export interface ScoreCounter {
  readonly element: HTMLElement;
  set(value: number): void;
}

export function scoreCounter(label: string, iconName: IconName, value = 0): ScoreCounter {
  const element = document.createElement('div');
  element.className = 'score';
  element.setAttribute('role', 'img');
  const number = document.createElement('span');
  number.className = 'score-number';
  element.append(icon(iconName), number);
  let shown: number | null = null;
  const set = (next: number) => {
    if (next === shown) return;
    const grew = shown !== null && next > shown;
    shown = next;
    number.textContent = String(next);
    element.setAttribute('aria-label', `${label}: ${next}`);
    if (grew) {
      // Restart the little bounce, even when two points come close together.
      number.classList.remove('is-bumped');
      void number.offsetWidth;
      number.classList.add('is-bumped');
    }
  };
  set(value);
  return { element, set };
}
