import {
  bufferToBase64,
  base64ToBuffer,
} from '../audio/sound-process.js';
import {
  getAllCustomSounds,
  putCustomSoundRecord,
} from '../audio/sound-library.js';
import { getLanguage, t } from '../ui/i18n.js';

const STORAGE_KEY = 'tyhyi-klas:v1';
const SNAPSHOTS_KEY = 'tyhyi-klas:snapshots';
export const MAX_SNAPSHOTS = 5;

/** Class colors, readable on both the dark and the light-room background. */
export const CLASS_COLORS = ['#3B82F6', '#F97316', '#22C55E', '#A855F7', '#EC4899', '#EAB308', '#14B8A6', '#EF4444'];

/** Allowed "seconds of silence per star" values; bigger = slower, for older kids. */
export const STAR_SPEEDS = [30, 60, 90];

export const BUILTIN_SOUNDS = [
  { id: 'shush', title: 'Тшшш' },
  { id: 'chime', title: 'Кришталь' },
  { id: 'musicbox', title: 'Скринька' },
  { id: 'owl', title: 'Сова' },
  { id: 'drop', title: 'Крапля' },
  { id: 'breath', title: 'Вдих-видих' },
  { id: 'beep', title: 'Радар' },
  { id: 'bell', title: 'Дзвоник' },
  { id: 'arcade', title: 'Аркада' },
  { id: 'none', title: 'Без звуку' },
];

export const MAX_CLASS_NAME_LENGTH = 14;
export const MAX_PRIZE_HISTORY = 30;

export function createClassRecord(overrides = {}) {
  return {
    stars: 0,
    goal: 20,
    reward: t('defaultReward'),
    color: CLASS_COLORS[0],
    secondsPerStar: STAR_SPEEDS[0],
    totalStars: 0,
    tasksCompleted: 0,
    cleanTasks: 0,
    goalsReached: 0,
    quietSeconds: 0,
    prizeHistory: [],
    alertSound: '',
    ...overrides,
  };
}

/** First palette color no class uses yet (cycles once all are taken). */
export function nextClassColor(classes) {
  const used = new Set(Object.values(classes).map((c) => c.color));
  return CLASS_COLORS.find((c) => !used.has(c)) || CLASS_COLORS[Object.keys(classes).length % CLASS_COLORS.length];
}

/**
 * Class names in the teacher's order. The order lives in `state.classOrder`, because JS objects
 * always list integer-like keys ("7", "11") first, so key order alone can't hold it.
 */
export function classNames(state) {
  const keys = Object.keys(state.classes || {});
  const order = Array.isArray(state.classOrder) ? state.classOrder.filter((n) => keys.includes(n)) : [];
  return [...new Set([...order, ...keys])];
}

/**
 * Returns a copy of the `names` order with `name` moved to position `toIndex`.
 * Returns null for an unknown name.
 */
export function reorderClassRecord(names, name, toIndex) {
  const next = [...names];
  const from = next.indexOf(name);
  if (from === -1) return null;
  next.splice(from, 1);
  next.splice(Math.max(0, Math.min(toIndex, next.length)), 0, name);
  return next;
}

/**
 * Leaderboard places by lifetime stars: { name: 1 | 2 | 3 }.
 * Classes with equal stars share a place; classes with 0 stars get none.
 */
export function rankClasses(classes) {
  const totals = [...new Set(Object.values(classes).map((c) => c.totalStars || 0).filter((t) => t > 0))]
    .sort((a, b) => b - a)
    .slice(0, 3);
  const places = {};
  for (const [name, c] of Object.entries(classes)) {
    const idx = totals.indexOf(c.totalStars || 0);
    if (idx !== -1) places[name] = idx + 1;
  }
  return places;
}

/** Appends a won prize to the class history (newest first, capped). */
export function recordPrize(classRecord, reward, date = new Date()) {
  const history = Array.isArray(classRecord.prizeHistory) ? classRecord.prizeHistory : [];
  classRecord.prizeHistory = [{ reward, date: date.toISOString() }, ...history].slice(0, MAX_PRIZE_HISTORY);
  return classRecord;
}

/**
 * Returns a copy of `classes` with `oldName` renamed to `newName`, keeping list order.
 * Returns null when the rename is impossible (empty, duplicate or unknown name).
 */
