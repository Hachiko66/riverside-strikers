// Riverside Strikers — the tuning table.
// One file holds every number the match runs on: pitch geometry, player and
// ball physics, stamina, AI behaviour, kits and colours. Nothing here reads
// the screen size, because the pitch is a fixed 1280-by-720 logical field
// that the renderer scales to fit the window.
//
// A note on edits: the numbers below are the ones the seed sweep was
// balanced against. Renaming a key or moving a block is fine; changing a
// value is a rebalance and needs a fresh sweep. The keeper's line-tracking
// blend lives here as AI.goalkeeperTrack (0.85) rather than as a magic
// number inside the AI code, so every tuning value has exactly one home.

/** Logical playfield size, in pixels. The renderer scales this to the window. */
export const FIELD = { width: 1280, height: 720 };

/** One simulation step: sixty updates per second, whatever the display does. */
export const STEP = 1 / 60;

/** Match length in seconds — two minutes, counting down to 00:00. */
export const MATCH_SECONDS = 120;

/** How long the GOAL! celebration runs before the next kickoff. */
export const CELEBRATION_SECONDS = 2.6;

/** The pitch rectangle, the two goal mouths and the depth behind each line. */
export const PITCH = {
  left: 90,
  top: 90,
  right: 1190,
  bottom: 630,
  centerX: 640,
  centerY: 360,
  goalTop: 290,
  goalBottom: 430,
  goalDepth: 34,
  postRadius: 6,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 215,
  sprintSpeed: 305,
  dribbleFactor: 0.97,
  tackleRadius: 22,
  /** Close pressure, in seconds, before a tackle comes off. */
  tackleTime: 0.55,
  /** Odds a finished tackle takes the ball; otherwise the defender stumbles. */
  tackleSuccess: 0.6,
  /** Lockout after a tackle before the same player may tackle again. */
  tackleCooldown: 0.8,
  /** How long a defender stumbles after a tackle that misses. */
  stumbleSeconds: 1.2,
};

export const BALL = {
  radius: 8,
  friction: 0.55,
  stopSpeed: 12,
  passSpeed: 540,
  passSpeedPerPixel: 0.55,
  shotSpeed: 690,
  shotRise: 260,
  gravity: 900,
  looseKick: 260,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 22,
  regen: 11,
  /** Under this level sprinting stays off until stamina climbs past it. */
  floor: 15,
};

export const AI = {
  /** Seconds ahead a chaser aims at a moving loose ball. */
  chaseLead: 0.25,
  /** A defender inside this range presses the ball carrier. */
  pressRadius: 90,
  /** A carrier inside this range of a defender looks for a pass. */
  passUnderPressure: 34,
  /** A carrier inside this range of goal takes a shot. */
  shootRange: 240,
  /** Per-second rate at which a carrier tries a pass down an open lane. */
  passEagerness: 0.5,
  /** The first-touch wait: seconds holding the ball before passing or shooting. */
  firstTouchSeconds: 0.35,
  goalkeeperLine: 26,
  goalkeeperRush: 150,
  /** Blend of ball height vs mouth centre for the keeper on its line. 0 is dead centre, 1 shadows the ball outright. */
  goalkeeperTrack: 0.85,
};

export const TEAM_HOME = {
  name: 'RIVERSIDE',
  short: 'RIV',
  shirt: '#2f7fe0',
  shirtDark: '#1d5cb0',
  shorts: '#f4f6f8',
  socks: '#2f7fe0',
  skin: ['#e8b98a', '#c98d5f', '#8a5a3b', '#f0c8a0'],
};

export const TEAM_AWAY = {
  name: 'HARBOUR',
  short: 'HAR',
  shirt: '#e04a3a',
  shirtDark: '#b03024',
  shorts: '#20242c',
  socks: '#e04a3a',
  skin: ['#e8b98a', '#c98d5f', '#8a5a3b', '#f0c8a0'],
};

/** Kickoff shape: five places per side, as fractions of the pitch. */
export const FORMATION = [
  { role: 'GK', x: 0.03, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.28 },
  { role: 'DF', x: 0.28, y: 0.72 },
  { role: 'MF', x: 0.52, y: 0.5 },
  { role: 'FW', x: 0.74, y: 0.5 },
];

export const PALETTE = {
  backdrop: '#101820',
  stand: '#1c2733',
  standRoof: '#26313d',
  grassLight: '#3da35a',
  grassDark: '#379452',
  line: 'rgba(255,255,255,0.92)',
  goalNet: 'rgba(255,255,255,0.85)',
  goalPost: '#f4f6f8',
  ball: '#f8f9fa',
  ballPanel: '#20242c',
  shadow: 'rgba(0,0,0,0.28)',
  panel: 'rgba(10,16,22,0.88)',
  panelEdge: 'rgba(255,255,255,0.16)',
  text: '#f4f6f8',
  muted: '#b9c4cf',
  accent: '#ffd23e',
  banner: '#ffd23e',
  bannerText: '#20242c',
  crowd: ['#e04a3a', '#f2c94c', '#4fc3f7', '#f4f6f8', '#9b7ede', '#f28bb1'],
  confetti: ['#ffd23e', '#e04a3a', '#4fc3f7', '#f4f6f8', '#7ee081'],
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Local-storage key for the best result on this browser. */
export const BEST_KEY = 'riverside-strikers.best';
