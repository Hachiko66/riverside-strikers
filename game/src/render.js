// Everything the eye sees: the stands and crowd, the striped pitch with its
// marked areas, the two goals, the players in readable kits, the ball with
// its shadow, and the scoreboard, clock and overlays. All drawing is plain
// canvas 2D with no images, so the game needs no assets at all.

import { FIELD, PALETTE, PITCH, PLAYER, BALL, FONT } from './config.js';
import { ballSpeed } from './physics.js';
import { clockString, scoreString } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, world, time) {
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.standRoof;
  ctx.fillRect(0, 0, FIELD.width, 12);
  ctx.fillRect(0, FIELD.height - 12, FIELD.width, 12);
  const crowd = world.crowd;
  for (let i = 0; i < crowd.length; i = i + 1) {
    const seat = crowd[i];
    let bounce = 0;
    if (world.excitement > 0.55) {
      const wave = Math.abs(Math.sin(time * 9 + seat.bounce));
      bounce = wave * 7 * world.excitement;
    }
    ctx.fillStyle = seat.color;
    ctx.beginPath();
    ctx.arc(seat.x, seat.y - bounce, seat.size / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Floodlight glow in the top corners.
  ctx.fillStyle = 'rgba(255,244,200,0.05)';
  ctx.fillRect(0, 0, 260, 90);
  ctx.fillRect(FIELD.width - 260, 0, 260, 90);
}

function drawPitch(ctx) {
  const stripes = 11;
  const stripeW = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i = i + 1) {
    let stripe = PALETTE.grassDark;
    if (i % 2 === 0) {
      stripe = PALETTE.grassLight;
    }
    ctx.fillStyle = stripe;
    const stripeX = PITCH.left + i * stripeW;
    ctx.fillRect(stripeX, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (let side = 0; side < 2; side = side + 1) {
    let x0 = PITCH.right;
    let dir = -1;
    if (side === 0) {
      x0 = PITCH.left;
      dir = 1;
    }
    const boxX = Math.min(x0, x0 + dir * 150);
    const boxY = PITCH.top + 105;
    const boxH = PITCH.bottom - PITCH.top - 210;
    ctx.strokeRect(boxX, boxY, 150, boxH);
    const sixX = Math.min(x0, x0 + dir * 56);
    const sixY = PITCH.top + 185;
    const sixH = PITCH.bottom - PITCH.top - 370;
    ctx.strokeRect(sixX, sixY, 56, sixH);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.centerY, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    let arcStart = Math.PI - 0.9;
    let arcEnd = Math.PI + 0.9;
    if (side === 0) {
      arcStart = -0.9;
      arcEnd = 0.9;
    }
    ctx.arc(x0 + dir * 108, PITCH.centerY, 72, arcStart, arcEnd);
    ctx.stroke();
  }
  // Corner arcs.
  const corners = [
    [PITCH.left, PITCH.top, 0, Math.PI / 2],
    [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
    [PITCH.right, PITCH.bottom, Math.PI, (Math.PI * 3) / 2],
    [PITCH.left, PITCH.bottom, (Math.PI * 3) / 2, Math.PI * 2],
  ];
  for (let i = 0; i < corners.length; i = i + 1) {
    const corner = corners[i];
    const cx = corner[0];
    const cy = corner[1];
    const a0 = corner[2];
    const a1 = corner[3];
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (let side = 0; side < 2; side = side + 1) {
    let x0 = PITCH.right;
    let dir = 1;
    if (side === 0) {
      x0 = PITCH.left;
      dir = -1;
    }
    const x1 = x0 + dir * PITCH.goalDepth;
    // Net: a pale mesh behind the mouth.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    const netX = Math.min(x0, x1);
    ctx.fillRect(netX, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.strokeStyle = PALETTE.goalNet;
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= PITCH.goalDepth; gx = gx + 8) {
      ctx.beginPath();
      ctx.moveTo(x0 + dir * gx, PITCH.goalTop);
      ctx.lineTo(x0 + dir * gx, PITCH.goalBottom);
      ctx.stroke();
    }
    for (let gy = PITCH.goalTop; gy <= PITCH.goalBottom; gy = gy + 10) {
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x1), gy);
      ctx.lineTo(Math.max(x0, x1), gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = PALETTE.goalPost;
    ctx.beginPath();
    ctx.arc(x0, PITCH.goalTop, PITCH.postRadius + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0, PITCH.goalBottom, PITCH.postRadius + 1, 0, Math.PI * 2);
    ctx.fill();
    const barX = Math.min(x0 - 3, x0 + 3);
    ctx.fillRect(barX, PITCH.goalTop - 3, 6, 3);
    ctx.fillRect(barX, PITCH.goalBottom, 6, 3);
  }
}

function drawPlayer(ctx, player, isControlled, time) {
  const kit = player.drawKit;
  const x = player.x;
  const y = player.y;
  // Shadow.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(x + 2, y + PLAYER.radius * 0.85, PLAYER.radius * 0.95, PLAYER.radius * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring, pulsing gently, with a marker above the head.
  if (isControlled) {
    const pulse = 0.75 + 0.25 * Math.sin(time * 5);
    ctx.strokeStyle = 'rgba(255,210,62,' + pulse + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.moveTo(x, y - PLAYER.radius - 16);
    ctx.lineTo(x - 7, y - PLAYER.radius - 26);
    ctx.lineTo(x + 7, y - PLAYER.radius - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Body: shirt circle, darker ring, shorts arc, head.
  ctx.fillStyle = kit.shirt;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = kit.shirtDark;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER.radius - 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = kit.shorts;
  ctx.beginPath();
  ctx.arc(x, y + PLAYER.radius * 0.42, PLAYER.radius * 0.62, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(x, y - PLAYER.radius * 0.18, PLAYER.radius * 0.42, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x, y + PLAYER.radius * 0.42);
}

function drawBall(ctx, ball) {
  const lift = ball.z * 0.55;
  const scale = 1 + ball.z / 700;
  // Shadow stays on the grass and shrinks as the ball rises.
  const shrink = Math.min(0.45, ball.z / 500);
  const shadowW = (BALL.radius + 3) * (1 - shrink);
  const shadowH = (BALL.radius + 3) * 0.36;
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + BALL.radius * 0.8, shadowW, shadowH, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // A faint ring helps the ball read at speed against the grass.
  if (ballSpeed(ball) > 240) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, BALL.radius * scale + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.ballPanel;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, BALL.radius * 0.32 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - BALL.radius * 0.55 * scale, ball.y - lift - BALL.radius * 0.4 * scale, BALL.radius * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + BALL.radius * 0.55 * scale, ball.y - lift + BALL.radius * 0.35 * scale, BALL.radius * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const w = 440;
  const h = 62;
  const x = (FIELD.width - w) / 2;
  const y = 14;
  ctx.fillStyle = PALETTE.panel;
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7db4f2';
  ctx.fillText(world.teams.home.kit.name, x + 132, y + h / 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f28b7e';
  ctx.fillText(world.teams.away.kit.name, x + w - 132, y + h / 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 26px ' + FONT;
  ctx.fillText(scoreString(world), x + w / 2, y + h / 2 - 1);
  // Clock sits under the score, inside the same bar.
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 15px ' + FONT;
  ctx.fillText(clockString(world), x + w / 2, y + h - 12);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '12px ' + FONT;
  ctx.fillText('2:00 MATCH', x + w / 2, y + 12);
}

function drawStamina(ctx, world) {
  const player = world.controlled;
  if (player === null || player === undefined) {
    return;
  }
  if (world.phase !== 'play') {
    return;
  }
  const w = 210;
  const h = 12;
  const x = 24;
  const y = FIELD.height - 66;
  ctx.fillStyle = PALETTE.panel;
  roundRectPath(ctx, x - 10, y - 22, w + 20, 52, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px ' + FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const label = 'YOU: ' + player.name + '  #' + player.number + '  ' + player.role;
  ctx.fillText(label, x, y - 10);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRectPath(ctx, x, y, w, h, 6);
  ctx.fill();
  const frac = player.stamina / 100;
  let barColor = '#e04a3a';
  if (frac > 0.4) {
    barColor = '#7ee081';
  } else if (frac > 0.15) {
    barColor = '#ffd23e';
  }
  ctx.fillStyle = barColor;
  if (frac > 0) {
    const filled = Math.max(8, w * frac);
    roundRectPath(ctx, x, y, filled, h, 6);
    ctx.fill();
  }
  // While the sprint lock is on, say so in amber: holding SHIFT does nothing
  // until stamina climbs back, and the bar alone does not say that.
  let hintColor = PALETTE.muted;
  let hintText = 'STAMINA — hold SHIFT to sprint';
  if (player.sprintLocked) {
    hintColor = PALETTE.accent;
    hintText = 'TIRED — recovering, sprint locked';
  }
  ctx.fillStyle = hintColor;
  ctx.font = 'bold 11px ' + FONT;
  ctx.fillText(hintText, x, y + 24);
}

function drawHints(ctx, world) {
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '13px ' + FONT;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  // Mid-match the hint line also names the pause key.
  const base = 'WASD / arrows move · SPACE shoot · X or CLICK pass';
  let hints = base;
  if (world.phase === 'play') {
    hints = base + ' · SHIFT sprint · P pause';
  }
  ctx.fillText(hints, FIELD.width - 24, FIELD.height - 22);
  ctx.textAlign = 'left';
}

function drawConfetti(ctx, world) {
  const pieces = world.confetti;
  for (const piece of pieces) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,12,16,0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 64px ' + FONT;
  ctx.fillText('RIVERSIDE STRIKERS', FIELD.width / 2, 218);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 24px ' + FONT;
  ctx.fillText('Five-a-side football under the lights', FIELD.width / 2, 268);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '17px ' + FONT;
  ctx.fillText('You are Riverside in blue. Harbour in red defends the other end.', FIELD.width / 2, 312);
  ctx.fillText('Two minutes on the clock. Most goals wins.', FIELD.width / 2, 338);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 18px ' + FONT;
  ctx.fillText('WASD or ARROWS move   ·   SPACE shoot   ·   X or CLICK pass   ·   SHIFT sprint', FIELD.width / 2, 392);
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 280);
  ctx.fillStyle = 'rgba(255,210,62,' + pulse + ')';
  ctx.font = 'bold 26px ' + FONT;
  ctx.fillText('CLICK OR PRESS ENTER TO KICK OFF', FIELD.width / 2, 452);
  if (world.best !== null && world.best !== undefined) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px ' + FONT;
    const bestLine = 'Best result here: Riverside ' + world.best.home + ' – ' + world.best.away + ' Harbour';
    ctx.fillText(bestLine, FIELD.width / 2, 498);
  }
  ctx.textAlign = 'left';
}

function drawGoalBanner(ctx, world) {
  let scorer = world.teams.away.kit.name;
  if (world.lastScorer === 'home') {
    scorer = world.teams.home.kit.name;
  }
  ctx.fillStyle = 'rgba(8,12,16,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 96px ' + FONT;
  ctx.fillText('GOAL!', FIELD.width / 2, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px ' + FONT;
  ctx.fillText(scorer + ' score — ' + scoreString(world), FIELD.width / 2, 380);
  ctx.textAlign = 'left';
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(8,12,16,0.68)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 58px ' + FONT;
  ctx.fillText('FULL TIME', FIELD.width / 2, 236);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 44px ' + FONT;
  const finalScore = 'RIVERSIDE ' + world.teams.home.score + ' – ' + world.teams.away.score + ' HARBOUR';
  ctx.fillText(finalScore, FIELD.width / 2, 306);
  const home = world.teams.home.score;
  const away = world.teams.away.score;
  let verdict = 'Honours even — a draw.';
  if (home > away) {
    verdict = 'Riverside win the derby!';
  } else if (home < away) {
    verdict = 'Harbour take it this time.';
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '22px ' + FONT;
  ctx.fillText(verdict, FIELD.width / 2, 356);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '17px ' + FONT;
  const stats = 'Passes ' + world.passesMade + '   ·   Shots ' + world.shotsTaken + '   ·   Tackles ' + world.tacklesMade;
  ctx.fillText(stats, FIELD.width / 2, 404);
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 280);
  ctx.fillStyle = 'rgba(255,210,62,' + pulse + ')';
  ctx.font = 'bold 24px ' + FONT;
  ctx.fillText('CLICK OR PRESS ENTER TO PLAY AGAIN', FIELD.width / 2, 462);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,16,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 44px ' + FONT;
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
  ctx.font = '18px ' + FONT;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P to resume', FIELD.width / 2, FIELD.height / 2 + 44);
  ctx.textAlign = 'left';
}

/** Draw the whole scene for the world's current phase. */
export function renderWorld(ctx, world, time) {
  drawStands(ctx, world, time);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, sorted so lower ones draw last: the goalkeepers first.
  const all = [...world.teams.home.players, ...world.teams.away.players].sort((a, b) => a.y - b.y);
  for (const player of all) {
    player.drawKit = world.teams[player.side].kit;
    const controlledNow = player === world.controlled && world.phase === 'play';
    drawPlayer(ctx, player, controlledNow, time);
  }
  drawBall(ctx, world.ball);
  drawConfetti(ctx, world);
  drawScoreboard(ctx, world);
  drawStamina(ctx, world);
  drawHints(ctx, world);
  if (world.phase === 'title') {
    drawTitle(ctx, world);
  } else if (world.phase === 'goal') {
    drawGoalBanner(ctx, world);
  } else if (world.phase === 'over') {
    drawFullTime(ctx, world);
  } else if (world.paused) {
    drawPaused(ctx);
  }
}
