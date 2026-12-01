import { describe, it, expect } from 'vitest';
import {
  CAPSULE_INTERVAL_STARS,
  SLEEPERS_COUNT,
  SLEEPERS_SET_ID,
  shouldAwardCapsule,
  countFound,
  drawSleeper,
  encodeClassCode,
  decodeClassCode,
} from '../src/game/capsules.js';
import { StarManager } from '../src/game/stars.js';
import { normalizeState } from '../src/game/storage.js';

describe('WP5 Capsule Collection ("Сплюшки")', () => {
  it('awards 1 capsule every 3 stars and never in demo mode', () => {
    expect(CAPSULE_INTERVAL_STARS).toBe(3);
    expect(shouldAwardCapsule(0, false)).toBe(false);
    expect(shouldAwardCapsule(1, false)).toBe(false);
    expect(shouldAwardCapsule(2, false)).toBe(false);
    expect(shouldAwardCapsule(3, false)).toBe(true);
    expect(shouldAwardCapsule(6, false)).toBe(true);
    expect(shouldAwardCapsule(3, true)).toBe(false);
    expect(shouldAwardCapsule(6, true)).toBe(false);
  });

  it('draws no duplicates and locks legendaries until 15 finds', () => {
    // With 0 finds, legendaries (21..23) are locked even when rng=0.9999
    const pick = drawSleeper(0, () => 0.9999);
    expect(pick).toBeGreaterThanOrEqual(0);
    expect(pick).toBeLessThan(21);

    // With 15 finds (bits 0..14 set), legendaries (21..23) are unlocked
    const mask15 = (1 << 15) - 1;
    expect(countFound(mask15)).toBe(15);
    const pickHigh = drawSleeper(mask15, () => 0.9999);
    expect(pickHigh).toBeGreaterThanOrEqual(21);
    expect(pickHigh).toBeLessThan(SLEEPERS_COUNT);

    // With all 24 bits set, returns null
    const fullMask = (1 << SLEEPERS_COUNT) - 1;
    expect(drawSleeper(fullMask)).toBeNull();
  });

  it('encodes and decodes 8-char base32 class codes with checksum', () => {
    const bitmask = (1 << 0) | (1 << 5) | (1 << 19) | (1 << 23);
    const code = encodeClassCode(SLEEPERS_SET_ID, bitmask);
    expect(code).toHaveLength(8);
    expect(decodeClassCode(code)).toEqual({ setId: SLEEPERS_SET_ID, bitmask });

    // Tampered character fails checksum
    const tampered = (code[0] === 'A' ? 'B' : 'A') + code.slice(1);
    expect(decodeClassCode(tampered)).toBeNull();
    expect(decodeClassCode('SHORT')).toBeNull();
  });

  it('preserves classes[name].collection in normalizeState round-trip', () => {
    const state = normalizeState({
      activeClass: '3-А',
      classes: {
        '3-А': {
          stars: 6,
          collection: { 1: 0b101011 },
        },
      },
    });
    expect(state.classes['3-А'].collection).toEqual({ 1: 0b101011 });
  });

  it('drains partial star progress on red zone when drainOnRed is true (default)', () => {
    const sm = new StarManager({ secondsPerStar: 30, initialStars: 2 });
    sm.update('green', 20);
    const res = sm.update('red', 2);
    // Drains 2 * 2 = 4s from 20s -> 16s remaining (not 0)
    expect(res.progress).toBeCloseTo(16 / 30, 2);
    expect(sm.stars).toBe(2);

    const smZero = new StarManager({ secondsPerStar: 30, drainOnRed: false });
    smZero.update('green', 20);
    const resZero = smZero.update('red', 2);
    expect(resZero.progress).toBe(0);
  });

  it('persists drainOnRed setting and migrates legacy capsulesGranted', () => {
    const state = normalizeState({
      settings: { drainOnRed: false },
      classes: {
        '4-Б': { stars: 10, totalStars: 14 },
      },
    });
    expect(state.settings.drainOnRed).toBe(false);
    expect(state.classes['4-Б'].capsulesGranted).toBe(Math.floor(14 / 3));
  });
});
