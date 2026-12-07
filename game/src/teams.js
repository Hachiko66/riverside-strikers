// The two sides: rosters, kickoff spots and kit colours. Riverside (blue,
// home) attacks the right-hand goal; Harbour (red, away) attacks the left.
// Every player carries a stamina bar that sprinting drains and rest
// refills, plus the tackle timers the world manages.

import { FORMATION, PITCH, STAMINA, TEAM_AWAY, TEAM_HOME } from './config.js';

const HOME_NAMES = ['Arun', 'Bimo', 'Cahya', 'Dimas', 'Eko'];
const AWAY_NAMES = ['Farid', 'Gilang', 'Hendra', 'Irfan', 'Joko'];

/** Where formation slot `index` stands for `team`, in pitch pixels. */
function slotPosition(team, index) {
  const slot = FORMATION[index];
  const x = PITCH.left + slot.x * (PITCH.right - PITCH.left);
  const y = PITCH.top + slot.y * (PITCH.bottom - PITCH.top);
  if (team === 'home') return { x, y };
  // Away mirrors the shape: its keeper starts at the right end and its
  // forward at the left, because it defends the right-hand goal.
  return { x: PITCH.right - (x - PITCH.left), y };
}

function makePlayer(side, kit, names, seed, index) {
  const slot = FORMATION[index];
  const at = slotPosition(side, index);
  return {
    id: `${side}-${index}`,
    side,
    role: slot.role,
    name: names[index],
    number: index + 1,
    homeX: at.x,
    homeY: at.y,
    x: at.x,
    y: at.y,
    vx: 0,
    vy: 0,
    stamina: STAMINA.max,
    sprintLocked: false,
    tackleTimer: 0,
    tackleCooldown: 0,
    /** World time before which this player may not pick the ball up. */
    noPickupUntil: 0,
    skin: kit.skin[(seed + index) % kit.skin.length],
  };
}

export function createTeam(side, seed) {
  const kit = side === 'home' ? TEAM_HOME : TEAM_AWAY;
  const names = side === 'home' ? HOME_NAMES : AWAY_NAMES;
  const players = FORMATION.map((_, index) => makePlayer(side, kit, names, seed, index));
  return { side, kit, players, score: 0 };
}

export function createTeams(seed) {
  return { home: createTeam('home', seed), away: createTeam('away', seed + 7) };
}

/** Send both sides to their kickoff spots; `kickoffSide` takes the centre. */
export function resetPositions(teams, kickoffSide) {
  for (const side of ['home', 'away']) {
    for (const player of teams[side].players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      // A fresh kickoff wipes the last phase's tackle state, so nobody
      // starts it locked out of the ball or of sprinting. Stamina is left
      // alone on purpose — tired legs stay tired.
      player.tackleTimer = 0;
      player.tackleCooldown = 0;
      player.noPickupUntil = 0;
      player.sprintLocked = false;
    }
  }
  const kickoff = teams[kickoffSide];
  const striker = kickoff.players.find((p) => p.role === 'FW');
  const midfielder = kickoff.players.find((p) => p.role === 'MF');
  // The forward stands on the centre spot on their own half's side, the
  // midfielder a step behind and to the side.
  const homeSide = kickoffSide === 'home';
  striker.x = PITCH.centerX - (homeSide ? 26 : -26);
  striker.y = PITCH.centerY;
  midfielder.x = PITCH.centerX + (homeSide ? 30 : -30);
  midfielder.y = PITCH.centerY + 34;
}

/** The goal line a side attacks: home shoots right, away shoots left. */
export function attackGoalX(side) {
  return side === 'home' ? PITCH.right : PITCH.left;
}

/** The goal line a side defends. */
export function defendGoalX(side) {
  return side === 'home' ? PITCH.left : PITCH.right;
}
