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
function seatCrowd(random) {
  const seats = [];
  for (let i = 0; i < CROWD_SEATS; i = i + 1) {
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
    const colorIndex = Math.floor(random() * PALETTE.crowd.length);
    const seat = {
      x,
      y,
      color: PALETTE.crowd[colorIndex],
      bounce: random() * Math.PI * 2,
      size: 5 + random() * 3,
    };
    seats.push(seat);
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
    crowd: seatCrowd(random),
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
    const stored = localStorage.getItem(BEST_KEY) || 'null';
    world.best = JSON.parse(stored);
  } catch {
    world.best = null;
  }
  resetPositions(world.teams, 'home');
  const forward = world.teams.home.players.find((p) => p.role === 'FW');
  world.controlled = forward;
  world.ball.owner = world.controlled;
  world.ball.heldAt = 0;
  carryBall(world.ball, world.controlled);
  return world;
}

function recordEvent(world, type, detail) {
  const stamp = MATCH_SECONDS - world.clock;
  const entry = { t: stamp, type, detail };
  world.events.push(entry);
}

function storeBest(world) {
  const home = world.teams.home.score;
  const away = world.teams.away.score;
  const result = { home, away, when: Date.now() };
  const goalDiff = home - away;
  let better = false;
  if (world.best === null || world.best === undefined) {
    better = true;
  } else {
    const bestDiff = world.best.home - world.best.away;
    const widerMargin = goalDiff > bestDiff;
    const sameMarginMoreGoals = goalDiff === bestDiff && home > world.best.home;
    better = widerMargin || sameMarginMoreGoals;
  }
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
  recordEvent(world, 'kickoff', 'Riverside kick off');
}

export function kickoff(world, side) {
  resetPositions(world.teams, side);
  world.ball = createBall();
  const forward = world.teams[side].players.find((p) => p.role === 'FW');
  world.ball.owner = forward;
  world.ball.heldAt = world.time;
  carryBall(world.ball, forward);
  let controlled = null;
  if (side === 'home') {
    controlled = forward;
  } else {
    controlled = nearestHome(world);
  }
  world.controlled = controlled;
  world.lastScorer = null;
  // A queued pass or shot belongs to the phase that ended: drop it here so
  // it cannot fire on the first touch of the restart.
  world.pendingPass = null;
  world.pendingShot = null;
}

