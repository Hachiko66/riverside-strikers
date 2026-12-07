// The two teams: rosters, kickoff formation spots and kit colours.
// Home (Riverside, blue) attacks the right-hand goal; away (Harbour, red)
// attacks the left-hand goal. Every player carries a stamina bar that
// sprinting drains and resting refills.
//
// Revision pass (7 Dec 2026): resetPositions now also clears the tackle
// timers, the no-pickup lockout and the sprint lock, so a player who was
// mid-tackle or beaten at the whistle starts the next kickoff clean instead
// of carrying a stale half-second penalty into the new phase.

import { FORMATION, PITCH, STAMINA, TEAM_AWAY, TEAM_HOME } from './config.js';

const HOME_NAMES = ['Arun', 'Bimo', 'Cahya', 'Dimas', 'Eko'];
const AWAY_NAMES = ['Farid', 'Gilang', 'Hendra', 'Irfan', 'Joko'];

function formationSpot(team, index) {
  const spot = FORMATION[index];
  const x = PITCH.left + spot.x * (PITCH.right - PITCH.left);
  const y = PITCH.top + spot.y * (PITCH.bottom - PITCH.top);
  // The away team mirrors the formation: it defends the right goal, so its
  // goalkeeper starts at the right end and its forward at the left.
  return team === 'home'
    ? { x, y }
    : { x: PITCH.right - (x - PITCH.left), y };
}

export function createTeam(side, seed) {
  const kit = side === 'home' ? TEAM_HOME : TEAM_AWAY;
  const names = side === 'home' ? HOME_NAMES : AWAY_NAMES;
  const players = FORMATION.map((spot, index) => {
    const at = formationSpot(side, index);
    return {
      id: `${side}-${index}`,
      side,
      role: spot.role,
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
      /** World time before which this player cannot pick the ball up. */
      noPickupUntil: 0,
      skin: kit.skin[(seed + index) % kit.skin.length],
    };
  });
  return { side, kit, players, score: 0 };
}

export function createTeams(seed) {
  return { home: createTeam('home', seed), away: createTeam('away', seed + 7) };
}

/** Put both teams on their kickoff spots; `kickoffSide` takes the centre. */
export function resetPositions(teams, kickoffSide) {
  for (const side of ['home', 'away']) {
    for (const player of teams[side].players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.tackleTimer = 0;
      player.tackleCooldown = 0;
      // A fresh kickoff wipes the previous phase's tackle state: nobody
      // starts it locked out of picking the ball up or sprinting. Stamina
      // is deliberately left alone — tired legs stay tired.
      player.noPickupUntil = 0;
      player.sprintLocked = false;
    }
  }
  const forward = teams[kickoffSide].players.find((p) => p.role === 'FW');
  const mid = teams[kickoffSide].players.find((p) => p.role === 'MF');
  forward.x = PITCH.centerX - (kickoffSide === 'home' ? 26 : -26);
  forward.y = PITCH.centerY;
  mid.x = PITCH.centerX + (kickoffSide === 'home' ? 30 : -30);
  mid.y = PITCH.centerY + 34;
}

/** The goal a side attacks: home shoots right, away shoots left. */
export function attackGoalX(side) {
  return side === 'home' ? PITCH.right : PITCH.left;
}

/** The goal a side defends. */
export function defendGoalX(side) {
  return side === 'home' ? PITCH.left : PITCH.right;
}
