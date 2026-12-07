// Everything the eye sees: the stands and crowd, the striped pitch with its
// marked areas, the two goals, the players in readable kits, the ball with
// its shadow, and the scoreboard, clock and overlays. All drawing is plain
// canvas 2D, no images, so the game needs no assets at all.
//
// Revision pass (7 Dec 2026): the stamina bar now says TIRED — recovering
// while the sprint lock is on (before, a drained bar looked identical to a
// merely low one and players kept holding SHIFT for nothing), and the
// ball's speed ring reads through the shared ballSpeed helper.

import { FIELD, PALETTE, PITCH, PLAYER, BALL, FONT } from './config.js';
import { ballSpeed } from './physics.js';
import { clockString, scoreString } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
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
  for (const seat of world.crowd) {
    const bounce = world.excitement > 0.55 ? Math.abs(Math.sin(time * 9 + seat.bounce)) * 7 * world.excitement : 0;
    ctx.fillStyle = seat.color;
    ctx.beginPath();
    ctx.arc(seat.x, seat.y - bounce, seat.size / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Floodlight glow at the corners.
  ctx.fillStyle = 'rgba(255,244,200,0.05)';
  ctx.fillRect(0, 0, 260, 90);
  ctx.fillRect(FIELD.width - 260, 0, 260, 90);
}

function drawPitch(ctx) {
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassLight : PALETTE.grassDark;
    ctx.fillRect(PITCH.left + (i * (PITCH.right - PITCH.left)) / stripes, PITCH.top, (PITCH.right - PITCH.left) / stripes + 1, PITCH.bottom - PITCH.top);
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
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.top + 105, 150, PITCH.bottom - PITCH.top - 210);
    ctx.strokeRect(Math.min(x0, x0 + dir * 56), PITCH.top + 185, 56, PITCH.bottom - PITCH.top - 370);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.centerY, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.centerY, 72, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [PITCH.left, PITCH.top, 0, Math.PI / 2],
    [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
    [PITCH.right, PITCH.bottom, Math.PI, (Math.PI * 3) / 2],
    [PITCH.left, PITCH.bottom, (Math.PI * 3) / 2, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? -1 : 1;
    const x1 = x0 + dir * PITCH.goalDepth;
    // Net: a pale mesh behind the mouth.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(x0, x1), PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.strokeStyle = PALETTE.goalNet;
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= PITCH.goalDepth; gx += 8) {
      ctx.beginPath();
      ctx.moveTo(x0 + dir * gx, PITCH.goalTop);
      ctx.lineTo(x0 + dir * gx, PITCH.goalBottom);
      ctx.stroke();
    }
    for (let gy = PITCH.goalTop; gy <= PITCH.goalBottom; gy += 10) {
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
    ctx.fillRect(Math.min(x0 - 3, x0 + 3), PITCH.goalTop - 3, 6, 3);
    ctx.fillRect(Math.min(x0 - 3, x0 + 3), PITCH.goalBottom, 6, 3);
  }
}

function drawPlayer(ctx, player, isControlled, time) {
  const kit = player.teamKit;
  const shirt = kit.shirt;
  const dark = kit.shirtDark;
  const { x, y } = player;
  // Shadow.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(x + 2, y + PLAYER.radius * 0.85, PLAYER.radius * 0.95, PLAYER.radius * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring, pulsing gently.
  if (isControlled) {
    ctx.strokeStyle = `rgba(255,210,62,${0.75 + 0.25 * Math.sin(time * 5)})`;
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
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dark;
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
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x, y + PLAYER.radius * 0.42);
}

function drawBall(ctx, ball) {
  const lift = ball.z * 0.55;
  const scale = 1 + ball.z / 700;
  // Shadow stays on the grass and shrinks as the ball rises.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + BALL.radius * 0.8, (BALL.radius + 3) * (1 - Math.min(0.45, ball.z / 500)), (BALL.radius + 3) * 0.36, 0, 0, Math.PI * 2);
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
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7db4f2';
  ctx.fillText(world.teams.home.kit.name, x + 132, y + h / 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f28b7e';
  ctx.fillText(world.teams.away.kit.name, x + w - 132, y + h / 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(scoreString(world), x + w / 2, y + h / 2 - 1);
  // Clock sits under the score, inside the same bar.
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(clockString(world), x + w / 2, y + h - 12);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText('2:00 MATCH', x + w / 2, y + 12);
}

function drawStaminaBar(ctx, world) {
  const player = world.controlled;
  if (!player || world.phase !== 'play') return;
  const w = 210;
  const h = 12;
  const x = 24;
  const y = FIELD.height - 66;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x - 10, y - 22, w + 20, 52, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`YOU: ${player.name}  #${player.number}  ${player.role}`, x, y - 10);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  const frac = player.stamina / 100;
  ctx.fillStyle = frac > 0.4 ? '#7ee081' : frac > 0.15 ? '#ffd23e' : '#e04a3a';
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(8, w * frac), h, 6);
    ctx.fill();
  }
  // While the sprint lock is on, say so in amber: holding SHIFT does nothing
  // until stamina climbs back, and the bar alone does not say that.
  ctx.fillStyle = player.sprintLocked ? PALETTE.accent : PALETTE.muted;
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillText(player.sprintLocked ? 'TIRED — recovering, sprint locked' : 'STAMINA — hold SHIFT to sprint', x, y + 24);
}

