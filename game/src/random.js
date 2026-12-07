// Seeded randomness (mulberry32). One seed, one game: the same seed replays
// the same match, which is what keeps the screenshot scenes repeatable.
// The helpers below just spell out what call sites mean — a value inside a
// range, a whole number inside a range, one item picked from a list —
// instead of leaving raw random() arithmetic scattered through the world.

export function createRandom(seed) {
  let state = seed | 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** One of `items`, chosen with the seeded stream. */
export function pickRandom(random, items) {
  const index = Math.floor(random() * items.length);
  return items[index];
}

/** A value in [min, max) from the seeded stream. */
export function rangeRandom(random, min, max) {
  return min + random() * (max - min);
}

// Rolling intRandom(random, 0, 5) is a fair six-sided die: both ends count,
// so the span is max - min + 1, not max - min.
/** A whole number in [min, max], both ends included, from the seeded stream. */
export function intRandom(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}
