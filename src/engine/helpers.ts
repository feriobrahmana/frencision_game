// Deliberately RNG-free. Random helpers used to live here, which made it easy
// to pull unseeded randomness into the simulation by accident — the engine now
// draws everything from its seeded RNG (src/rng.ts) instead.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
