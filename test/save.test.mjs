import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate, parse, serialize, exportSave, importSave, saveTo, loadFrom, SAVE_KEY } from '../src/rules/save.js';
import { createGame, step, SAVE_VERSION } from '../src/rules/game.js';
import { playBot } from '../src/rules/bot.js';
import { loadContentSync } from '../src/rules/content-node.js';
const c = loadContentSync();
const v1 = {
  v: 1,
  seed: 42,
  day: 30,
  gold: 123,
  energy: 60,
  acted: false,
  skills: [20, 11, 9, 14],
  items: { salve: 2 },
  flags: { met_bori: true },
  bond: { bori: 3 },
  rivalIndex: 1,
};

test('a version 1 save climbs through every migration', () => {
  const copy = structuredClone(v1),
    s = migrate(v1);
  assert.deepEqual(v1, copy);
  assert.equal(s.v, SAVE_VERSION);
  assert.deepEqual(s.skills, { might: 20, lore: 11, craft: 9, heart: 14 });
  assert.equal(s.coins, 123);
  assert.equal(s.rival.index, 1);
  assert.equal(s.cave.best, 0);
  assert.equal(s.shards, 0);
  assert.ok(!('gold' in s) && !('rivalIndex' in s));
  assert.equal(step(s, { t: 'study', skill: 'lore' }, c)[0].k, 'study');
  assert.equal(s.partial, true);
});
test('a current save survives a round trip unchanged', () => {
  const { state } = playBot(5, c, { maxDays: 40 });
  assert.equal(serialize(parse(serialize(state))), serialize(state));
});
test('broken or future saves are refused with a message', () => {
  for (const t of [
    '',
    '{',
    'null',
    '{"v":"x"}',
    JSON.stringify({ ...createGame(1), v: 99 }),
    JSON.stringify({ ...createGame(1), coins: -5 }),
    JSON.stringify({ ...createGame(1), energy: null }),
  ])
    assert.throws(() => parse(t), Error, t);
});
test('export and import by code, with a checksum', () => {
  const { state } = playBot(6, c, { maxDays: 30 }),
    code = exportSave(state);
  assert.equal(serialize(importSave(` ${code}\n`)), serialize(state));
  const at = code.length - 40,
    bad = code.slice(0, at) + (code[at] === 'A' ? 'B' : 'A') + code.slice(at + 1);
  assert.throws(() => importSave(bad));
  assert.throws(() => importSave('hello'));
});
test('storage helpers cope with a storage that throws', () => {
  const m = new Map(),
    store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) },
    s = createGame(9);
  assert.equal(loadFrom(store), null);
  assert.ok(saveTo(store, s));
  assert.ok(m.has(SAVE_KEY));
  assert.equal(serialize(loadFrom(store)), serialize(s));
  const no = {
    getItem() {
      throw new Error('x');
    },
    setItem() {
      throw new Error('x');
    },
  };
  assert.equal(saveTo(no, s), false);
  assert.equal(loadFrom(no), null);
});
