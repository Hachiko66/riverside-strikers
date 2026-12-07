// The match: phases, the clock, kickoffs, goals, tackles, stamina and the
// crowd. One fixed step moves the whole world; the renderer only draws it.
// Phases run title → play → goal (celebration) → play … → over (full time).
//
// The random draws here are load-bearing: crowd seats are dealt in a fixed
// order at creation, confetti bursts in a fixed order per goal, and the
// tackle roll happens at a fixed point in the step. Keep the sequence of
// draws the same and a seed replays the same match.

import {
  AI,
  BALL,
  BEST_KEY,
  CELEBRATION_SECONDS,
  MATCH_SECONDS,
  PALETTE,
  PITCH,
  PLAYER,
  STAMINA,
  STEP,
} from './config.js';
import { createRandom, rangeRandom } from './random.js';
import { ballSpeed, createBall, carryBall, kickLoose, kickPass, kickShot, stepBall } from './physics.js';
import { attackGoalX, createTeams, resetPositions } from './teams.js';
import { autopilotDecision, bestPassTarget, decidePlayer } from './ai.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_OVER = 'over';

const CROWD_SEATS = 260;
const CONFETTI_PIECES = 90;

/** Deal the crowd: 260 seats around the stands, colours and bounce phases from the seeded stream. */
function dealCrowd(random) {
  const seats = [];
  for (let i = 0; i < CROWD_SEATS; i++) {
    const side = Math.floor(random() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) {
      x = 30 + random() * 1220;
      y = 14 + random() * 52;
    } else if (side === 1) {
      x = 30 + random() * 1220;
      y = 654 + random() * 52;
    } else if (side === 2) {
      x = 16 + random() * 46;
      y = 90 + random() * 540;
    } else {
      x = 1218 + random() * 46;
      y = 90 + random() * 540;
    }
    seats.push({
      x,
      y,
      color: PALETTE.crowd[Math.floor(random() * PALETTE.crowd.length)],
      bounce: random() * Math.PI * 2,
      size: 5 + random() * 3,
    });
  }
  return seats;
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const world = {
    seed,
    random,
    teams: createTeams(seed),
    ball: createBall(),
    phase: PHASE_TITLE,
    paused: false,
    muted: false,
    clock: MATCH_SECONDS,
    time: 0,
    celebration: 0,
    lastScorer: null,
    controlled: null,
    crowd: dealCrowd(random),
    excitement: 0.15,
    confetti: [],
    events: [],
    shotsTaken: 0,
    passesMade: 0,
    tacklesMade: 0,
    /** Queued human intents: a pass or shot pressed during the first touch. */
    pendingPass: null,
    pendingShot: null,
    best: null,
  };
  try {
    world.best = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
  } catch {
    world.best = null;
  }
  resetPositions(world.teams, 'home');
  world.controlled = world.teams.home.players.find((p) => p.role === 'FW');
  world.ball.owner = world.controlled;
  world.ball.heldAt = 0;
  carryBall(world.ball, world.controlled);
  return world;
}

function logEvent(world, type, detail) {
  world.events.push({ t: MATCH_SECONDS - world.clock, type, detail });
}

function saveBest(world) {
  const home = world.teams.home.score;
  const away = world.teams.away.score;
  const result = { home, away, when: Date.now() };
  const better =
    !world.best ||
    home - away > world.best.home - world.best.away ||
    (home - away === world.best.home - world.best.away && home > world.best.home);
  if (better) {
    world.best = result;
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify(result));
    } catch {
      // Storage unavailable (private mode, file sandbox): the match still ends.
    }
  }
  return result;
}

export function startMatch(world) {
  world.teams.home.score = 0;
  world.teams.away.score = 0;
  world.clock = MATCH_SECONDS;
  world.events = [];
  world.shotsTaken = 0;
  world.passesMade = 0;
  world.tacklesMade = 0;
  world.excitement = 0.25;
  world.confetti = [];
  kickoff(world, 'home');
  world.phase = PHASE_PLAY;
  logEvent(world, 'kickoff', 'Riverside kick off');
}

