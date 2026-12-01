/**
 * Classroom Capsule Collection ("Сплюшки") — 24 procedural creatures per class.
 * 1 capsule every 3 stars (disabled in demo mode).
 */

export const CAPSULE_INTERVAL_STARS = 3;
export const SLEEPERS_SET_ID = 1;
export const SLEEPERS_COUNT = 24;
export const LEGENDARY_UNLOCK_FINDS = 15;

const BASE32_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Returns true if a capsule should be awarded at this star count.
 * @param {number} totalStars
 * @param {boolean} [isDemoMode=false]
 */
export function shouldAwardCapsule(totalStars, isDemoMode = false) {
  if (isDemoMode) return false;
  return totalStars > 0 && totalStars % CAPSULE_INTERVAL_STARS === 0;
}

/** Counts set bits in a 24-bit integer. */
export function countFound(bitmask) {
  let n = bitmask >>> 0;
  let count = 0;
  while (n) {
    count += n & 1;
    n >>>= 1;
  }
  return count;
}

/**
 * Returns rarity tier for sleeper index 0..23:
 * 0..5: starter, 6..11: common, 12..17: rare, 18..20: epic, 21..23: legendary
 */
export function getSleeperRarity(index) {
  if (index < 6) return 'starter';
  if (index < 12) return 'common';
  if (index < 18) return 'rare';
  if (index < 21) return 'epic';
  return 'legendary';
}

function getWeight(rarity) {
  if (rarity === 'starter' || rarity === 'common') return 60;
  if (rarity === 'rare') return 30;
  return 10;
}

/**
 * Draws a new unowned sleeper index (0..23) using 60/30/10 weights.
 * Legendaries (21..23) unlock only after 15 finds.
 * Returns null if all 24 are already collected.
 */
export function drawSleeper(bitmask, rng = Math.random) {
  const mask = bitmask >>> 0;
  const found = countFound(mask);
  const maxIndex = found >= LEGENDARY_UNLOCK_FINDS ? SLEEPERS_COUNT : 21;

  const candidates = [];
  let totalWeight = 0;
  for (let i = 0; i < maxIndex; i++) {
    if ((mask & (1 << i)) === 0) {
      const w = getWeight(getSleeperRarity(i));
      candidates.push({ index: i, weight: w });
      totalWeight += w;
    }
  }

  if (candidates.length === 0) return null;

  let roll = rng() * totalWeight;
  for (const c of candidates) {
    roll -= c.weight;
    if (roll <= 0) return c.index;
  }
  return candidates[candidates.length - 1].index;
}

function computeChecksum(setId, bitmask) {
  const m = bitmask >>> 0;
  return (setId ^ m ^ (m >>> 8) ^ (m >>> 16) ^ (m >>> 24)) & 0x7;
}

/**
 * Encodes (setId: 5 bits, bitmask: 32 bits, checksum: 3 bits) into an 8-char base32 code.
 */
export function encodeClassCode(setId, bitmask) {
  const s = setId & 0x1f;
  const m = bitmask >>> 0;
  const chk = computeChecksum(s, m);
  let packed = (BigInt(s) << 35n) | (BigInt(m) << 3n) | BigInt(chk);

  const chars = new Array(8);
  for (let i = 7; i >= 0; i--) {
    chars[i] = BASE32_ALPHABET[Number(packed & 0x1fn)];
    packed >>= 5n;
  }
  return chars.join('');
}

/**
 * Decodes an 8-char base32 class code. Returns { setId, bitmask } or null if invalid.
 */
export function decodeClassCode(code) {
  if (typeof code !== 'string') return null;
  const clean = code.trim().toUpperCase().replace(/[\s-]/g, '');
  if (clean.length !== 8) return null;

  let packed = 0n;
  for (let i = 0; i < 8; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx < 0) return null;
    packed = (packed << 5n) | BigInt(idx);
  }

  const chk = Number(packed & 0x7n);
  const bitmask = Number((packed >> 3n) & 0xffffffffn) >>> 0;
  const setId = Number((packed >> 35n) & 0x1fn);

  if (chk !== computeChecksum(setId, bitmask)) return null;
  return { setId, bitmask };
}
