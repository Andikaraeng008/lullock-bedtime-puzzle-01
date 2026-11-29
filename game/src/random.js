// A tiny seeded random source, so one seed always deals the same night:
// the same nest order, the same stars, the same opening frame.
export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) {
      return min + (max - min) * next();
    },
    pick(array) {
      return array[Math.floor(next() * array.length)];
    },
    // A fresh order of 0..n-1, shuffled with this source only.
    shuffle(count) {
      const order = [];
      for (let i = 0; i < count; i += 1) order.push(i);
      for (let i = count - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        const held = order[i];
        order[i] = order[j];
        order[j] = held;
      }
      return order;
    },
  };
}