function nearestHome(world) {
  let best = null;
  let bestDist = Infinity;
  const roster = world.teams.home.players;
  for (let i = 0; i < roster.length; i = i + 1) {
    const p = roster[i];
    if (p.role === 'GK') {
      continue;
    }
    const dx = p.x - world.ball.x;
    const dy = p.y - world.ball.y;
    const d = Math.hypot(dx, dy);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function pickControlled(world) {
  const ball = world.ball;
  const homeHasIt = ball.owner !== null && ball.owner.side === 'home';
  if (homeHasIt) {
    return ball.owner;
  }
  return nearestHome(world);
}

/** Which teammate the carrier passes to when the player clicks the pitch. */
export function passTargetToward(world, carrier, x, y) {
  const mates = world.teams[carrier.side].players.filter((p) => p !== carrier && p.role !== 'GK');
  const dx = x - carrier.x;
  const dy = y - carrier.y;
  const clickDist = Math.hypot(dx, dy);
  const noMates = mates.length === 0;
  if (clickDist < 10 || noMates) {
    return bestPassTarget(world, carrier);
  }
  const nx = dx / clickDist;
  const ny = dy / clickDist;
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < mates.length; i = i + 1) {
    const mate = mates[i];
    const mx = mate.x - carrier.x;
    const my = mate.y - carrier.y;
    let md = Math.hypot(mx, my);
    if (md === 0) {
      md = 1;
    }
    const align = (mx / md) * nx + (my / md) * ny;
    const score = align * 2 - md / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (bestScore > -0.4) {
    return best;
  }
  return bestPassTarget(world, carrier);
}

function firstTouchDone(world) {
  const heldAt = world.ball.heldAt ?? -99;
  const heldFor = world.time - heldAt;
  return heldFor >= AI.firstTouchSeconds;
}

function doPass(world, carrier, target) {
  if (target === null || target === undefined) {
    return;
  }
  const ready = firstTouchDone(world);
  if (ready === false) {
    return;
  }
  kickPass(world.ball, carrier, target);
  world.passesMade = world.passesMade + 1;
  const note = carrier.name + ' to ' + target.name;
  recordEvent(world, 'pass', note);
}

function doShoot(world, carrier, targetX, targetY) {
  const ready = firstTouchDone(world);
  if (ready === false) {
    return;
  }
  kickShot(world.ball, carrier, targetX, targetY);
  world.shotsTaken = world.shotsTaken + 1;
  const note = carrier.name + ' shoots';
  recordEvent(world, 'shot', note);
}

function celebrateGoal(world, scoringSide) {
  const scorer = scoringSide === 'home' ? world.teams.home : world.teams.away;
  scorer.score = scorer.score + 1;
  world.phase = PHASE_GOAL;
  world.celebration = CELEBRATION_SECONDS;
  world.excitement = 1;
  world.lastScorer = scoringSide;
  world.confetti = [];
  for (let i = 0; i < CONFETTI_PIECES; i = i + 1) {
    const piece = {
      x: PITCH.centerX + rangeRandom(world.random, -250, 250),
      y: PITCH.centerY - 120 - world.random() * 160,
      vx: rangeRandom(world.random, -80, 80),
      vy: rangeRandom(world.random, 40, 160),
      color: PALETTE.confetti[Math.floor(world.random() * PALETTE.confetti.length)],
      size: 4 + world.random() * 5,
      spin: world.random() * Math.PI * 2,
    };
    world.confetti.push(piece);
  }
  const note = scorer.kit.name + ' score — ' + world.teams.home.score + ':' + world.teams.away.score;
  recordEvent(world, 'goal', note);
}

function updateCrowd(world, dt) {
  const decayed = world.excitement - dt * 0.22;
  world.excitement = Math.max(0.12, decayed);
  for (let i = 0; i < world.confetti.length; i = i + 1) {
    const piece = world.confetti[i];
    piece.x = piece.x + piece.vx * dt;
    piece.y = piece.y + piece.vy * dt;
    piece.vy = piece.vy + 60 * dt;
    piece.spin = piece.spin + dt * 6;
  }
  const stillFlying = world.confetti.filter((p) => p.y < 720);
  world.confetti = stillFlying;
}

function movePlayer(player, vx, vy, dt, sprinting) {
  const speed = Math.hypot(vx, vy);
  const cap = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  let scale = 1;
  if (speed > cap) {
    scale = cap / speed;
  }
  player.vx = vx * scale;
  player.vy = vy * scale;
  player.x = player.x + player.vx * dt;
  player.y = player.y + player.vy * dt;
  const minX = PITCH.left - 26;
  const maxX = PITCH.right + 26;
  const minY = PITCH.top - 26;
  const maxY = PITCH.bottom + 26;
  player.x = Math.max(minX, Math.min(maxX, player.x));
  player.y = Math.max(minY, Math.min(maxY, player.y));
}

function updateStamina(player, sprinting, dt) {
  if (sprinting && player.sprintLocked === false) {
    const drained = player.stamina - STAMINA.sprintDrain * dt;
    player.stamina = Math.max(0, drained);
    if (player.stamina <= 0) {
      player.sprintLocked = true;
    }
  } else {
    const refilled = player.stamina + STAMINA.regen * dt;
    player.stamina = Math.min(STAMINA.max, refilled);
    if (player.stamina > STAMINA.floor + 10) {
      player.sprintLocked = false;
    }
  }
}

function tryPickup(world) {
  const ball = world.ball;
  if (ball.owner !== null || ball.z > 26) {
    return;
  }
  const speed = ballSpeed(ball);
  const sides = ['home', 'away'];
  for (let s = 0; s < sides.length; s = s + 1) {
    const side = sides[s];
    const roster = world.teams[side].players;
    for (let i = 0; i < roster.length; i = i + 1) {
      const player = roster[i];
      const blockedUntil = player.noPickupUntil ?? 0;
      if (world.time < blockedUntil) {
        continue;
      }
      // A goalkeeper reads a shot and can hold one: bigger reach, faster ball.
      // Outfield players only trap a ball travelling under 620 px/s; a
      // keeper stretches to 820, which is why most driven shots are saved.
      const isKeeper = player.role === 'GK';
      let reach = PLAYER.radius + BALL.radius + 5;
      let catchSpeed = 620;
      if (isKeeper) {
        reach = PLAYER.radius + BALL.radius + 14;
        catchSpeed = 820;
      }
      const dx = player.x - ball.x;
      const dy = player.y - ball.y;
      const d = Math.hypot(dx, dy);
      const closeEnough = d < reach && speed < catchSpeed;
      if (closeEnough) {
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
  if (ball.owner === null) {
    return;
  }
  const owner = ball.owner;
  const otherSide = owner.side === 'home' ? 'away' : 'home';
  const foes = world.teams[otherSide].players;
  for (let i = 0; i < foes.length; i = i + 1) {
    const foe = foes[i];
    foe.tackleCooldown = Math.max(0, foe.tackleCooldown - dt);
    const dx = foe.x - owner.x;
    const dy = foe.y - owner.y;
    const d = Math.hypot(dx, dy);
    const inRange = d < PLAYER.tackleRadius && foe.tackleCooldown <= 0;
    if (inRange) {
      foe.tackleTimer = foe.tackleTimer + dt;
      if (foe.tackleTimer >= PLAYER.tackleTime) {
        foe.tackleTimer = 0;
        const won = world.random() < PLAYER.tackleSuccess;
        if (won) {
          foe.tackleCooldown = PLAYER.tackleCooldown;
          const angle = Math.atan2(owner.y - foe.y, owner.x - foe.x);
          kickLoose(ball, foe, angle, world.random);
          // The tackled player is beaten: they cannot collect the loose
          // ball for half a second, so a tackle really turns the ball over.
          owner.noPickupUntil = world.time + 0.5;
          world.tacklesMade = world.tacklesMade + 1;
          const note = foe.name + ' wins it from ' + owner.name;
          recordEvent(world, 'tackle', note);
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
  world.celebration = world.celebration - STEP;
  // Players drift back toward their spots while the crowd celebrates.
  const sides = ['home', 'away'];
  for (let s = 0; s < sides.length; s = s + 1) {
    const side = sides[s];
    const roster = world.teams[side].players;
    for (let i = 0; i < roster.length; i = i + 1) {
      const p = roster[i];
      const dx = p.homeX - p.x;
      const dy = p.homeY - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        p.x = p.x + (dx / d) * 60 * STEP;
        p.y = p.y + (dy / d) * 60 * STEP;
      }
    }
  }
  if (world.celebration <= 0) {
    const nextSide = world.lastScorer === 'home' ? 'away' : 'home';
    kickoff(world, nextSide);
    world.phase = PHASE_PLAY;
  }
}

function fireQueued(world) {
  const ball = world.ball;
  if (world.pendingPass !== null) {
    const expired = world.time > world.pendingPass.until;
    if (expired) {
      world.pendingPass = null;
    } else if (ball.owner !== null && ball.owner.side === 'home') {
      const target = passTargetToward(world, ball.owner, world.pendingPass.x, world.pendingPass.y);
      const before = world.passesMade;
      doPass(world, ball.owner, target);
      if (world.passesMade > before) {
        world.pendingPass = null;
      }
    }
  }
  if (world.pendingShot !== null) {
    const expired = world.time > world.pendingShot.until;
    if (expired) {
      world.pendingShot = null;
    } else if (ball.owner !== null && ball.owner.side === 'home') {
      const owner = ball.owner;
      const goalX = attackGoalX('home');
      const lowHalf = owner.y < PITCH.centerY;
      let corner = PITCH.goalTop + 26;
      if (lowHalf) {
        corner = PITCH.goalBottom - 26;
      }
      const before = world.shotsTaken;
      doShoot(world, owner, goalX, corner);
      if (world.shotsTaken > before) {
        world.pendingShot = null;
      }
    }
  }
}

function decideHuman(world, player, input) {
  const ball = world.ball;
  const move = input.moveVector();
  const wantsSprint = input.sprinting() && player.sprintLocked === false;
  let speed = PLAYER.walkSpeed;
  if (wantsSprint) {
    speed = PLAYER.sprintSpeed;
  }
  if (ball.owner === player) {
    speed = speed * PLAYER.dribbleFactor;
  }
  const decision = { mx: move.x * speed, my: move.y * speed, sprint: wantsSprint, pass: null, shoot: false };
  if (ball.owner === player) {
    // A press queues the intent: it fires once the first touch is done,
    // so a tap during a fresh reception is never swallowed.
    const shootKey = input.takePressed('Space');
    if (shootKey) {
      world.pendingShot = { until: world.time + 0.6 };
    } else {
      const passKey = input.takePressed('KeyX');
      if (passKey) {
        const aheadX = player.x + (attackGoalX('home') - player.x);
        world.pendingPass = { x: aheadX, y: player.y, until: world.time + 0.6 };
      }
    }
    const click = input.takeClick();
    if (click !== null) {
      world.pendingPass = { x: click.x, y: click.y, until: world.time + 0.6 };
    }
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
  const inPlay = world.phase === PHASE_PLAY && world.paused === false;
  if (inPlay === false) {
    return sounds;
  }

  world.clock = world.clock - STEP;
  world.time = world.time + STEP;
  if (world.clock <= 0) {
    world.clock = 0;
    world.phase = PHASE_OVER;
    world.result = storeBest(world);
    sounds.push('whistle-fulltime');
    const note = 'Full time ' + world.teams.home.score + ':' + world.teams.away.score;
    recordEvent(world, 'fulltime', note);
    return sounds;
  }

  const ball = world.ball;
  const controlled = pickControlled(world);
  world.controlled = controlled;

  // Queued human intents fire as soon as the carrier's first touch is done.
  fireQueued(world);

  const sides = ['home', 'away'];
  for (let s = 0; s < sides.length; s = s + 1) {
    const side = sides[s];
    const roster = world.teams[side].players;
    for (let i = 0; i < roster.length; i = i + 1) {
      const player = roster[i];
      let decision = null;
      const isControlled = player === controlled;
      if (isControlled && autopilot === false && input !== null) {
        decision = decideHuman(world, player, input);
      } else if (isControlled && autopilot) {
        decision = autopilotDecision(world, player, STEP);
      } else {
        decision = decidePlayer(world, player, STEP);
      }
      const canSprint = decision.sprint && player.stamina > 0 && player.sprintLocked === false;
      movePlayer(player, decision.mx, decision.my, STEP, canSprint);
      updateStamina(player, canSprint, STEP);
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
  const paddedMinutes = String(minutes).padStart(2, '0');
  const paddedSeconds = String(seconds).padStart(2, '0');
  return paddedMinutes + ':' + paddedSeconds;
}

export function scoreString(world) {
  const line = world.teams.home.score + ' : ' + world.teams.away.score;
  return line;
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