export function kickoff(world, side) {
  resetPositions(world.teams, side);
  world.ball = createBall();
  const forward = world.teams[side].players.find((p) => p.role === 'FW');
  world.ball.owner = forward;
  world.ball.heldAt = world.time;
  carryBall(world.ball, forward);
  world.controlled = side === 'home' ? forward : nearestHomeToBall(world);
  world.lastScorer = null;
  // A queued pass or shot belongs to the phase that ended: drop it here so
  // it cannot fire on the first touch of the restart.
  world.pendingPass = null;
  world.pendingShot = null;
}

function nearestHomeToBall(world) {
  let best = null;
  let bestDist = Infinity;
  for (const p of world.teams.home.players) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function pickControlled(world) {
  const ball = world.ball;
  if (ball.owner !== null && ball.owner.side === 'home') return ball.owner;
  return nearestHomeToBall(world);
}

/** Which teammate the carrier passes to when the player clicks the pitch. */
export function passTargetToward(world, carrier, x, y) {
  const mates = world.teams[carrier.side].players.filter((p) => p !== carrier && p.role !== 'GK');
  const dx = x - carrier.x;
  const dy = y - carrier.y;
  const clickDist = Math.hypot(dx, dy);
  if (clickDist < 10 || mates.length === 0) return bestPassTarget(world, carrier);
  const nx = dx / clickDist;
  const ny = dy / clickDist;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const mx = mate.x - carrier.x;
    const my = mate.y - carrier.y;
    const md = Math.hypot(mx, my) || 1;
    const align = (mx / md) * nx + (my / md) * ny;
    const score = align * 2 - md / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return bestScore > -0.4 ? best : bestPassTarget(world, carrier);
}

function firstTouchDone(world) {
  return world.time - (world.ball.heldAt ?? -99) >= AI.firstTouchSeconds;
}

function doPass(world, carrier, target) {
  if (!target) return;
  if (!firstTouchDone(world)) return;
  kickPass(world.ball, carrier, target);
  world.passesMade += 1;
  logEvent(world, 'pass', `${carrier.name} to ${target.name}`);
}

function doShoot(world, carrier, targetX, targetY) {
  if (!firstTouchDone(world)) return;
  kickShot(world.ball, carrier, targetX, targetY);
  world.shotsTaken += 1;
  logEvent(world, 'shot', `${carrier.name} shoots`);
}

function celebrateGoal(world, scoringSide) {
  const scorer = scoringSide === 'home' ? world.teams.home : world.teams.away;
  scorer.score += 1;
  world.phase = PHASE_GOAL;
  world.celebration = CELEBRATION_SECONDS;
  world.excitement = 1;
  world.lastScorer = scoringSide;
  world.confetti = [];
  for (let i = 0; i < CONFETTI_PIECES; i++) {
    world.confetti.push({
      x: PITCH.centerX + rangeRandom(world.random, -250, 250),
      y: PITCH.centerY - 120 - world.random() * 160,
      vx: rangeRandom(world.random, -80, 80),
      vy: rangeRandom(world.random, 40, 160),
      color: PALETTE.confetti[Math.floor(world.random() * PALETTE.confetti.length)],
      size: 4 + world.random() * 5,
      spin: world.random() * Math.PI * 2,
    });
  }
  logEvent(world, 'goal', `${scorer.kit.name} score — ${world.teams.home.score}:${world.teams.away.score}`);
}

function updateCrowd(world, dt) {
  world.excitement = Math.max(0.12, world.excitement - dt * 0.22);
  for (const piece of world.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 60 * dt;
    piece.spin += dt * 6;
  }
  world.confetti = world.confetti.filter((p) => p.y < 720);
}

function movePlayer(player, vx, vy, dt, sprinting) {
  const speed = Math.hypot(vx, vy);
  const max = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  const scale = speed > max ? max / speed : 1;
  player.vx = vx * scale;
  player.vy = vy * scale;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(PITCH.left - 26, Math.min(PITCH.right + 26, player.x));
  player.y = Math.max(PITCH.top - 26, Math.min(PITCH.bottom + 26, player.y));
}

function updateStamina(player, sprinting, dt) {
  if (sprinting && !player.sprintLocked) {
    player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
    if (player.stamina <= 0) player.sprintLocked = true;
  } else {
    player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * dt);
    if (player.stamina > STAMINA.floor + 10) player.sprintLocked = false;
  }
}

