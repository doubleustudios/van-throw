/**
 * Makes a button act when it is let go. Sliding off before letting go cancels
 * the press, and sliding back on brings it back, the same for a mouse, a finger
 * and the keyboard.
 *
 * The browser's own click is not enough: a small wobble of a child's finger
 * cancels it, and holding Enter repeats it.
 */
export function onPress(button: HTMLButtonElement, act: () => void): void {
  let pointer: number | null = null;
  let key: string | null = null;

  const show = (pressed: boolean) => button.classList.toggle('is-pressed', pressed);
  const isOver = (event: PointerEvent) => {
    const box = button.getBoundingClientRect();
    return (
      event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom
    );
  };
  const cancel = () => {
    pointer = null;
    key = null;
    show(false);
  };

  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointer !== null || button.disabled) return;
    pointer = event.pointerId;
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      // Without capture, letting go outside simply never reaches the button.
    }
    show(true);
  });
  button.addEventListener('pointermove', (event) => {
    if (event.pointerId === pointer) show(isOver(event));
  });
  button.addEventListener('pointerup', (event) => {
    if (event.pointerId !== pointer) return;
    const inside = isOver(event);
    cancel();
    if (inside && !button.disabled) act();
  });
  button.addEventListener('pointercancel', cancel);
  button.addEventListener('lostpointercapture', () => {
    if (pointer !== null) cancel();
  });
  // Only for the keyboard. Safari on a Mac takes focus off a button as the mouse
  // presses it, which must not cancel the press.
  button.addEventListener('blur', () => {
    if (key !== null) cancel();
  });

  button.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (event.repeat || button.disabled) return;
    key = event.key;
    show(true);
  });
  button.addEventListener('keyup', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (event.key !== key) return;
    cancel();
    if (!button.disabled) act();
  });

  // Screen readers and other assistive tools click without a pointer or a key.
  button.addEventListener('click', (event) => {
    if (event.detail === 0 && !button.disabled) act();
  });
}
