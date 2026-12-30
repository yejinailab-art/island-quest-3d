// Versioned save file. Each migration lifts a save by one version.
import { SAVE_VERSION, createGame } from './game.js';
import { hashSeed } from './rng.js';
export const SAVE_KEY = 'island-quest.save';

export const MIGRATIONS = {
  // v1 kept skills as a list and had no cave data.
  1: (s) => {
    const [might, lore, craft, heart] = s.skills;
    const { gold, ...rest } = s;
    return { ...rest, v: 2, coins: gold, skills: { might, lore, craft, heart }, cave: { best: 0, runs: 0 } };
  },
  // v2 had a flat rival counter, no shards and no action log (log: null means "cannot be replayed").
  2: (s) => {
    const { rivalIndex, ...rest } = s;
    return {
      ...rest,
      v: 3,
      shards: 0,
      rival: { index: rivalIndex || 0, tries: 0, firstTry: [], wonOn: [] },
      log: null,
    };
  },
};

export function migrate(data) {
  if (!data || typeof data !== 'object' || !Number.isInteger(data.v)) throw new Error('저장 파일이 아니에요');
  if (data.v > SAVE_VERSION) throw new Error('더 새로운 버전에서 만든 저장이에요');
  let s = structuredClone(data);
  while (s.v < SAVE_VERSION) {
    const up = MIGRATIONS[s.v];
    if (!up) throw new Error(`v${s.v} 저장은 읽을 수 없어요`);
    s = up(s);
  }
  const base = createGame(s.seed || 1);
  s = {
    ...base,
    rng: hashSeed('game', s.seed || 1, s.day || 1),
    ...s,
    skills: { ...base.skills, ...s.skills },
    totals: { ...base.totals, ...s.totals },
  };
  if (s.log === null) s.log = undefined;
  validate(s);
  if (!s.log) {
    s.log = [];
    s.partial = true;
  }
  return s;
}
function validate(s) {
  const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
  const ok =
    num(s.day, 1, 1e5) &&
    num(s.coins, 0, 1e9) &&
    num(s.energy, 0, 100) &&
    num(s.shards, 0, 1e6) &&
    Object.values(s.skills).every((v) => num(v, 0, 100)) &&
    s.rival &&
    num(s.rival.index, 0, 4) &&
    s.cave &&
    num(s.cave.best, 0, 3) &&
    typeof s.items === 'object';
  if (!ok) throw new Error('저장 값이 망가졌어요');
}

export const serialize = (s) => JSON.stringify(s);
export const parse = (text) => {
  let d;
  try {
    d = JSON.parse(text);
  } catch {
    throw new Error('저장 파일을 읽을 수 없어요');
  }
  return migrate(d);
};

function checksum(t) {
  return hashSeed(t).toString(16).padStart(8, '0');
}
/** One line of text that can be copied or saved as a file. */
export function exportSave(s) {
  const t = serialize(s),
    bytes = new TextEncoder().encode(t);
  let bin = '';
  for (const x of bytes) bin += String.fromCharCode(x);
  return `IQ3.${checksum(t)}.${btoa(bin)}`;
}
export function importSave(code) {
  const m = /^IQ3\.([0-9a-f]{8})\.([A-Za-z0-9+/=]+)$/.exec(code.trim());
  if (!m) throw new Error('저장 코드가 아니에요');
  const text = new TextDecoder().decode(Uint8Array.from(atob(m[2]), (ch) => ch.charCodeAt(0)));
  if (checksum(text) !== m[1]) throw new Error('저장 코드가 중간에 바뀌었어요');
  return parse(text);
}

export function saveTo(storage, s) {
  try {
    storage.setItem(SAVE_KEY, serialize(s));
    return true;
  } catch {
    return false;
  }
}
export function loadFrom(storage) {
  let t = null;
  try {
    t = storage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
  return t ? parse(t) : null;
}
