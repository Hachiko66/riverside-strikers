// A small seeded random number generator (mulberry32): the same seed gives the
// same game, which is what makes the screenshot scenes repeatable.
//
// Revision pass (7 Dec 2026): two small helpers the world now uses —
// rangeRandom for a value in [min, max) and intRandom for a whole number in
// [min, max] — so call sites read as what they mean instead of arithmetic
// on raw random() calls.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one item of `items` with the seeded random function. */
export function pickRandom(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** A value in [min, max) from the seeded random function. */
export function rangeRandom(random, min, max) {
  return min + random() * (max - min);
}

// intRandom(random, 0, 5) rolls a fair six-sided die: both ends included,
// so the range width is max - min + 1, not max - min.
/** A whole number in [min, max] (both ends included) from the seeded random function. */
export function intRandom(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}
