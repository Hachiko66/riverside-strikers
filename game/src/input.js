// Keyboard and mouse state, in the game's logical 1280x720 coordinates.
// The canvas is scaled to the window, so mouse positions are mapped back
// through the same scale the renderer uses.
//
// Revision pass (7 Dec 2026): keys are now cleared when the window loses
// focus — before this, alt-tabbing away mid-sprint left the key held down
// and the controlled player kept running on return.

import { FIELD } from './config.js';

/** The keys the game listens to, by their event.code. */
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: FIELD.width / 2, y: FIELD.height / 2, down: false, clicked: false, clickX: 0, clickY: 0 };

  function onKeyDown(event) {
    if (MOVE_KEYS.includes(event.code) || event.code === 'Space') event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const offsetX = (rect.width - FIELD.width * scale) / 2;
    const offsetY = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }
  function onMouseMove(event) {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
  }
  function onMouseDown(event) {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
  }
  function onMouseUp() {
    mouse.down = false;
  }
  // Losing the window loses the key-up events with it: drop every held key
  // so nobody comes back to a player sprinting on their own.
  function onBlur() {
    keys.clear();
    pressed.clear();
    mouse.down = false;
    // A click that started before the blur must not land when focus returns.
    mouse.clicked = false;
  }

  canvas.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);
  canvas.setAttribute('tabindex', '0');

  return {
    keys,
    pressed,
    mouse,
    /** -1, 0 or 1 on each axis from the movement keys held down. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.sqrt(2);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    sprinting() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    /** True once for a key pressed since the last call to takePressed. */
    takePressed(code) {
      if (pressed.has(code)) {
        pressed.delete(code);
        return true;
      }
      return false;
    },
    takeClick() {
      if (mouse.clicked) {
        mouse.clicked = false;
        return { x: mouse.clickX, y: mouse.clickY };
      }
      return null;
    },
    clearPressed() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
