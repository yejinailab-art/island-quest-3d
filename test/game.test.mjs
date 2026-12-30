import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, canDo, rivalHere, nextRivalDay, replay, STUDY, SEASON } from '../src/rules/game.js';
import { playBot, BOTS } from '../src/rules/bot.js';
import { loadContentSync } from '../src/rules/content-node.js';
import { checkScripts, pickTalk, DialogueRun, josa } from '../src/rules/dialogue.js';
import { serialize } from '../src/rules/save.js';
const c = loadContentSync();

test('one action per day', () => {
  const s = createGame(1);
  assert.equal(step(s, { t: 'study', skill: 'lore' }, c)[0].k, 'study');
  assert.equal(step(s, { t: 'work', job: 'farm' }, c)[0].k, 'no');
  step(s, { t: 'sleep' }, c);
  assert.equal(s.day, 2);
  assert.equal(step(s, { t: 'work', job: 'farm' }, c)[0].k, 'work');
});
test('study costs money and energy, work earns, rest restores', () => {
  const s = createGame(5);
  const [e] = step(s, { t: 'study', skill: 'might' }, c);
  assert.equal(s.coins, 60 - STUDY.tuition);
  assert.equal(s.energy, 100 - STUDY.energy);
  assert.ok(e.gain > 4 && e.gain < 8);
  step(s, { t: 'sleep' }, c);
  const before = s.coins,
    [w] = step(s, { t: 'work', job: 'pier' }, c);
  assert.ok(w.pay >= 30 && w.pay <= 40);
  assert.equal(s.coins, before + w.pay);
  step(s, { t: 'sleep' }, c);
  s.energy = 20;
  step(s, { t: 'rest' }, c);
  assert.equal(s.energy, 68);
});
test('being tired makes learning worse', () => {
  const gain = (energy) => {
    const s = createGame(9);
    s.energy = energy;
    return step(s, { t: 'study', skill: 'craft' }, c)[0].gain;
  };
  assert.ok(gain(20) < gain(90) * 0.8);
});
test('the shop checks money, shards and limits', () => {
  const s = createGame(1);
  s.coins = 500;
  assert.equal(canDo(s, { t: 'buy', item: 'charm_wave' }, c), '빛조각이 모자라요');
  s.shards = 3;
  step(s, { t: 'buy', item: 'charm_wave' }, c);
  assert.equal(s.shards, 0);
  s.shards = 3;
  assert.equal(canDo(s, { t: 'buy', item: 'charm_wave' }, c), '이미 있어요');
  step(s, { t: 'buy', item: 'salve' }, c);
  step(s, { t: 'buy', item: 'salve' }, c);
  assert.equal(s.items.salve, 3);
  assert.equal(canDo(s, { t: 'buy', item: 'salve' }, c), '더 못 들어요');
  s.coins = 0;
  assert.equal(canDo(s, { t: 'buy', item: 'lunch' }, c), '동전이 모자라요');
});
test('a rival comes on days 28, 56, 84 and 112', () => {
  const s = createGame(1),
    days = [];
  while (s.day < 113) {
    const r = step(s, { t: 'sleep' }, c).find((e) => e.k === 'rival');
    if (r) {
      days.push(s.day);
      s.rival.index++;
    }
  }
  assert.deepEqual(days, [28, 56, 84, 112]);
  const t = createGame(1);
  assert.equal(nextRivalDay(t), SEASON);
  assert.ok(!rivalHere(t, c));
  assert.equal(canDo(t, { t: 'duel' }, c), '아직 지기가 없어요');
});
test('a refused action changes nothing', () => {
  const s = createGame(3),
    a = serialize(s);
  for (const x of [
    { t: 'duel' },
    { t: 'cave', floor: 3 },
    { t: 'fly' },
    { t: 'buy', item: 'bigcore' },
    { t: 'talk', script: 'nope' },
  ])
    step(s, x, c);
  assert.equal(serialize(s), a);
});

test('dialogue scripts only use ids that exist', () => {
  assert.deepEqual(checkScripts(c.dialogue, c), []);
});
test('the checker does find broken scripts', () => {
  const bad = [
    {
      id: 'x',
      npc: 'ghost',
      when: { notFlag: 'never' },
      give: { item: 'sword' },
      start: 'a',
      nodes: { a: { who: 'nobody', text: 'hi', next: 'zz' }, b: { who: 'naru', text: 'lost', next: null } },
    },
  ];
  assert.equal(checkScripts(bad, c).length, 6);
});
test('other data files only use ids that exist', () => {
  for (const [id, s] of Object.entries(c.skills)) {
    assert.ok(c.people[s.mentor], id);
    assert.ok(c.elements.info[s.element], id);
    assert.equal(c.elements.info[s.element].skill, id);
  }
  for (const [id, j] of Object.entries(c.jobs)) assert.ok(c.people[j.boss] && c.skills[j.skill], id);
  for (const f of c.cave.floors) for (const w of f.waves) for (const m of w) assert.ok(c.monsters[m], m);
  for (const r of c.rivals) assert.ok(c.people[r.id] && c.elements.info[r.element] && c.elements.info[r.second], r.id);
});
test('villagers greet first, then talk differently', () => {
  const s = createGame(1);
  for (const [id, p] of Object.entries(c.people)) if (p.home) assert.ok(pickTalk(c.dialogue, id, s), id);
  assert.equal(pickTalk(c.dialogue, 'bori', s).id, 'bori_first');
  s.energy = 50;
  step(s, { t: 'talk', script: 'bori_first' }, c);
  assert.equal(s.energy, 84);
  step(s, { t: 'sleep' }, c);
  assert.equal(pickTalk(c.dialogue, 'bori', s).id, 'bori_night');
  step(s, { t: 'talk', script: 'bori_night', picks: [0] }, c);
  assert.equal(s.bond.bori, 4);
});
test('typewriter shows letters one by one; a tap completes them', () => {
  const r = new DialogueRun(c.dialogue.find((d) => d.id === 'prologue'));
  assert.equal(r.tick(0.5, 10), 5);
  assert.equal([...r.text].length, 5);
  assert.equal(r.advance(), 'filled');
  assert.equal(r.advance(), 'next');
  assert.equal(r.text, '');
  assert.equal(josa('가람', '과', '와'), '가람과');
  assert.equal(josa('보리', '과', '와'), '보리와');
});

test('the same seed and log rebuild the same game, fights included', () => {
  const { state } = playBot(77, c, { level: 'careful' }),
    again = replay(77, state.log, c);
  assert.ok(state.log.some((a) => a.t === 'duel') && state.log.some((a) => a.t === 'cave'));
  assert.equal(serialize(again), serialize(state));
  assert.notEqual(serialize(playBot(78, c, { level: 'careful' }).state), serialize(state));
});
test('bots of every level finish the story', () => {
  for (const level of Object.keys(BOTS))
    for (const seed of [1, 2, 3, 4, 5]) {
      const { state } = playBot(seed, c, { level });
      assert.ok(state.ended, `${level} seed ${seed} stopped on day ${state.day}`);
      assert.equal(state.rival.index, 4);
      assert.ok(state.coins >= 0 && state.energy >= 0 && state.shards >= 0);
    }
});
