// Keyboard and mouse, translated into the game's logical 1280x720 space.
// The canvas is scaled to fit the window, so mouse positions are mapped
// back through the renderer's own scale and offset. Held keys are dropped
// when the window loses focus: without that, alt-tabbing away mid-sprint
// left the key stuck down and the player kept running on return.

import { FIELD } from './config.js';

/** Movement keys, by event.code. */
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** The four directions, as the codes that drive each one. */
const DIRECTION_KEYS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
};

export function createInput(canvas) {
  const held = new Set();
  const fresh = new Set();
  const mouse = { x: FIELD.width / 2, y: FIELD.height / 2, down: false, clicked: false, clickX: 0, clickY: 0 };

  function keyDown(event) {
    if (MOVE_KEYS.includes(event.code) || event.code === 'Space') event.preventDefault();
    if (!event.repeat) fresh.add(event.code);
    held.add(event.code);
  }
  function keyUp(event) {
    held.delete(event.code);
  }
  function toGame(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const offsetX = (rect.width - FIELD.width * scale) / 2;
    const offsetY = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }
  function mouseMove(event) {
    const at = toGame(event.clientX, event.clientY);
    mouse.x = at.x;
    mouse.y = at.y;
  }
  function mouseDown(event) {
    const at = toGame(event.clientX, event.clientY);
    mouse.x = at.x;
    mouse.y = at.y;
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = at.x;
    mouse.clickY = at.y;
  }
  function mouseUp() {
    mouse.down = false;
  }
  // Losing the window loses the key-up events along with it: clear every
  // held key, and swallow a click that started before the blur so it
  // cannot land when focus comes back.
  function loseFocus() {
    held.clear();
    fresh.clear();
    mouse.down = false;
    mouse.clicked = false;
  }

  canvas.addEventListener('keydown', keyDown);
  canvas.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousemove', mouseMove);
  canvas.addEventListener('mousedown', mouseDown);
  canvas.addEventListener('mouseup', mouseUp);
  window.addEventListener('blur', loseFocus);
  canvas.setAttribute('tabindex', '0');

  function anyHeld(codes) {
    return codes.some((code) => held.has(code));
  }

  return {
    keys: held,
    pressed: fresh,
    mouse,
    /** -1, 0 or 1 on each axis from the movement keys currently held. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (anyHeld(DIRECTION_KEYS.left)) x -= 1;
      if (anyHeld(DIRECTION_KEYS.right)) x += 1;
      if (anyHeld(DIRECTION_KEYS.up)) y -= 1;
      if (anyHeld(DIRECTION_KEYS.down)) y += 1;
      if (x !== 0 && y !== 0) {
        // Diagonals run at the same speed as straight lines.
        const inv = 1 / Math.sqrt(2);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    sprinting() {
      // Either shift key counts; the lock itself lives on the player.
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    /** True once for a key pressed since the last takePressed call. */
    takePressed(code) {
      if (fresh.has(code)) {
        fresh.delete(code);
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
      fresh.clear();
      mouse.clicked = false;
    },
  };
}
