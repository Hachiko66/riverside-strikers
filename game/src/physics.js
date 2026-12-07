// The ball: flight, bounce, goals and kicks. The ball flies in two parts —
// its ground position (x, y) and its height (z), so a shot can rise over a
// defender and drop into the net while its shadow stays on the grass.
//
// Revision pass (7 Dec 2026): ballSpeed is now one shared helper (the
// pickup check in world.js and the speed ring in render.js used to compute
// the same hypotenuse twice), and the wall bounce keeps a named constant
// instead of a bare 0.62 in four places.

import { BALL, PITCH, STEP } from './config.js';

/** How much speed a wall bounce keeps (the rest is lost to the boards). */
const WALL_KEEP = 0.62;

/** Ground speed of the ball, in pixels per second. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function createBall() {
  return {
    x: PITCH.centerX,
    y: PITCH.centerY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    /** The player holding the ball, or null while it is loose. */
    owner: null,
    /** World time the current owner took the ball (first-touch rule). */
    heldAt: 0,
    lastTouch: null,
  };
}

function insideMouth(y) {
  return y > PITCH.goalTop && y < PITCH.goalBottom;
}

function bounceOffPost(ball, postX, postY) {
  const dx = ball.x - postX;
  const dy = ball.y - postY;
  const dist = Math.hypot(dx, dy);
  const min = BALL.radius + PITCH.postRadius;
  if (dist > 0 && dist < min) {
    const nx = dx / dist;
    const ny = dy / dist;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx -= 2 * dot * nx;
      ball.vy -= 2 * dot * ny;
    }
    ball.x = postX + nx * min;
    ball.y = postY + ny * min;
    return true;
  }
  return false;
}

/**
 * Move a loose ball one fixed step. Returns 'home-goal' when the ball
 * crosses the right goal line inside the mouth (Riverside score),
 * 'away-goal' for the left one, or null.
 */
export function stepBall(ball) {
  ball.x += ball.vx * STEP;
  ball.y += ball.vy * STEP;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * STEP;
    ball.vz -= BALL.gravity * STEP;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const drag = Math.max(0, 1 - BALL.friction * STEP);
  ball.vx *= drag;
  ball.vy *= drag;
  if (ballSpeed(ball) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // Goal mouths: a ball crossing the line inside the posts is a goal. This
  // check runs before the wall clamp below, so a goal is never bounced back.
  if (ball.x > PITCH.right && insideMouth(ball.y)) return 'home-goal';
  if (ball.x < PITCH.left && insideMouth(ball.y)) return 'away-goal';

  // The goal line outside the mouth is a wall, as are the touchlines.
  if (ball.x > PITCH.right - BALL.radius) {
    ball.x = PITCH.right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * WALL_KEEP;
  }
  if (ball.x < PITCH.left + BALL.radius) {
    ball.x = PITCH.left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * WALL_KEEP;
  }
  if (ball.y > PITCH.bottom - BALL.radius) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * WALL_KEEP;
  }
  if (ball.y < PITCH.top + BALL.radius) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * WALL_KEEP;
  }
  // The four posts are round and the ball bounces off them.
  bounceOffPost(ball, PITCH.left, PITCH.goalTop);
  bounceOffPost(ball, PITCH.left, PITCH.goalBottom);
  bounceOffPost(ball, PITCH.right, PITCH.goalTop);
  bounceOffPost(ball, PITCH.right, PITCH.goalBottom);
  return null;
}

/** A pass: the ball travels to `target` and arrives catchable, on the ground. */
export function kickPass(ball, from, target) {
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(BALL.passSpeed + dist * BALL.passSpeedPerPixel, 780);
  ball.owner = null;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.lastTouch = from;
}

/** A shot: the ball rises as it flies toward the goal mouth. */
export function kickShot(ball, from, targetX, targetY) {
  const dx = targetX - from.x;
  const dy = targetY - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.z = 2;
  ball.vz = BALL.shotRise;
  ball.vx = (dx / dist) * BALL.shotSpeed;
  ball.vy = (dy / dist) * BALL.shotSpeed;
  ball.lastTouch = from;
}

/** A loose tap when a tackle wins the ball: it pops free nearby. */
export function kickLoose(ball, from, angle, random) {
  ball.owner = null;
  ball.z = 0;
  ball.vz = 0;
  // The ball sprays off at an angle, so the tackle makes a genuine loose
  // ball instead of dropping at the tackled player's feet.
  const jitter = (random() - 0.5) * 1.6;
  ball.vx = Math.cos(angle + jitter) * BALL.looseKick;
  ball.vy = Math.sin(angle + jitter) * BALL.looseKick;
  ball.lastTouch = from;
}

/** Glue a held ball to its owner's feet, a step ahead of where they run. */
export function carryBall(ball, owner) {
  const lead = 16;
  const speed = Math.hypot(owner.vx, owner.vy);
  const nx = speed > 1 ? owner.vx / speed : owner.side === 'home' ? 1 : -1;
  const ny = speed > 1 ? owner.vy / speed : 0;
  ball.x = owner.x + nx * lead;
  ball.y = owner.y + ny * lead;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}
