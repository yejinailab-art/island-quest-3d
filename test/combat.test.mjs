import test from 'node:test';
import assert from 'node:assert/strict';
import {
  damage,
  multiplier,
  createBattle,
  stepBattle,
  packInput,
  unpackInput,
  dirFromVector,
  pushInput,
  readInput,
  ELEMENTS,
  DIR16,
  ARENA_R,
} from '../src/rules/combat.js';
import { createGame, battleSetup, fighterStats } from '../src/rules/game.js';
import { loadContentSync } from '../src/rules/content-node.js';
const c = loadContentSync(),
  R = c.elements;
const player = {
  maxHp: 100,
  regen: 15,
  guard: 0,
  crit: 0,
  speed: 4,
  potions: 1,
  heal: 0.35,
  power: { ember: 0, wave: 0, sprout: 0, gale: 0 },
};
const dummy = (o = {}) => ({
  kind: 'nuknuk',
  name: 'x',
  element: 'sprout',
  ai: 'shoot',
  hp: 500,
  atk: 10,
  speed: 0,
  r: 0.5,
  ...o,
});
const run = (b, bits, n, seen = []) => {
  for (let i = 0; i < n; i++) {
    stepBattle(b, bits);
    seen.push(...b.events);
  }
  return seen;
};

test('the wheel is a closed cycle of four', () => {
  let e = 'wave';
  const seen = [];
  for (let i = 0; i < 4; i++) {
    seen.push(e);
    e = R.beats[e];
  }
  assert.equal(e, 'wave');
  assert.deepEqual([...seen].sort(), [...ELEMENTS].sort());
});
test('multipliers follow the wheel', () => {
  assert.equal(multiplier(R, 'wave', 'ember'), 1.6);
  assert.equal(multiplier(R, 'ember', 'wave'), 0.65);
  assert.equal(multiplier(R, 'wave', 'wave'), 0.85);
  assert.equal(multiplier(R, 'wave', 'sprout'), 1);
  assert.equal(multiplier(R, 'wave', null), 1);
});
test('damage formula', () => {
  assert.equal(damage({ base: 10 }), 10);
  assert.equal(damage({ base: 10, mult: 1.6 }), 16);
  assert.equal(damage({ base: 10, power: 50 }), 21);
  assert.equal(damage({ base: 10, guard: 100 }), 5);
  assert.equal(damage({ base: 10, crit: true }), 16);
  assert.equal(damage({ base: 0.1, guard: 900 }), 1);
});
test('input packs into one integer and back', () => {
  for (const x of [
    { dir: 0, cast: 0, dodge: false, potion: false },
    { dir: 16, cast: 4, dodge: true, potion: true },
    { dir: 7, cast: 2, dodge: false, potion: true },
  ])
    assert.deepEqual(unpackInput(packInput(x)), x);
  const l = [1, 1, 1, 2, 2, 1],
    r = l.reduce((a, b) => pushInput(a, b), []);
  assert.deepEqual(r, [1, 3, 2, 2, 1, 1]);
  assert.deepEqual([...readInput(r)], l);
});
test('directions are unit vectors and snap to the closest', () => {
  DIR16.forEach(([x, z], i) => {
    assert.ok(Math.abs(x * x + z * z - 1) < 1e-12);
    assert.equal(dirFromVector(x, z), i + 1);
  });
  assert.equal(dirFromVector(0.05, 0.05), 0);
});
test('a strong spell deals more than a weak one, and mana and cooldown are spent', () => {
  const hit = (cast) => {
    const b = createBattle({ seed: 1, rules: R, player, waves: [[dummy()]] }),
      ev = run(b, 0, 20);
    ev.push(...run(b, packInput({ cast }), 1));
    assert.ok(b.player.mana < 100);
    assert.ok(b.player.cd[ELEMENTS[cast - 1]] > 0);
    return run(b, 0, 60).find((e) => e.k === 'hit').dmg;
  };
  assert.equal(hit(ELEMENTS.indexOf('ember') + 1), 18);
  assert.equal(hit(ELEMENTS.indexOf('gale') + 1), 5);
});
test('rolling avoids damage and nobody leaves the arena', () => {
  const b = createBattle({ seed: 2, rules: R, player, waves: [[dummy({ ai: 'chase', speed: 4, atk: 20 })]] });
  let rolled = false;
  for (let i = 0; i < 900 && !b.over; i++) {
    const hp = b.player.hp,
      rolling = b.player.roll > 1;
    stepBattle(b, packInput({ dir: ((i >> 5) % 16) + 1, dodge: i % 40 === 0 }));
    if (rolling) {
      rolled = true;
      assert.equal(b.player.hp, hp);
    }
    for (const o of [b.player, ...b.foes]) assert.ok(Math.hypot(o.x, o.z) <= ARENA_R + 1e-6);
  }
  assert.ok(rolled);
});
test('waves follow each other and the fight ends', () => {
  const b = createBattle({ seed: 3, rules: R, player, waves: [[dummy({ hp: 5 })], [dummy({ hp: 5 })]] }),
    ev = [];
  for (let i = 0; i < 600 && !b.over; i++) run(b, packInput({ cast: 1 }), 1, ev);
  assert.equal(b.over, 'win');
  assert.equal(ev.filter((e) => e.k === 'wave').length, 1);
});
test('the boss walks through all four elements', () => {
  const s = createGame(1);
  s.cave.best = 3;
  const setup = battleSetup(s, { t: 'cave', floor: 3 }, c);
  setup.waves = [setup.waves[1]];
  setup.waves[0][0].hp = 1e6;
  setup.player.maxHp = 1e6;
  const b = createBattle(setup),
    seen = new Set();
  for (let i = 0; i < 1800; i++) {
    stepBattle(b, 0);
    seen.add(b.foes[0].element);
  }
  assert.equal(seen.size, 4);
});
test('skills and gear raise the matching numbers', () => {
  const s = createGame(1),
    a = fighterStats(s, c);
  s.skills.lore = 40;
  s.items.charm_wave = 1;
  s.items.cloak = 1;
  const b = fighterStats(s, c);
  assert.equal(b.power.wave - a.power.wave, 34 + 12);
  assert.equal(b.guard - a.guard, 16);
  assert.ok(b.regen > a.regen);
});
