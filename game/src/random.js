// Seeded randomness, built on mulberry32. A single seed replays a single
// match: the same seed always gives the same game, which is what makes the
// screenshot scenes repeatable. The small helpers here only spell out what
// callers mean — a value inside a range, a whole number inside a range, one
// item picked from a list — instead of leaving raw random() arithmetic
// scattered through the match code.

export function createRandom(startingSeed) {
  let counter = startingSeed | 0;
  const draw = function drawNext() {
    counter = (counter + 0x6d2b79f5) | 0;
    let scrambled = Math.imul(counter ^ (counter >>> 15), 1 | counter);
    scrambled = (scrambled + Math.imul(scrambled ^ (scrambled >>> 7), 61 | scrambled)) ^ scrambled;
    const top = scrambled ^ (scrambled >>> 14);
    return (top >>> 0) / 4294967296;
  };
  return draw;
}

/** One of `choices`, chosen with the seeded stream. */
export function pickRandom(stream, choices) {
  const slot = Math.floor(stream() * choices.length);
  const picked = choices[slot];
  return picked;
}

/** A value in [low, high) from the seeded stream. */
export function rangeRandom(stream, low, high) {
  const span = high - low;
  const value = low + stream() * span;
  return value;
}

// Rolling intRandom(stream, 0, 5) is a fair six-sided die: both ends count,
// so the span is high - low + 1, not high - low.
/** A whole number in [low, high], both ends included, from the seeded stream. */
export function intRandom(stream, low, high) {
  const span = high - low + 1;
  const rolled = low + Math.floor(stream() * span);
  return rolled;
}
