// A tiny seeded random source (mulberry32): the same seed always deals the same rain,
// which is what makes the staged screenshots reproducible. Unseeded, it falls back to
// Math.random so a real game never repeats itself.
export function createRandom(seed) {
  let state = (seed ?? Math.floor(Math.random() * 4294967296)) >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
