export type PRNG = () => number;

/**
 * Deterministic mulberry32 PRNG for reproducible rounds and headless tests.
 */
export function createPRNG(seed: number): PRNG {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randInt(rng: PRNG, min: number, max: number): number {
  const low = Math.ceil(min);
  const high = Math.floor(max);
  if (high <= low) return low;
  return low + Math.floor(rng() * (high - low + 1));
}

export function pickOne<T>(rng: PRNG, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}
