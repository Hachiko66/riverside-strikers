// Riverside Strikers — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
//
// Revision pass (7 Dec 2026, after entries opened): the goalkeeper's
// line-tracking blend is now a named constant (AI.goalkeeperTrack, 0.85 —
// the value ai.js hardcoded before) instead of a magic number buried in
// ai.js. Tuning numbers are otherwise untouched: this pass fixes bugs and
// polishes, it does not rebalance a game whose seed sweep already plays
// well.

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle and the two goals (mouth + depth behind the line). */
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

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts two minutes of play; the clock counts down to 00:00. */
export const MATCH_SECONDS = 120;

/** Seconds the goal celebration lasts before the conceding team kicks off. */
export const CELEBRATION_SECONDS = 2.6;

export const PLAYER = {
  radius: 13,
  walkSpeed: 215,
  sprintSpeed: 305,
  dribbleFactor: 0.97,
  /** Seconds of close pressure before a tackle wins the ball. */
  tackleTime: 0.55,
  tackleRadius: 22,
  /** Chance a completed tackle actually wins the ball (else the defender stumbles). */
  tackleSuccess: 0.6,
  /** Seconds after a tackle before the same player can tackle again. */
  tackleCooldown: 0.8,
  /** Seconds a defender stumbles after a failed tackle. */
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
  /** Below this, sprinting does nothing until stamina recovers past it. */
  floor: 15,
};

export const AI = {
  /** How far ahead, in seconds, a chaser aims at the ball. */
  chaseLead: 0.25,
  /** Distance under which a defender presses the ball carrier. */
  pressRadius: 90,
  /** Distance under which the carrier passes instead of dribbling. */
  passUnderPressure: 34,
  /** Distance to goal under which the carrier shoots. */
  shootRange: 240,
  /** How often, per second, a carrier picks a pass when a lane is open. */
  passEagerness: 0.5,
  /** Seconds a player must hold the ball before passing or shooting: a first touch. */
  firstTouchSeconds: 0.35,
  goalkeeperLine: 26,
  goalkeeperRush: 150,
  /** How much of the ball's height the keeper tracks on its line (rest: centre). 0 = stays central, 1 = shadows the ball. */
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

/** Kickoff formation: five spots per team, as fractions of the pitch. */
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

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'riverside-strikers.best';
