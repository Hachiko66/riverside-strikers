// The brains: where every player runs, when the carrier passes or shoots,
// and how the goalkeeper guards the line. The same decisions drive the
// away side, the home side's off-ball players, and the autopilot that plays
// the home side in the screenshot scenes.
//
// Careful with the random calls in the carrier logic: their order is part
// of the match — the seeded stream must be consumed in exactly the same
// sequence, or a replayed seed diverges.

import { AI, PITCH, PLAYER, STAMINA } from './config.js';
import { attackGoalX, defendGoalX } from './teams.js';

function distanceBetween(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const gap = Math.hypot(dx, dy);
  return gap;
}

function nearestOpponent(world, player) {
  const otherSide = player.side === 'home' ? 'away' : 'home';
  const foes = world.teams[otherSide].players;
  let closest = null;
  let closestDist = Infinity;
  for (let i = 0; i < foes.length; i = i + 1) {
    const foe = foes[i];
    const d = distanceBetween(player, foe);
    if (d < closestDist) {
      closestDist = d;
      closest = foe;
    }
  }
  const found = { foe: closest, dist: closestDist };
  return found;
}

function nearestToBall(world, side) {
  const roster = world.teams[side].players;
  let closest = null;
  let closestDist = Infinity;
  for (let i = 0; i < roster.length; i = i + 1) {
    const p = roster[i];
    if (p.role === 'GK') {
      continue;
    }
    const d = distanceBetween(p, world.ball);
    if (d < closestDist) {
      closestDist = d;
      closest = p;
    }
  }
  return closest;
}

/** The most open teammate: furthest from any opponent, biased upfield. */
export function bestPassTarget(world, carrier) {
  const mates = world.teams[carrier.side].players.filter((p) => p !== carrier && p.role !== 'GK');
  const otherSide = carrier.side === 'home' ? 'away' : 'home';
  const foes = world.teams[otherSide].players;
  const goalX = attackGoalX(carrier.side);
  let best = null;
  let topScore = -Infinity;
  for (let i = 0; i < mates.length; i = i + 1) {
    const mate = mates[i];
    // A pass needs room to travel: skip teammates standing on the carrier.
    const tooClose = distanceBetween(carrier, mate) < 120;
    if (tooClose) {
      continue;
    }
    let nearestFoe = Infinity;
    for (let j = 0; j < foes.length; j = j + 1) {
      const foeGap = distanceBetween(mate, foes[j]);
      nearestFoe = Math.min(nearestFoe, foeGap);
    }
    let upfield = 0;
    if (carrier.side === 'home') {
      upfield = mate.x - carrier.x;
    } else {
      upfield = carrier.x - mate.x;
    }
    const mateGap = distanceBetween(carrier, mate);
    const score = nearestFoe * 1.4 + upfield * 1.6 - mateGap * 0.15;
    if (score > topScore) {
      topScore = score;
      best = mate;
    }
  }
  return best;
}

/** Where an off-ball outfield player stands: its formation spot, pulled toward the ball. */
function supportSpot(world, player) {
  const ball = world.ball;
  const pull = 0.42;
  const spotX = player.homeX + (ball.x - player.homeX) * pull;
  const spotY = player.homeY + (ball.y - player.homeY) * pull;
  return { x: spotX, y: spotY };
}

function steerToward(player, tx, ty, speed) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  const arrived = d < 4;
  if (arrived) {
    const stop = { mx: 0, my: 0 };
    return stop;
  }
  const mx = (dx / d) * speed;
  const my = (dy / d) * speed;
  const velocity = { mx, my };
  return velocity;
}

