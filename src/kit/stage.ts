import { fitGame, type Fit } from './fit.ts';

export interface Stage {
  /** Holds the canvas and the interface, always 16:9 and centred. */
  readonly root: HTMLElement;
  /** Where Phaser puts its canvas. */
  readonly canvasHost: HTMLElement;
  /** Where HTML goes. Laid out in game units, so 100px here is 100 game units. */
  readonly ui: HTMLElement;
  readonly fit: Fit;
  /** Called now and whenever the window, or the screen it is on, changes. */
  onFit(listener: (fit: Fit) => void): void;
}

/** Puts the game area on the page and keeps the canvas and HTML the same size. */
export function createStage(size: { width: number; height: number }, parent: HTMLElement = document.body): Stage {
  const root = document.createElement('main');
  root.className = 'stage';
  const canvasHost = document.createElement('div');
  canvasHost.className = 'stage-canvas';
  const ui = document.createElement('div');
  ui.className = 'stage-ui';
  ui.style.width = `${size.width}px`;
  ui.style.height = `${size.height}px`;
  root.append(canvasHost, ui);
  parent.append(root);

  const listeners: ((fit: Fit) => void)[] = [];
  const measure = () =>
    fitGame(window.innerWidth, window.innerHeight, window.devicePixelRatio, size.width, size.height);
  let fit = measure();

  const update = () => {
    fit = measure();
    root.style.width = `${fit.cssWidth}px`;
    root.style.height = `${fit.cssHeight}px`;
    ui.style.transform = `scale(${fit.scale})`;
    for (const listener of listeners) listener(fit);
  };
  update();
  window.addEventListener('resize', update);

  // Dragging the window to a sharper screen changes the ratio but not the size.
  const watchPixelRatio = () => {
    if (!window.matchMedia) return;
    const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    query.addEventListener?.(
      'change',
      () => {
        update();
        watchPixelRatio();
      },
      { once: true },
    );
  };
  watchPixelRatio();

  // A long press or a drag on a touch screen should never open a browser menu.
  root.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    root,
    canvasHost,
    ui,
    get fit() {
      return fit;
    },
    onFit(listener) {
      listeners.push(listener);
      listener(fit);
    },
  };
}
