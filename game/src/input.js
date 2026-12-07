// Keyboard and mouse, translated into the game's logical 1280x720 space.
// The canvas is scaled to fit the window, so mouse positions are mapped
// back through the renderer's own scale and offset. Held keys are dropped
// when the window loses focus: without that, alt-tabbing away mid-sprint
// left the key stuck down and the player kept running on return.

import { FIELD } from './config.js';

/** Movement keys, by event.code. */
const MOVEMENT_CODES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** The four directions, as the codes that drive each one. */
const DIRECTION_CODES = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
};

export function createInput(canvas) {
  const downKeys = new Set();
  const justPressed = new Set();
  const pointer = { x: FIELD.width / 2, y: FIELD.height / 2, down: false, clicked: false, clickX: 0, clickY: 0 };

  function onKeyDown(event) {
    const relevant = MOVEMENT_CODES.includes(event.code) || event.code === 'Space';
    if (relevant) {
      event.preventDefault();
    }
    if (event.repeat === false) {
      justPressed.add(event.code);
    }
    downKeys.add(event.code);
  }
  function onKeyUp(event) {
    downKeys.delete(event.code);
  }
  function toGame(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const offsetX = (rect.width - FIELD.width * scale) / 2;
    const offsetY = (rect.height - FIELD.height * scale) / 2;
    const gameX = (clientX - rect.left - offsetX) / scale;
    const gameY = (clientY - rect.top - offsetY) / scale;
    return { x: gameX, y: gameY };
  }
  function onMouseMove(event) {
    const at = toGame(event.clientX, event.clientY);
    pointer.x = at.x;
    pointer.y = at.y;
  }
  function onMouseDown(event) {
    const at = toGame(event.clientX, event.clientY);
    pointer.x = at.x;
    pointer.y = at.y;
    pointer.down = true;
    pointer.clicked = true;
    pointer.clickX = at.x;
    pointer.clickY = at.y;
  }
  function onMouseUp() {
    pointer.down = false;
  }
  // Losing the window loses the key-up events along with it: clear every
  // held key, and swallow a click that started before the blur so it
  // cannot land when focus comes back.
  function onBlur() {
    downKeys.clear();
    justPressed.clear();
    pointer.down = false;
    pointer.clicked = false;
  }

  canvas.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);
  canvas.setAttribute('tabindex', '0');

  function anyDown(codes) {
    let found = false;
    for (const code of codes) {
      if (downKeys.has(code)) {
        found = true;
      }
    }
    return found;
  }

  return {
    keys: downKeys,
    pressed: justPressed,
    mouse: pointer,
    /** -1, 0 or 1 on each axis from the movement keys currently held. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (anyDown(DIRECTION_CODES.left)) {
        x = x - 1;
      }
      if (anyDown(DIRECTION_CODES.right)) {
        x = x + 1;
      }
      if (anyDown(DIRECTION_CODES.up)) {
        y = y - 1;
      }
      if (anyDown(DIRECTION_CODES.down)) {
        y = y + 1;
      }
      if (x !== 0 && y !== 0) {
        // Diagonals run at the same speed as straight lines.
        const inv = 1 / Math.sqrt(2);
        x = x * inv;
        y = y * inv;
      }
      return { x, y };
    },
    sprinting() {
      // Either shift key counts; the lock itself lives on the player.
      const shiftCodes = ['ShiftLeft', 'ShiftRight'];
      return anyDown(shiftCodes);
    },
    /** True once for a key pressed since the last takePressed call. */
    takePressed(code) {
      if (justPressed.has(code)) {
        justPressed.delete(code);
        return true;
      }
      return false;
    },
    takeClick() {
      if (pointer.clicked) {
        pointer.clicked = false;
        const spot = { x: pointer.clickX, y: pointer.clickY };
        return spot;
      }
      return null;
    },
    clearPressed() {
      justPressed.clear();
      pointer.clicked = false;
    },
  };
}