function playKeeper(world, player, out) {
  const ball = world.ball;
  const speed = PLAYER.walkSpeed;
  const goalX = defendGoalX(player.side);
  let lineX = goalX - AI.goalkeeperLine;
  if (player.side === 'home') {
    lineX = goalX + AI.goalkeeperLine;
  }
  // Rush out when an opposing carrier closes in, or charge a loose ball
  // flying at the goal; otherwise hold the line.
  const noOwner = ball.owner === null || ball.owner === undefined;
  const foeCarrier = noOwner === false && ball.owner.side !== player.side;
  const carrierIsFoe = noOwner || foeCarrier;
  const keeperGap = distanceBetween(player, ball);
  const rushing = carrierIsFoe && keeperGap < AI.goalkeeperRush;
  const shotComing = ball.owner === null && Math.abs(ball.vx) > 200;
  const engaged = rushing || shotComing;
  let targetX = lineX;
  if (engaged) {
    targetX = ball.x;
  }
  // On the line the keeper tracks the ball, weighted by goalkeeperTrack,
  // and drifts back toward the middle of the mouth otherwise.
  let targetY = 0;
  if (engaged) {
    const low = PITCH.goalTop + 8;
    const high = PITCH.goalBottom - 8;
    targetY = Math.max(low, Math.min(high, ball.y));
  } else {
    const tracked = ball.y * AI.goalkeeperTrack + PITCH.centerY * (1 - AI.goalkeeperTrack);
    const low = PITCH.goalTop + 12;
    const high = PITCH.goalBottom - 12;
    targetY = Math.max(low, Math.min(high, tracked));
  }
  let keeperSpeed = speed * 0.8;
  if (engaged) {
    keeperSpeed = speed * 1.5;
  }
  const move = steerToward(player, targetX, targetY, keeperSpeed);
  out.mx = move.mx;
  out.my = move.my;
  return out;
}

/**
 * Decide one player's movement for this step. Returns a velocity plus
 * actions the world acts on (pass or shoot). The human-controlled player
 * is decided by input instead; everyone else runs through here.
 */
export function decidePlayer(world, player, dt) {
  const ball = world.ball;
  const speed = PLAYER.walkSpeed;
  const out = { mx: 0, my: 0, sprint: false, pass: null, shoot: false };

  if (player.role === 'GK') {
    return playKeeper(world, player, out);
  }

  const owner = ball.owner;
  const myBall = owner === player;
  const ourBall = owner !== null && owner.side === player.side;

  if (myBall) {
    return playCarrier(world, player, dt, out);
  }

  if (owner === null) {
    // Loose ball: the closest outfield player on each side chases it.
    const chaser = nearestToBall(world, player.side);
    if (chaser === player) {
      const leadX = ball.x + ball.vx * AI.chaseLead;
      const leadY = ball.y + ball.vy * AI.chaseLead;
      const move = steerToward(player, leadX, leadY, speed * 1.05);
      out.mx = move.mx;
      out.my = move.my;
      out.sprint = true;
    } else {
      const spot = supportSpot(world, player);
      const move = steerToward(player, spot.x, spot.y, speed * 0.7);
      out.mx = move.mx;
      out.my = move.my;
    }
    return out;
  }

  if (ourBall) {
    const spot = supportSpot(world, player);
    const move = steerToward(player, spot.x, spot.y, speed * 0.75);
    out.mx = move.mx;
    out.my = move.my;
    return out;
  }

  // Defending: the closest player presses the carrier, the rest hold shape.
  const chaser = nearestToBall(world, player.side);
  const isChaser = chaser === player;
  const ownerGap = distanceBetween(player, owner);
  if (isChaser || ownerGap < AI.pressRadius) {
    const move = steerToward(player, owner.x, owner.y, speed * 0.95);
    out.mx = move.mx;
    out.my = move.my;
    out.sprint = ownerGap > 60;
  } else {
    const spot = supportSpot(world, player);
    const move = steerToward(player, spot.x, spot.y, speed * 0.7);
    out.mx = move.mx;
    out.my = move.my;
  }
  return out;
}

