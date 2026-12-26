export interface Joystick {
  readonly element: HTMLElement;
  /** Lets go, whatever the finger is doing. Call it when the screen goes away. */
  release(): void;
}

/**
 * A stick to push around with a thumb or the mouse. `onPush` hears how far it is
 * pushed, from -1 to 1: `x` to the right and `y` up. Letting go gives 0, 0. The
 * keyboard must be able to do the same, as nobody can reach this with Tab.
 */
export function joystick(onPush: (x: number, y: number) => void): Joystick {
  const element = document.createElement('div');
  element.className = 'joystick';
  element.setAttribute('aria-hidden', 'true');
  const knob = document.createElement('div');
  knob.className = 'joystick-knob';
  element.append(knob);
  let pointer: number | null = null;

  const push = (x: number, y: number) => {
    // Percentages of the knob itself, so this works at any size of screen.
    knob.style.transform = `translate(${x * 50}%, ${-y * 50}%)`;
    onPush(x, y);
  };
  const follow = (event: PointerEvent) => {
    const box = element.getBoundingClientRect();
    const reach = box.width * 0.36;
    const x = (event.clientX - box.left - box.width / 2) / reach;
    const y = (box.top + box.height / 2 - event.clientY) / reach;
    // Past the edge still counts as all the way, in the same direction.
    const far = Math.max(1, Math.hypot(x, y));
    push(x / far, y / far);
  };
  const release = () => {
    if (pointer === null) return;
    pointer = null;
    element.classList.remove('is-pushed');
    push(0, 0);
  };
  const letGo = (event: PointerEvent) => {
    if (event.pointerId === pointer) release();
  };

  element.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointer !== null) return;
    pointer = event.pointerId;
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      // Without capture, sliding off simply stops the stick from following.
    }
    element.classList.add('is-pushed');
    follow(event);
  });
  element.addEventListener('pointermove', (event) => {
    if (event.pointerId === pointer) follow(event);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    element.addEventListener(type, letGo);
  }
  return { element, release };
}
