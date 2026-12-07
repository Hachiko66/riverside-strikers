// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by the autopilot on both sides — so the frame is what a short
// game genuinely looks like, and the same seed always gives the same frame.

import { FIELD, MATCH_SECONDS, PITCH, STEP } from './config.js';
import { createWorld, startMatch, stepWorld } from './world.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 24;
const GOAL_LIMIT_SECONDS = 110;
const MATCH_LIMIT_SECONDS = 400;

/** Step the world forward `seconds` of autopilot play. */
function simulate(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    stepWorld(world, null, true);
    if (world.phase === 'over') break;
  }
}

function stagePlay(world) {
  startMatch(world);
  // Twenty-four seconds of real play: skip past any goal celebration so
  // the frame shows the match in flow, not a banner. The extra forty
  // seconds of headroom covers celebrations eaten along the way.
  const targetClock = MATCH_SECONDS - PLAY_SECONDS;
  const maxSteps = 60 * (PLAY_SECONDS + 40);
  for (let steps = 0; steps < maxSteps; steps++) {
    stepWorld(world, null, true);
    if (world.phase === 'play' && world.clock <= targetClock) break;
    if (world.phase === 'over') break;
  }
  return { screen: SCREEN_PLAY };
}

function stageGoal(world) {
  startMatch(world);
  // Play until Riverside score, then let the celebration run a beat so
  // the banner and confetti are in the frame.
  for (let t = 0; t < GOAL_LIMIT_SECONDS; t += STEP) {
    stepWorld(world, null, true);
    if (world.phase === 'goal' && world.lastScorer === 'home') break;
    if (world.phase === 'goal') {
      // Harbour scored instead: skip the celebration and play on from
      // the next kickoff.
      world.celebration = 0;
      stepWorld(world, null, true);
    }
  }
  if (world.phase === 'goal') {
    simulate(world, 0.9);
    return { screen: SCREEN_GOAL };
  }
  return stageFallbackGoal(world);
}

function stageFallbackGoal(world) {
  // No goal came in two minutes of autopilot play: stage one from the
  // live position instead — a real shot, taken by the rules, from the
  // ball's current spot and aimed at the far corner. Nothing is teleported:
  // the ball flies there under the same physics as a player's shot.
  const carrier = world.ball.owner;
  if (carrier) {
    const goalX = carrier.side === 'home' ? PITCH.right : PITCH.left;
    const upperHalf = carrier.y < FIELD.height / 2;
    const corner = upperHalf ? PITCH.goalBottom - 26 : PITCH.goalTop + 26;
    world.ball.owner = null;
    world.ball.vx = (goalX - world.ball.x) * 2.2;
    world.ball.vy = (corner - world.ball.y) * 2.2;
    world.ball.vz = 220;
    for (let i = 0; i < 90; i++) {
      stepWorld(world, null, true);
      if (world.phase === 'goal') break;
    }
  }
  return { screen: world.phase === 'goal' ? SCREEN_GOAL : SCREEN_PLAY };
}

function stageEnd(world) {
  startMatch(world);
  simulate(world, MATCH_LIMIT_SECONDS);
  return { screen: SCREEN_OVER };
}

/**
 * Put `world` into the named scene (start, play, goal or end; anything
 * else is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'goal') return stageGoal(world);
  if (name === 'end') return stageEnd(world);
  // Start: the title screen over the kickoff formation.
  simulate(world, START_SECONDS);
  return { screen: SCREEN_TITLE };
}