export function renameClassRecord(classes, oldName, newName) {
  const clean = String(newName || '').trim().slice(0, MAX_CLASS_NAME_LENGTH);
  if (!clean || !classes[oldName]) return null;
  if (clean !== oldName && classes[clean]) return null;
  const next = {};
  for (const [k, v] of Object.entries(classes)) {
    next[k === oldName ? clean : k] = v;
  }
  return next;
}

/**
 * Resolves which alert sound to play:
 * 1. Class-specific sound (if defined and valid)
 * 2. General settings alert sound (if valid)
 * 3. Default fallback: 'shush'
 *
 * If the sound is a custom sound, validCustomIds set/array must contain it;
 * otherwise it transparently falls back.
 *
 * @param {object} state
 * @param {Iterable<string>} [validCustomIds]
 * @returns {string} Sound ID to play
 */
export function resolveAlertSound(state, validCustomIds = null) {
  if (!state) return 'shush';
  const customSet = validCustomIds ? new Set(validCustomIds) : null;

  const isAvailable = (id) => {
    if (!id || id === 'none') return true;
    if (BUILTIN_SOUNDS.some((b) => b.id === id)) return true;
    if (id.startsWith('custom:')) {
      return customSet ? customSet.has(id) : true;
    }
    return false;
  };

  const activeClassName = state.activeClass;
  const activeClass = state.classes && state.classes[activeClassName];
  const classSound = activeClass?.alertSound;

  if (classSound && isAvailable(classSound)) {
    return classSound;
  }

  const globalSound = state.settings?.alertSound;
  if (globalSound && isAvailable(globalSound)) {
    return globalSound;
  }

  return 'shush';
}

const DEFAULT_STATE = {
  activeClass: '4-Б',
  classOrder: ['4-Б', '3-А'],
  classes: {
    '4-Б': createClassRecord({
      stars: 0,
      goal: 20,
      reward: '5 хв мультика',
      color: CLASS_COLORS[0],
    }),
    '3-А': createClassRecord({
      stars: 0,
      goal: 20,
      reward: 'Настільна гра',
      color: CLASS_COLORS[1],
    }),
  },
  settings: {
    mode: 'quiet',
    theme: 'critters',
    sensitivity: 0,
    balls: 40,
    ballScale: 1.0,        // 0.2 .. 2.0 (step 0.1)
    sidebarPos: null,      // { x, y } in px or null for default css placement
    alertSound: 'shush',
    alertRepeatSec: 8,
    volume: 0.85,
    lightRoom: false,
    drainOnRed: true,
    lang: 'uk',
    ambientBaselineDb: -55,
    micDeviceId: '',
    setupDone: false,

    sidebarCollapsed: false,
    sidebarSort: 'manual', // 'manual' (teacher's drag order) | 'stars' (leaderboard)
  },
};

const finite = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const count = (v) => Math.max(0, Math.round(finite(v, 0)));

/**
 * Keeps only settings whose type matches the default, so a hand-edited or hostile backup
 * can't smuggle strings into numeric fields (they end up in innerHTML) or add unknown keys.
 */
function normalizeSettings(rawSettings) {
  const s = rawSettings && typeof rawSettings === 'object' ? rawSettings : {};
  const out = { ...DEFAULT_STATE.settings };
  for (const [key, def] of Object.entries(DEFAULT_STATE.settings)) {
    const v = s[key];
    if (def === null || v === undefined) continue;
    if (typeof def === 'number' ? finite(v, null) !== null : typeof v === typeof def) out[key] = v;
  }

  out.ballScale = clamp(Math.round(out.ballScale * 10) / 10, 0.2, 2.0);
  out.balls = clamp(Math.round(out.balls), 10, 150);
  out.volume = clamp(out.volume, 0, 1);
  out.alertRepeatSec = clamp(out.alertRepeatSec, 0, 60);
  out.alertSound = normalizeSoundId(out.alertSound) || 'shush';
  out.sensitivity = clamp(Math.round(out.sensitivity), -25, 25);
  if (out.ambientBaselineDb <= -72 || out.ambientBaselineDb > -15) {
    out.ambientBaselineDb = -55;
  }
  out.sidebarPos =
    s.sidebarPos && finite(s.sidebarPos.x, null) !== null && finite(s.sidebarPos.y, null) !== null
      ? { x: Math.round(s.sidebarPos.x), y: Math.round(s.sidebarPos.y) }
      : null;
  return out;
}

