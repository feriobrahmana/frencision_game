// Seeded pseudo-random number generator.
//
// The engine must never call Math.random() directly: a run has to be replayable
// from its seed alone, otherwise no bug is reproducible and no balancing number
// is trustworthy. Presentation-only randomness (canvas jitter) stays outside
// this module — it must not consume from the simulation stream, because the
// render loop ticks at frame rate, independently of simulation days.

/** Any value accepted as a seed; normalised to a string label before use. */
export type Seed = string | number;

/**
 * The only source of randomness the simulation is allowed to touch. Tests
 * substitute their own implementation, so this is an interface rather than the
 * concrete return type of `createRng`.
 */
export interface Rng {
  /** The label this generator was built from — what a run is replayed by. */
  seed: string;
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [lo, hi], inclusive on both ends. */
  int(lo: number, hi: number): number;
  /** Uniform element of `arr`; undefined for an empty array. */
  pick<T>(arr: readonly T[]): T | undefined;
}

// xmur3 — turns an arbitrary seed string into a well-mixed 32-bit integer.
function hashString(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

// mulberry32 — small, fast, statistically fine for a game simulation.
function mulberry32(state: number): () => number {
  let a = state >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Wraps a raw `() => float in [0,1)` source into the interface the engine uses.
 * Exported so tests can drive the engine with a scripted sequence instead of a
 * real generator, without the engine needing a test-only code path.
 */
export function rngFrom(next: () => number, seed = 'custom'): Rng {
  return {
    seed,
    next,
    /** Integer in [lo, hi], inclusive on both ends. */
    int(lo: number, hi: number): number {
      if (hi < lo) return lo;
      return Math.min(hi, lo + Math.floor(next() * (hi - lo + 1)));
    },
    /** Uniform element of `arr`; undefined for an empty array. */
    pick<T>(arr: readonly T[]): T | undefined {
      if (!arr.length) return undefined;
      return arr[Math.min(arr.length - 1, Math.floor(next() * arr.length))];
    },
  };
}

/** Normalises any seed value into the canonical string label used for replay. */
export function seedLabel(seed: Seed): string {
  return typeof seed === 'string' ? seed : String(seed);
}

export function createRng(seed: Seed): Rng {
  const label = seedLabel(seed);
  return rngFrom(mulberry32(hashString(label)), label);
}

/**
 * A fresh random seed, for when the caller did not supply one. This is the only
 * place in the simulation path that touches Math.random, and it runs once per
 * game — the resulting label is stored on state so the run stays replayable.
 */
export function randomSeed(): string {
  return Math.random().toString(36).slice(2, 10);
}
