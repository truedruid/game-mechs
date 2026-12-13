export function createPRNG(initialSeed = (Date.now() ^ 0x9e3779b9) >>> 0) {
  return {
    seed: initialSeed >>> 0,
    nonce: 0,

    next() {
      this.nonce++;
      let t = (this.seed + Math.imul(this.nonce, 0x6D2B79F5)) >>> 0;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },

    int(min, max) {
      return Math.floor(this.next() * (max - min + 1)) + min;
    },

    pick(arr) {
      return arr[Math.floor(this.next() * arr.length)];
    },

    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = this.int(0, i);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }
  };
}

export const PRNG = createPRNG();