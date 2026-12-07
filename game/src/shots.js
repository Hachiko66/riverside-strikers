// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by the autopilot on both sides, so the frame is what a short game really
// looks like and the same seed always gives the same frame.
//
// Revision pass (7 Dec 2026): the goal-scene fallback shot now aims with
// the PITCH constants instead of hardcoded goal-line numbers (1190, 90,
// 404, 316), so it stays correct if the pitch ever moves.

import { FIELD, MATCH_SECONDS, PITCH, STEP } from './config.js';
import { createWorld, startMatch, stepWorld } from './world.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 24;
const GOAL_LIMIT_SECONDS = 110;
const MATCH_LIMIT_SECONDS = 400;

/** Run `seconds` of autopilot play, stepping the fixed-step world. */
function simulate(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    stepWorld(world, null, true);
    if (world.phase === 'over') break;
  }
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    startMatch(world);
    // Simulate 24 seconds of actual play: skip over any goal celebration
    // so the frame shows the match in flow, not a banner.
    const target = MATCH_SECONDS - PLAY_SECONDS;
    for (let steps = 0; steps < 60 * (PLAY_SECONDS + 40); steps++) {
      stepWorld(world, null, true);
      if (world.phase === 'play' && world.clock <= target) break;
      if (world.phase === 'over') break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    startMatch(world);
    // Play until Riverside score, then let the celebration run a beat so
    // the banner and confetti are on screen.
    for (let t = 0; t < GOAL_LIMIT_SECONDS; t += STEP) {
      stepWorld(world, null, true);
      if (world.phase === 'goal' && world.lastScorer === 'home') break;
      if (world.phase === 'goal') {
        // Harbour scored instead: play on from the next kickoff.
        world.celebration = 0;
        stepWorld(world, null, true);
      }
    }
    if (world.phase === 'goal') {
      simulate(world, 0.9);
      return { screen: SCREEN_GOAL };
    }
    // No goal came in two minutes of autopilot play: stage one from the
    // live position instead — a real shot, taken by the rules, from the
    // ball's current spot, aimed at the far corner. Nothing is teleported:
    // the ball flies there under the same physics as a player's shot.
    const carrier = world.ball.owner;
    if (carrier) {
      const goalX = carrier.side === 'home' ? PITCH.right : PITCH.left;
      const corner = carrier.y < FIELD.height / 2 ? PITCH.goalBottom - 26 : PITCH.goalTop + 26;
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
  if (name === 'end') {
    startMatch(world);
    simulate(world, MATCH_LIMIT_SECONDS);
    return { screen: SCREEN_OVER };
  }
  // Start: the title screen over the kickoff formation.
  simulate(world, START_SECONDS);
  return { screen: SCREEN_TITLE };
}