function drawHints(ctx, world) {
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const hints = world.phase === 'play'
    ? 'WASD / arrows move · SPACE shoot · X or CLICK pass · SHIFT sprint · P pause'
    : 'WASD / arrows move · SPACE shoot · X or CLICK pass';
  ctx.fillText(hints, FIELD.width - 24, FIELD.height - 22);
  ctx.textAlign = 'left';
}

function drawConfetti(ctx, world) {
  for (const piece of world.confetti) {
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
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('RIVERSIDE STRIKERS', FIELD.width / 2, 218);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText('Five-a-side football under the lights', FIELD.width / 2, 268);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('You are Riverside in blue. Harbour in red defends the other end.', FIELD.width / 2, 312);
  ctx.fillText('Two minutes on the clock. Most goals wins.', FIELD.width / 2, 338);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('WASD or ARROWS move   ·   SPACE shoot   ·   X or CLICK pass   ·   SHIFT sprint', FIELD.width / 2, 392);
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 280);
  ctx.fillStyle = `rgba(255,210,62,${pulse})`;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('CLICK OR PRESS ENTER TO KICK OFF', FIELD.width / 2, 452);
  if (world.best) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(`Best result here: Riverside ${world.best.home} – ${world.best.away} Harbour`, FIELD.width / 2, 498);
  }
  ctx.textAlign = 'left';
}

function drawGoalBanner(ctx, world) {
  const scorer = world.lastScorer === 'home' ? world.teams.home.kit.name : world.teams.away.kit.name;
  ctx.fillStyle = 'rgba(8,12,16,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = `bold 96px ${FONT}`;
  ctx.fillText('GOAL!', FIELD.width / 2, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`${scorer} score — ${scoreString(world)}`, FIELD.width / 2, 380);
  ctx.textAlign = 'left';
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(8,12,16,0.68)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `bold 58px ${FONT}`;
  ctx.fillText('FULL TIME', FIELD.width / 2, 236);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(`RIVERSIDE ${world.teams.home.score} – ${world.teams.away.score} HARBOUR`, FIELD.width / 2, 306);
  const home = world.teams.home.score;
  const away = world.teams.away.score;
  const verdict = home > away ? 'Riverside win the derby!' : home < away ? 'Harbour take it this time.' : 'Honours even — a draw.';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `22px ${FONT}`;
  ctx.fillText(verdict, FIELD.width / 2, 356);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `17px ${FONT}`;
  ctx.fillText(`Passes ${world.passesMade}   ·   Shots ${world.shotsTaken}   ·   Tackles ${world.tacklesMade}`, FIELD.width / 2, 404);
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 280);
  ctx.fillStyle = `rgba(255,210,62,${pulse})`;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('CLICK OR PRESS ENTER TO PLAY AGAIN', FIELD.width / 2, 462);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,16,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
  ctx.font = `18px ${FONT}`;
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
    player.teamKit = world.teams[player.side].kit;
    drawPlayer(ctx, player, player === world.controlled && world.phase === 'play', time);
  }
  drawBall(ctx, world.ball);
  drawConfetti(ctx, world);
  drawScoreboard(ctx, world);
  drawStaminaBar(ctx, world);
  drawHints(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  else if (world.phase === 'goal') drawGoalBanner(ctx, world);
  else if (world.phase === 'over') drawFullTime(ctx, world);
  else if (world.paused) drawPaused(ctx);
}