function normalizeSoundId(v) {
  if (typeof v !== 'string') return '';
  const clean = v.trim();
  if (!clean) return '';
  if (BUILTIN_SOUNDS.some((b) => b.id === clean)) return clean;
  // Custom sounds follow custom:<alphanumeric/hyphen> pattern
  if (/^custom:[a-z0-9_-]{3,32}$/i.test(clean)) return clean;
  return '';
}

function normalizeClassRecord(v, index) {
  const r = v && typeof v === 'object' ? v : {};
  const stars = count(r.stars);
  return createClassRecord({
    stars,
    goal: clamp(Math.round(finite(r.goal, 20)), 3, 200),
    reward: typeof r.reward === 'string' ? r.reward : t('defaultReward'),
    color: /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : CLASS_COLORS[index % CLASS_COLORS.length],
    secondsPerStar: STAR_SPEEDS.includes(r.secondsPerStar) ? r.secondsPerStar : STAR_SPEEDS[0],
    totalStars: Math.max(count(r.totalStars), stars),
    tasksCompleted: count(r.tasksCompleted),
    cleanTasks: count(r.cleanTasks),
    goalsReached: count(r.goalsReached),
    quietSeconds: count(r.quietSeconds),
    prizeHistory: Array.isArray(r.prizeHistory)
      ? r.prizeHistory
          .filter((p) => p && typeof p.reward === 'string' && typeof p.date === 'string')
          .map((p) => ({ reward: p.reward, date: p.date }))
          .slice(0, MAX_PRIZE_HISTORY)
      : [],
    alertSound: normalizeSoundId(r.alertSound),
    capsulesGranted: r.capsulesGranted !== undefined ? count(r.capsulesGranted) : Math.floor(Math.max(count(r.totalStars), stars) / 3),
    collection: normalizeCollection(r.collection),
  });
}

function normalizeCollection(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    const id = Number(k);
    if (Number.isInteger(id) && id > 0 && id < 32 && Number.isFinite(v)) {
      out[id] = (v >>> 0);
    }
  }
  return out;
}

/** Shared cleanup for saved state, snapshots and imported backups. Returns null without classes. */
export function normalizeState(raw) {
  if (!raw || typeof raw !== 'object' || !raw.classes || typeof raw.classes !== 'object') return null;
  const names = classNames(raw).filter((n) => n.trim()).slice(0, 100);
  if (names.length === 0) return null;

  const classes = {};
  names.forEach((n, i) => {
    classes[n] = normalizeClassRecord(raw.classes[n], i);
  });

  return {
    activeClass: Object.hasOwn(classes, raw.activeClass) ? raw.activeClass : names[0],
    classOrder: names,
    classes,
    settings: normalizeSettings(raw.settings),
  };
}

export class StorageManager {
  static load() {
    const freshDefault = () => {
      const primary = t('defaultClassPrimary');
      const secondary = t('defaultClassSecondary');
      return {
        activeClass: primary,
        classOrder: [primary, secondary],
        classes: {
          [primary]: createClassRecord({
            stars: 0,
            goal: 20,
            reward: t('defaultReward'),
            color: CLASS_COLORS[0],
          }),
          [secondary]: createClassRecord({
            stars: 0,
            goal: 20,
            reward: t('defaultRewardBoardGame'),
            color: CLASS_COLORS[1],
          }),
        },
        settings: {
          ...JSON.parse(JSON.stringify(DEFAULT_STATE.settings)),
          lang: getLanguage(),
        },
      };
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return freshDefault();
      const parsed = JSON.parse(raw);
      return normalizeState(parsed) || normalizeState({ ...freshDefault(), settings: parsed?.settings });
    } catch {
      return freshDefault();
    }
  }

