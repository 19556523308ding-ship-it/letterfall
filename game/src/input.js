// Keyboard and mouse, read as actions the loop consumes: the world never sees a key code,
// only "move left", "bank the rack", and the rest. Mouse position steers the rack directly;
// arrow keys and A/D do the same. Enter starts and banks, Backspace drops a letter, P pauses.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BANK = 4;
export const ACTION_DROP = 8;
export const ACTION_RESTART = 16;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseX = null;

  function keyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'Enter') actions |= ACTION_BANK;
    if (event.code === 'Backspace') actions |= ACTION_DROP;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (['ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  }

  function keyUp(event) {
    keys.delete(event.code);
  }

  function mouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * FIELD.width;
  }

  function mouseLeave() {
    mouseX = null;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousemove', mouseMove);
  canvas.addEventListener('mouseleave', mouseLeave);

  /** -1, 0 or 1 from the keys; the mouse, when it is over the canvas, steers instead. */
  function direction(trayCentre) {
    if (mouseX !== null) {
      if (mouseX > trayCentre + 12) return 1;
      if (mouseX < trayCentre - 12) return -1;
      return 0;
    }
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    return (right ? 1 : 0) - (left ? 1 : 0);
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { direction, takeActions };
}