/** What the ball carrier does: dribble, pass under pressure, shoot in range. */
function playCarrier(world, player, dt, out) {
  const ball = world.ball;
  const goalX = attackGoalX(player.side);
  const goalY = PITCH.centerY;
  const distGoal = Math.hypot(goalX - player.x, goalY - player.y);
  const nearest = nearestOpponent(world, player);
  const nearestFoe = nearest.dist;
  const speed = PLAYER.walkSpeed * PLAYER.dribbleFactor;

  const inRange = distGoal < AI.shootRange && Math.abs(player.y - goalY) < 160;
  if (inRange) {
    // In range: pick a corner and shoot. The keeper guesses; sometimes wrong.
    // Aim wobbles, so a shot can miss the corner, clip a post or fly wide.
    // These two random draws run in this order, every time a shot is taken.
    const cornerRoll = world.random();
    let corner = PITCH.goalBottom - 26;
    if (cornerRoll < 0.5) {
      corner = PITCH.goalTop + 26;
    }
    const wobble = world.random();
    const aimY = corner + (wobble - 0.5) * 100;
    out.shoot = { x: goalX, y: aimY };
    return out;
  }
  if (nearestFoe < AI.passUnderPressure) {
    const target = bestPassTarget(world, player);
    if (target !== null) {
      out.pass = target;
      return out;
    }
  }
  // The eagerness draw comes first; the second draw only happens when a
  // target exists and the first draw passed — keep that order.
  const eagernessRoll = world.random();
  const eager = eagernessRoll < AI.passEagerness * dt && distGoal > 420;
  if (eager) {
    const target = bestPassTarget(world, player);
    const lucky = target !== null && world.random() < 0.6;
    if (lucky) {
      out.pass = target;
      return out;
    }
  }
  // Dribble upfield, steering around the nearest defender.
  const nearest2 = nearestOpponent(world, player);
  const foe = nearest2.foe;
  let dirX = goalX - player.x;
  let dirY = goalY - player.y;
  let d = Math.hypot(dirX, dirY);
  if (d === 0) {
    d = 1;
  }
  dirX = dirX / d;
  dirY = dirY / d;
  if (foe !== null && nearestFoe < 70) {
    const awayX = player.x - foe.x;
    const awayY = player.y - foe.y;
    let ad = Math.hypot(awayX, awayY);
    if (ad === 0) {
      ad = 1;
    }
    dirX = dirX + (awayX / ad) * 0.9;
    dirY = dirY + (awayY / ad) * 0.9;
    let nd = Math.hypot(dirX, dirY);
    if (nd === 0) {
      nd = 1;
    }
    dirX = dirX / nd;
    dirY = dirY / nd;
  }
  out.mx = dirX * speed;
  out.my = dirY * speed;
  out.sprint = distGoal > 380 && player.stamina > STAMINA.floor;
  return out;
}

/**
 * The autopilot: plays the home side's controlled player the way the AI
 * plays a carrier or chaser, so staged scenes show real soccer, not a
 * player standing still. Returns the same shape as decidePlayer.
 */
export function autopilotDecision(world, player, dt) {
  const ball = world.ball;
  if (ball.owner === player) {
    const fresh = { mx: 0, my: 0, sprint: false, pass: null, shoot: false };
    return playCarrier(world, player, dt, fresh);
  }
  if (ball.owner === null) {
    const chaser = nearestToBall(world, 'home');
    if (chaser === player) {
      const leadX = ball.x + ball.vx * AI.chaseLead;
      const leadY = ball.y + ball.vy * AI.chaseLead;
      const move = steerToward(player, leadX, leadY, PLAYER.walkSpeed * 1.05);
      return { mx: move.mx, my: move.my, sprint: true, pass: null, shoot: false };
    }
  }
  if (ball.owner !== null && ball.owner.side === 'away') {
    // Mirror the away side's press: same speed, same sprint rule, so neither
    // defence is systematically faster than the other.
    const chaser = nearestToBall(world, 'home');
    if (chaser === player) {
      const move = steerToward(player, ball.owner.x, ball.owner.y, PLAYER.walkSpeed * 0.95);
      const gap = distanceBetween(player, ball.owner);
      return { mx: move.mx, my: move.my, sprint: gap > 60, pass: null, shoot: false };
    }
  }
  const spot = supportSpot(world, player);
  const move = steerToward(player, spot.x, spot.y, PLAYER.walkSpeed * 0.75);
  return { mx: move.mx, my: move.my, sprint: false, pass: null, shoot: false };
}