  /** Returns false when the browser refused to store (quota full or storage disabled). */
  static save(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      this.lastSaveFailed = false;
      return true;
    } catch {
      this.lastSaveFailed = true;
      return false;
    }
  }

  // ---------------------------------------------------------------------------
  // Rolling Snapshots (last 5 automatic restore points)
  // ---------------------------------------------------------------------------

  static getSnapshots() {
    try {
      const raw = localStorage.getItem(SNAPSHOTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  static takeSnapshot(state, label = t('backupAutoSaveDefault')) {
    if (!state || !state.classes) return null;
    try {
      const snapshots = this.getSnapshots();
      const count = Object.keys(state.classes).length;
      const totalStars = Object.values(state.classes).reduce((sum, c) => sum + (c.stars || 0), 0);

      const snapshot = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: new Date().toISOString(),
        label,
        classesCount: count,
        totalStars,
        activeClass: state.activeClass,
        state: JSON.parse(JSON.stringify(state)),
      };

      // Put newest first, keep at most MAX_SNAPSHOTS
      const updated = [snapshot, ...snapshots.filter((s) => s.id !== snapshot.id)].slice(0, MAX_SNAPSHOTS);
      localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(updated));
      return snapshot;
    } catch {
      // Quota or disabled storage
      return null;
    }
  }

  static restoreSnapshot(id) {
    const snapshots = this.getSnapshots();
    const target = snapshots.find((s) => s.id === id);
    if (!target || !target.state) return null;

    const restored = normalizeState(target.state);
    if (!restored) return null;

    // Safety snapshot of current state before rolling back; don't overwrite anything without it
    if (!this.takeSnapshot(this.load(), t('snapBeforeRestore'))) return null;

    this.save(restored);
    return restored;
  }

  // ---------------------------------------------------------------------------
  // Backup File Export & Import (JSON file for teachers to save on flash drive)
  // ---------------------------------------------------------------------------

  static exportBackup(state, customSounds = []) {
    const formattedCustom = Array.isArray(customSounds)
      ? customSounds
          .map((r) => ({
            id: r.id,
            name: r.name,
            addedAt: r.addedAt,
            wavBase64: r.wav ? bufferToBase64(r.wav) : (r.wavBase64 || ''),
          }))
          .filter((s) => s.wavBase64)
      : [];

    return {
      appName: 'tyhyi-klas',
      version: '1.1',
      exportedAt: new Date().toISOString(),
      classesCount: Object.keys(state.classes || {}).length,
      customSoundsCount: formattedCustom.length,
      customSounds: formattedCustom,
      state: JSON.parse(JSON.stringify(state)),
    };
  }

  static async exportBackupWithSounds(state) {
    try {
      const records = await getAllCustomSounds();
      return this.exportBackup(state, records);
    } catch {
      return this.exportBackup(state, []);
    }
  }

  static importBackup(jsonString) {
    try {
      const parsed = typeof jsonString === 'string' ? JSON.parse(jsonString) : jsonString;
      const nextState = normalizeState(parsed?.state || parsed);
      if (!nextState) {
        return { success: false, error: t('importErrInvalid') };
      }

      // Restore custom sounds asynchronously if present
      if (Array.isArray(parsed?.customSounds) && parsed.customSounds.length > 0) {
        setTimeout(async () => {
          for (const item of parsed.customSounds) {
            try {
              if (
                item &&
                typeof item.id === 'string' &&
                /^custom:[a-z0-9_-]{3,32}$/i.test(item.id) &&
                typeof item.wavBase64 === 'string' &&
                item.wavBase64.length > 44
              ) {
                const buffer = base64ToBuffer(item.wavBase64);
                await putCustomSoundRecord({
                  id: item.id,
                  name: item.name || t('customSoundDefault'),
                  addedAt: item.addedAt,
                  wav: buffer,
                });
              }
            } catch {
              // Ignore broken sound record
            }
          }
        }, 0);
      }

      // Take safety backup of current state first; refuse to import if it couldn't be stored
      if (!this.takeSnapshot(this.load(), t('snapBeforeImport'))) {
        return { success: false, error: t('importErrNoSpaceSafety') };
      }

      if (!this.save(nextState)) {
        return { success: false, error: t('importErrNoSpaceSave') };
      }
      return { success: true, state: nextState };
    } catch (err) {
      return { success: false, error: t('importErrRead', { message: err.message }) };
    }
  }

  // ---------------------------------------------------------------------------
  // Persistent Storage API (protects against browser clearing storage on low disk)
  // ---------------------------------------------------------------------------

  static async requestPersistentStorage() {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      try {
        const isPersisted = await navigator.storage.persisted();
        if (isPersisted) return true;
        return await navigator.storage.persist();
      } catch {
        return false;
      }
    }
    return false;
  }
}
