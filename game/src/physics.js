// The ball: flight, bounce, goals and kicks. The ball flies in two parts —
// a ground position (x, y) and a height (z) — so a shot can climb over a
// defender and drop into the net while its shadow stays on the grass.

import { BALL, PITCH, STEP } from './config.js';

/** Speed a wall bounce keeps; the boards swallow the rest. */
const WALL_KEEP = 0.62;

/** Ground speed of the ball, pixels per second. */
export function ballSpeed(sphere) {
  const horizontal = sphere.vx;
  const vertical = sphere.vy;
  return Math.hypot(horizontal, vertical);
}

export function createBall() {
  const fresh = {
    x: PITCH.centerX,
    y: PITCH.centerY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    /** The player holding the ball, or null while it is loose. */
    owner: null,
    /** World time the current owner took the ball (the first-touch rule). */
    heldAt: 0,
    lastTouch: null,
  };
  return fresh;
}

function insideMouth(y) {
  const aboveTop = y > PITCH.goalTop;
  const belowBottom = y < PITCH.goalBottom;
  return aboveTop && belowBottom;
}

function bounceOffPost(sphere, postX, postY) {
  const deltaX = sphere.x - postX;
  const deltaY = sphere.y - postY;
  const distance = Math.hypot(deltaX, deltaY);
  const contact = BALL.radius + PITCH.postRadius;
  // Outside touching range — or exactly on the post — nothing happens.
  if (distance === 0 || distance >= contact) {
    return false;
  }
  const normalX = deltaX / distance;
  const normalY = deltaY / distance;
  const inward = sphere.vx * normalX + sphere.vy * normalY;
  if (inward < 0) {
    sphere.vx = sphere.vx - 2 * inward * normalX;
    sphere.vy = sphere.vy - 2 * inward * normalY;
  }
  sphere.x = postX + normalX * contact;
  sphere.y = postY + normalY * contact;
  return true;
}

function clampToWalls(sphere) {
  // The goal line outside the mouth is a wall, as are the touchlines.
  if (sphere.x > PITCH.right - BALL.radius) {
    sphere.x = PITCH.right - BALL.radius;
    sphere.vx = -Math.abs(sphere.vx) * WALL_KEEP;
  }
  if (sphere.x < PITCH.left + BALL.radius) {
    sphere.x = PITCH.left + BALL.radius;
    sphere.vx = Math.abs(sphere.vx) * WALL_KEEP;
  }
  if (sphere.y > PITCH.bottom - BALL.radius) {
    sphere.y = PITCH.bottom - BALL.radius;
    sphere.vy = -Math.abs(sphere.vy) * WALL_KEEP;
  }
  if (sphere.y < PITCH.top + BALL.radius) {
    sphere.y = PITCH.top + BALL.radius;
    sphere.vy = Math.abs(sphere.vy) * WALL_KEEP;
  }
  // The four posts are round and the ball bounces off them.
  bounceOffPost(sphere, PITCH.left, PITCH.goalTop);
  bounceOffPost(sphere, PITCH.left, PITCH.goalBottom);
  bounceOffPost(sphere, PITCH.right, PITCH.goalTop);
  bounceOffPost(sphere, PITCH.right, PITCH.goalBottom);
}

/**
 * Move a loose ball one fixed step. Returns 'home-goal' when the ball
 * crosses the right goal line inside the mouth (Riverside score),
 * 'away-goal' for the left one, or null.
 */
export function stepBall(sphere) {
  sphere.x = sphere.x + sphere.vx * STEP;
  sphere.y = sphere.y + sphere.vy * STEP;
  const airborne = sphere.z > 0 || sphere.vz !== 0;
  if (airborne) {
    sphere.z = sphere.z + sphere.vz * STEP;
    sphere.vz = sphere.vz - BALL.gravity * STEP;
    if (sphere.z <= 0) {
      sphere.z = 0;
      sphere.vz = 0;
    }
  }
  let drag = 1 - BALL.friction * STEP;
  if (drag < 0) {
    drag = 0;
  }
  sphere.vx = sphere.vx * drag;
  sphere.vy = sphere.vy * drag;
  const moving = ballSpeed(sphere);
  if (moving < BALL.stopSpeed) {
    sphere.vx = 0;
    sphere.vy = 0;
  }

  // Goal mouths first: a ball crossing the line inside the posts is a goal,
  // and this check runs before the wall clamp so a goal is never bounced back.
  if (sphere.x > PITCH.right && insideMouth(sphere.y)) {
    return 'home-goal';
  }
  if (sphere.x < PITCH.left && insideMouth(sphere.y)) {
    return 'away-goal';
  }

  clampToWalls(sphere);
  return null;
}

/** A pass: the ball runs to `target` and arrives catchable, on the ground. */
export function kickPass(sphere, from, target) {
  const deltaX = target.x - from.x;
  const deltaY = target.y - from.y;
  let distance = Math.hypot(deltaX, deltaY);
  if (distance === 0) {
    distance = 1;
  }
  const rawSpeed = BALL.passSpeed + distance * BALL.passSpeedPerPixel;
  const speed = Math.min(rawSpeed, 780);
  sphere.owner = null;
  sphere.z = 0;
  sphere.vz = 0;
  sphere.vx = (deltaX / distance) * speed;
  sphere.vy = (deltaY / distance) * speed;
  sphere.lastTouch = from;
}

/** A shot: the ball rises as it flies toward the goal mouth. */
export function kickShot(sphere, from, targetX, targetY) {
  const deltaX = targetX - from.x;
  const deltaY = targetY - from.y;
  let distance = Math.hypot(deltaX, deltaY);
  if (distance === 0) {
    distance = 1;
  }
  sphere.owner = null;
  sphere.z = 2;
  sphere.vz = BALL.shotRise;
  sphere.vx = (deltaX / distance) * BALL.shotSpeed;
  sphere.vy = (deltaY / distance) * BALL.shotSpeed;
  sphere.lastTouch = from;
}

/** A loose tap when a tackle wins the ball: it pops free nearby. */
export function kickLoose(sphere, from, angle, random) {
  sphere.owner = null;
  sphere.z = 0;
  sphere.vz = 0;
  // The spray angle keeps the tackle honest: the ball comes off at an
  // angle instead of dropping at the tackled player's feet.
  const jitter = (random() - 0.5) * 1.6;
  const spray = angle + jitter;
  sphere.vx = Math.cos(spray) * BALL.looseKick;
  sphere.vy = Math.sin(spray) * BALL.looseKick;
  sphere.lastTouch = from;
}

/** Stick a held ball to its owner's feet, a step ahead of where they run. */
export function carryBall(sphere, owner) {
  const ahead = 16;
  const pace = Math.hypot(owner.vx, owner.vy);
  const moving = pace > 1;
  let dirX = 0;
  let dirY = 0;
  if (moving) {
    dirX = owner.vx / pace;
    dirY = owner.vy / pace;
  } else {
    const facing = owner.side === 'home' ? 1 : -1;
    dirX = facing;
    dirY = 0;
  }
  sphere.x = owner.x + dirX * ahead;
  sphere.y = owner.y + dirY * ahead;
  sphere.z = 0;
  sphere.vx = 0;
  sphere.vy = 0;
  sphere.vz = 0;
}
