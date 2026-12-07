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

function gap(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function closestFoe(world, player) {
  const foes = world.teams[player.side === 'home' ? 'away' : 'home'].players;
  let best = null;
  let bestDist = Infinity;
  for (const foe of foes) {
    const d = gap(player, foe);
    if (d < bestDist) {
      bestDist = d;
      best = foe;
    }
  }
  return { foe: best, dist: bestDist };
}

function closestToBall(world, side) {
  let best = null;
  let bestDist = Infinity;
  for (const p of world.teams[side].players) {
    if (p.role === 'GK') continue;
    const d = gap(p, world.ball);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** The most open teammate: furthest from any opponent, biased upfield. */
export function bestPassTarget(world, carrier) {
  const mates = world.teams[carrier.side].players.filter((p) => p !== carrier && p.role !== 'GK');
  const foes = world.teams[carrier.side === 'home' ? 'away' : 'home'].players;
  const goalX = attackGoalX(carrier.side);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    // A pass needs room to travel: skip teammates standing on the carrier.
    if (gap(carrier, mate) < 120) continue;
    let nearestFoe = Infinity;
    for (const foe of foes) nearestFoe = Math.min(nearestFoe, gap(mate, foe));
    const upfield = carrier.side === 'home' ? mate.x - carrier.x : carrier.x - mate.x;
    const score = nearestFoe * 1.4 + upfield * 1.6 - gap(carrier, mate) * 0.15;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Where an off-ball outfield player stands: its formation spot, pulled toward the ball. */
function homeBase(world, player) {
  const ball = world.ball;
  const pull = 0.42;
  return {
    x: player.homeX + (ball.x - player.homeX) * pull,
    y: player.homeY + (ball.y - player.homeY) * pull,
  };
}

function steer(player, tx, ty, speed) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { mx: 0, my: 0 };
  return { mx: (dx / d) * speed, my: (dy / d) * speed };
}

function keeperPlay(world, player, out) {
  const ball = world.ball;
  const speed = PLAYER.walkSpeed;
  const goalX = defendGoalX(player.side);
  const lineX = goalX + (player.side === 'home' ? AI.goalkeeperLine : -AI.goalkeeperLine);
  // Rush out when an opposing carrier closes in, or charge a loose ball
  // flying at the goal; otherwise hold the line.
  const rushing = ball.owner?.side !== player.side && gap(player, ball) < AI.goalkeeperRush;
  const shotComing = ball.owner === null && Math.abs(ball.vx) > 200;
  const engaged = rushing || shotComing;
  const targetX = engaged ? ball.x : lineX;
  // On the line the keeper tracks the ball, weighted by goalkeeperTrack,
  // and drifts back toward the middle of the mouth otherwise.
  const targetY = engaged
    ? Math.max(PITCH.goalTop + 8, Math.min(PITCH.goalBottom - 8, ball.y))
    : Math.max(
        PITCH.goalTop + 12,
        Math.min(PITCH.goalBottom - 12, ball.y * AI.goalkeeperTrack + PITCH.centerY * (1 - AI.goalkeeperTrack)),
      );
  const move = steer(player, targetX, targetY, speed * (engaged ? 1.5 : 0.8));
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

  if (player.role === 'GK') return keeperPlay(world, player, out);

  const owner = ball.owner;
  const myBall = owner === player;
  const ourBall = owner !== null && owner.side === player.side;

  if (myBall) return carrierPlay(world, player, dt, out);

  if (owner === null) {
    // Loose ball: the closest outfield player on each side chases it.
    const chaser = closestToBall(world, player.side);
    if (chaser === player) {
      const move = steer(player, ball.x + ball.vx * AI.chaseLead, ball.y + ball.vy * AI.chaseLead, speed * 1.05);
      out.mx = move.mx;
      out.my = move.my;
      out.sprint = true;
    } else {
      const spot = homeBase(world, player);
      const move = steer(player, spot.x, spot.y, speed * 0.7);
      out.mx = move.mx;
      out.my = move.my;
    }
    return out;
  }

  if (ourBall) {
    const spot = homeBase(world, player);
    const move = steer(player, spot.x, spot.y, speed * 0.75);
    out.mx = move.mx;
    out.my = move.my;
    return out;
  }

  // Defending: the closest player presses the carrier, the rest hold shape.
  const chaser = closestToBall(world, player.side);
  if (chaser === player || gap(player, owner) < AI.pressRadius) {
    const move = steer(player, owner.x, owner.y, speed * 0.95);
    out.mx = move.mx;
    out.my = move.my;
    out.sprint = gap(player, owner) > 60;
  } else {
    const spot = homeBase(world, player);
    const move = steer(player, spot.x, spot.y, speed * 0.7);
    out.mx = move.mx;
    out.my = move.my;
  }
  return out;
}

/** What the ball carrier does: dribble, pass under pressure, shoot in range. */
function carrierPlay(world, player, dt, out) {
  const ball = world.ball;
  const goalX = attackGoalX(player.side);
  const goalY = PITCH.centerY;
  const distGoal = Math.hypot(goalX - player.x, goalY - player.y);
  const { dist: nearestFoe } = closestFoe(world, player);
  const speed = PLAYER.walkSpeed * PLAYER.dribbleFactor;

  if (distGoal < AI.shootRange && Math.abs(player.y - goalY) < 160) {
    // In range: pick a corner and shoot. The keeper guesses; sometimes wrong.
    // Aim wobbles, so a shot can miss the corner, clip a post or fly wide.
    // These two random draws run in this order, every time a shot is taken.
    const corner = world.random() < 0.5 ? PITCH.goalTop + 26 : PITCH.goalBottom - 26;
    const aimY = corner + (world.random() - 0.5) * 100;
    out.shoot = { x: goalX, y: aimY };
    return out;
  }
  if (nearestFoe < AI.passUnderPressure) {
    const target = bestPassTarget(world, player);
    if (target) {
      out.pass = target;
      return out;
    }
  }
  // The eagerness draw comes first; the second draw only happens when a
  // target exists and the first draw passed — keep that order.
  if (world.random() < AI.passEagerness * dt && distGoal > 420) {
    const target = bestPassTarget(world, player);
    if (target && world.random() < 0.6) {
      out.pass = target;
      return out;
    }
  }
  // Dribble upfield, steering around the nearest defender.
  const { foe } = closestFoe(world, player);
  let dirX = goalX - player.x;
  let dirY = goalY - player.y;
  const d = Math.hypot(dirX, dirY) || 1;
  dirX /= d;
  dirY /= d;
  if (foe && nearestFoe < 70) {
    const awayX = player.x - foe.x;
    const awayY = player.y - foe.y;
    const ad = Math.hypot(awayX, awayY) || 1;
    dirX += (awayX / ad) * 0.9;
    dirY += (awayY / ad) * 0.9;
    const nd = Math.hypot(dirX, dirY) || 1;
    dirX /= nd;
    dirY /= nd;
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
    return carrierPlay(world, player, dt, { mx: 0, my: 0, sprint: false, pass: null, shoot: false });
  }
  if (ball.owner === null) {
    const chaser = closestToBall(world, 'home');
    if (chaser === player) {
      const move = steer(player, ball.x + ball.vx * AI.chaseLead, ball.y + ball.vy * AI.chaseLead, PLAYER.walkSpeed * 1.05);
      return { mx: move.mx, my: move.my, sprint: true, pass: null, shoot: false };
    }
  }
  if (ball.owner !== null && ball.owner.side === 'away') {
    // Mirror the away side's press: same speed, same sprint rule, so neither
    // defence is systematically faster than the other.
    const chaser = closestToBall(world, 'home');
    if (chaser === player) {
      const move = steer(player, ball.owner.x, ball.owner.y, PLAYER.walkSpeed * 0.95);
      return { mx: move.mx, my: move.my, sprint: gap(player, ball.owner) > 60, pass: null, shoot: false };
    }
  }
  const spot = homeBase(world, player);
  const move = steer(player, spot.x, spot.y, PLAYER.walkSpeed * 0.75);
  return { mx: move.mx, my: move.my, sprint: false, pass: null, shoot: false };
}