function tryPickup(world) {
  const ball = world.ball;
  if (ball.owner !== null || ball.z > 26) return;
  const speed = ballSpeed(ball);
  for (const side of ['home', 'away']) {
    for (const player of world.teams[side].players) {
      if (world.time < (player.noPickupUntil ?? 0)) continue;
      // A goalkeeper reads a shot and can hold one: bigger reach, faster ball.
      // Outfield players only trap a ball travelling under 620 px/s; a
      // keeper stretches to 820, which is why most driven shots are saved.
      const reach = player.role === 'GK' ? PLAYER.radius + BALL.radius + 14 : PLAYER.radius + BALL.radius + 5;
      const catchSpeed = player.role === 'GK' ? 820 : 620;
      const d = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (d < reach && speed < catchSpeed) {
        ball.owner = player;
        ball.heldAt = world.time;
        ball.lastTouch = player;
        carryBall(ball, player);
        return;
      }
    }
  }
}

function tryTackles(world, dt) {
  const ball = world.ball;
  if (ball.owner === null) return;
  const owner = ball.owner;
  const foes = world.teams[owner.side === 'home' ? 'away' : 'home'].players;
  for (const foe of foes) {
    foe.tackleCooldown = Math.max(0, foe.tackleCooldown - dt);
    const d = Math.hypot(foe.x - owner.x, foe.y - owner.y);
    if (d < PLAYER.tackleRadius && foe.tackleCooldown <= 0) {
      foe.tackleTimer += dt;
      if (foe.tackleTimer >= PLAYER.tackleTime) {
        foe.tackleTimer = 0;
        if (world.random() < PLAYER.tackleSuccess) {
          foe.tackleCooldown = PLAYER.tackleCooldown;
          const angle = Math.atan2(owner.y - foe.y, owner.x - foe.x);
          kickLoose(ball, foe, angle, world.random);
          // The tackled player is beaten: they cannot collect the loose
          // ball for half a second, so a tackle really turns the ball over.
          owner.noPickupUntil = world.time + 0.5;
          world.tacklesMade += 1;
          logEvent(world, 'tackle', `${foe.name} wins it from ${owner.name}`);
          return;
        }
        // The tackle fails: the defender stumbles and the carrier gets away.
        foe.tackleCooldown = PLAYER.stumbleSeconds;
      }
    } else {
      foe.tackleTimer = 0;
    }
  }
}

function stepCelebration(world) {
  world.celebration -= STEP;
  // Players drift back toward their spots while the crowd celebrates.
  for (const side of ['home', 'away']) {
    for (const p of world.teams[side].players) {
      const dx = p.homeX - p.x;
      const dy = p.homeY - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        p.x += (dx / d) * 60 * STEP;
        p.y += (dy / d) * 60 * STEP;
      }
    }
  }
  if (world.celebration <= 0) {
    kickoff(world, world.lastScorer === 'home' ? 'away' : 'home');
    world.phase = PHASE_PLAY;
  }
}

function fireQueued(world) {
  const ball = world.ball;
  if (world.pendingPass) {
    if (world.time > world.pendingPass.until) world.pendingPass = null;
    else if (ball.owner !== null && ball.owner.side === 'home') {
      const target = passTargetToward(world, ball.owner, world.pendingPass.x, world.pendingPass.y);
      const before = world.passesMade;
      doPass(world, ball.owner, target);
      if (world.passesMade > before) world.pendingPass = null;
    }
  }
  if (world.pendingShot) {
    if (world.time > world.pendingShot.until) world.pendingShot = null;
    else if (ball.owner !== null && ball.owner.side === 'home') {
      const owner = ball.owner;
      const goalX = attackGoalX('home');
      const corner = owner.y < PITCH.centerY ? PITCH.goalBottom - 26 : PITCH.goalTop + 26;
      const before = world.shotsTaken;
      doShoot(world, owner, goalX, corner);
      if (world.shotsTaken > before) world.pendingShot = null;
    }
  }
}

