// Seeded randomness for the island: a small integer hash, a smooth value noise built on it, and a
// mulberry32 stream for picking islet spots. The same seed always grows the same isle.

/** A 32-bit integer hash of a seed and two coordinates, as a float in [0, 1). */
export function hash2(seed, x, z, salt = 0) {
  let h = seed ^ Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(salt | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in [0, 1): integer lattice hashes blended with a cosine ease. */
export function noise2(seed, x, z, salt = 0) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const tx = x - x0;
  const tz = z - z0;
  const sx = (1 - Math.cos(tx * Math.PI)) / 2;
  const sz = (1 - Math.cos(tz * Math.PI)) / 2;
  const a = hash2(seed, x0, z0, salt);
  const b = hash2(seed, x0 + 1, z0, salt);
  const c = hash2(seed, x0, z0 + 1, salt);
  const d = hash2(seed, x0 + 1, z0 + 1, salt);
  return (a + (b - a) * sx) * (1 - sz) + (c + (d - c) * sx) * sz;
}

/** Two octaves of noise, in [0, 1). */
export function fbm2(seed, x, z, salt = 0) {
  return noise2(seed, x, z, salt) * 0.68 + noise2(seed, x * 2.1 + 17, z * 2.1 - 9, salt + 1) * 0.32;
}

/** A mulberry32 generator seeded from an integer. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
