// The two sides: rosters, kickoff spots and kit colours. Riverside (blue,
// home) attacks the right-hand goal; Harbour (red, away) attacks the left.
// Every player carries a stamina bar that sprinting drains and rest
// refills, plus the tackle timers the world manages.

import { FORMATION, PITCH, STAMINA, TEAM_AWAY, TEAM_HOME } from './config.js';

const HOME_ROSTER = ['Arun', 'Bimo', 'Cahya', 'Dimas', 'Eko'];
const AWAY_ROSTER = ['Farid', 'Gilang', 'Hendra', 'Irfan', 'Joko'];

/** Where formation slot `index` stands for `side`, in pitch pixels. */
function formationSpot(side, index) {
  const slot = FORMATION[index];
  const rawX = PITCH.left + slot.x * (PITCH.right - PITCH.left);
  const rawY = PITCH.top + slot.y * (PITCH.bottom - PITCH.top);
  if (side === 'home') {
    return { x: rawX, y: rawY };
  }
  // Away mirrors the shape: its keeper starts at the right end and its
  // forward at the left, because it defends the right-hand goal.
  const mirroredX = PITCH.right - (rawX - PITCH.left);
  return { x: mirroredX, y: rawY };
}

function buildPlayer(side, kit, names, seedValue, index) {
  const slot = FORMATION[index];
  const spot = formationSpot(side, index);
  const skinIndex = (seedValue + index) % kit.skin.length;
  const player = {
    id: side + '-' + index,
    side,
    role: slot.role,
    name: names[index],
    number: index + 1,
    homeX: spot.x,
    homeY: spot.y,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    stamina: STAMINA.max,
    sprintLocked: false,
    tackleTimer: 0,
    tackleCooldown: 0,
    /** World time before which this player may not pick the ball up. */
    noPickupUntil: 0,
    skin: kit.skin[skinIndex],
  };
  return player;
}

export function createTeam(side, seed) {
  const kit = side === 'home' ? TEAM_HOME : TEAM_AWAY;
  const names = side === 'home' ? HOME_ROSTER : AWAY_ROSTER;
  const players = [];
  for (let index = 0; index < FORMATION.length; index = index + 1) {
    players.push(buildPlayer(side, kit, names, seed, index));
  }
  const team = { side, kit, players, score: 0 };
  return team;
}

export function createTeams(seed) {
  const home = createTeam('home', seed);
  const away = createTeam('away', seed + 7);
  return { home, away };
}

/** Send both sides to their kickoff spots; `kickoffSide` takes the centre. */
export function resetPositions(teams, kickoffSide) {
  const sides = ['home', 'away'];
  for (let s = 0; s < sides.length; s = s + 1) {
    const side = sides[s];
    const roster = teams[side].players;
    for (let i = 0; i < roster.length; i = i + 1) {
      const player = roster[i];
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
  if (homeSide) {
    striker.x = PITCH.centerX - 26;
    midfielder.x = PITCH.centerX + 30;
  } else {
    striker.x = PITCH.centerX + 26;
    midfielder.x = PITCH.centerX - 30;
  }
  striker.y = PITCH.centerY;
  midfielder.y = PITCH.centerY + 34;
}

/** The goal line a side attacks: home shoots right, away shoots left. */
export function attackGoalX(side) {
  if (side === 'home') {
    return PITCH.right;
  }
  return PITCH.left;
}

/** The goal line a side defends. */
export function defendGoalX(side) {
  if (side === 'home') {
    return PITCH.left;
  }
  return PITCH.right;
}