function decideHuman(world, player, input) {
  const ball = world.ball;
  const move = input.moveVector();
  const sprinting = input.sprinting() && !player.sprintLocked;
  const speed = (sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * (ball.owner === player ? PLAYER.dribbleFactor : 1);
  const decision = { mx: move.x * speed, my: move.y * speed, sprint: sprinting, pass: null, shoot: false };
  if (ball.owner === player) {
    // A press queues the intent: it fires once the first touch is done,
    // so a tap during a fresh reception is never swallowed.
    if (input.takePressed('Space')) {
      world.pendingShot = { until: world.time + 0.6 };
    } else if (input.takePressed('KeyX')) {
      world.pendingPass = { x: player.x + (attackGoalX('home') - player.x), y: player.y, until: world.time + 0.6 };
    }
    const click = input.takeClick();
    if (click) world.pendingPass = { x: click.x, y: click.y, until: world.time + 0.6 };
  }
  return decision;
}

/**
 * One fixed step of the match. `input` is the human input state (or null for
 * a staged scene); `autopilot` drives the controlled player when true.
 * Returns a list of momentary events for the sound layer.
 */
export function stepWorld(world, input, autopilot) {
  const sounds = [];
  updateCrowd(world, STEP);

  if (world.phase === PHASE_GOAL) {
    stepCelebration(world);
    return sounds;
  }
  if (world.phase !== PHASE_PLAY || world.paused) return sounds;

  world.clock -= STEP;
  world.time += STEP;
  if (world.clock <= 0) {
    world.clock = 0;
    world.phase = PHASE_OVER;
    world.result = saveBest(world);
    sounds.push('whistle-fulltime');
    logEvent(world, 'fulltime', `Full time ${world.teams.home.score}:${world.teams.away.score}`);
    return sounds;
  }

  const ball = world.ball;
  const controlled = pickControlled(world);
  world.controlled = controlled;

  // Queued human intents fire as soon as the carrier's first touch is done.
  fireQueued(world);

  for (const side of ['home', 'away']) {
    for (const player of world.teams[side].players) {
      let decision;
      const isControlled = player === controlled;
      if (isControlled && !autopilot && input) {
        decision = decideHuman(world, player, input);
      } else if (isControlled && autopilot) {
        decision = autopilotDecision(world, player, STEP);
      } else {
        decision = decidePlayer(world, player, STEP);
      }
      const sprinting = decision.sprint && player.stamina > 0 && !player.sprintLocked;
      movePlayer(player, decision.mx, decision.my, STEP, sprinting);
      updateStamina(player, sprinting, STEP);
      if (ball.owner === player) {
        if (decision.shoot) {
          doShoot(world, player, decision.shoot.x, decision.shoot.y);
          sounds.push('kick');
        } else if (decision.pass) {
          doPass(world, player, decision.pass);
          sounds.push('pass');
        }
      }
    }
  }

  if (ball.owner !== null) {
    carryBall(ball, ball.owner);
  } else {
    const goal = stepBall(ball);
    if (goal === 'home-goal') {
      celebrateGoal(world, 'home');
      sounds.push('goal');
      return sounds;
    }
    if (goal === 'away-goal') {
      celebrateGoal(world, 'away');
      sounds.push('goal');
      return sounds;
    }
    tryPickup(world);
  }
  tryTackles(world, STEP);
  return sounds;
}

export function clockString(world) {
  const total = Math.max(0, Math.ceil(world.clock));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function scoreString(world) {
  return `${world.teams.home.score} : ${world.teams.away.score}`;
}

/** A small plain snapshot for playtests and the status line. */
export function worldState(world) {
  return {
    phase: world.phase,
    clock: Number(world.clock.toFixed(2)),
    scoreHome: world.teams.home.score,
    scoreAway: world.teams.away.score,
    ballOwner: world.ball.owner ? world.ball.owner.id : null,
    ballX: Math.round(world.ball.x),
    ballY: Math.round(world.ball.y),
    controlled: world.controlled ? world.controlled.id : null,
    passes: world.passesMade,
    shots: world.shotsTaken,
    tackles: world.tacklesMade,
    events: world.events.length,
  };
}
