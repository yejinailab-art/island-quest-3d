// Plays the game without a screen. Used for tests and for balance runs.
import { createGame, step, canDo, battleSetup, rivalHere, fighterStats, nextRivalDay } from './game.js';
import {
  createBattle,
  stepBattle,
  packInput,
  pushInput,
  dirFromVector,
  multiplier,
  nearestFoe,
  ELEMENTS,
} from './combat.js';
import { Rng, hashSeed } from './rng.js';

export const BOTS = {
  careful: { react: 6, dodge: 0.62, wheel: 0.9, plan: true },
  average: { react: 10, dodge: 0.4, wheel: 0.7, plan: true },
  random: { react: 16, dodge: 0.15, wheel: 0.3, plan: false },
};

/** Decides one tick of input from what is visible in the arena. */
export function battleBrain(level, seed) {
  const rng = new Rng(seed),
    m = { side: 1, think: 0, elem: 'ember', judged: new Set(), dodgeAt: null };
  return (b) => {
    const p = b.player,
      f = nearestFoe(b);
    let mx = -p.x * 0.1,
      mz = -p.z * 0.1,
      dodge = false;
    if (--m.think <= 0) {
      m.think = 24 + rng.int(0, 30);
      if (rng.chance(0.4)) m.side = -m.side;
    }
    if (f) {
      const dx = f.x - p.x,
        dz = f.z - p.z,
        d = Math.sqrt(dx * dx + dz * dz) || 1,
        k = d > 5 ? 0.9 : d < 3.6 ? -1 : 0;
      mx += (dx / d) * k - (dz / d) * m.side * 0.9;
      mz += (dz / d) * k + (dx / d) * m.side * 0.9;
    }
    if (Math.sqrt(p.x * p.x + p.z * p.z) > 5.6) {
      mx -= p.x * 0.35;
      mz -= p.z * 0.35;
    }
    const danger = (key, x, z) => {
      if (m.judged.has(key)) return;
      m.judged.add(key);
      if (rng.chance(level.dodge)) m.dodgeAt = { t: b.tick + rng.int(0, 2), x, z };
    };
    for (const s of b.shots) {
      if (s.own !== 'foe' || s.age < level.react) continue;
      const rx = p.x - s.x,
        rz = p.z - s.z,
        v = Math.sqrt(s.vx * s.vx + s.vz * s.vz),
        along = (rx * s.vx + rz * s.vz) / v,
        off = Math.abs(rx * s.vz - rz * s.vx) / v;
      if (along > 0 && along < 1.7 && off < 0.8) danger(s.id, (-s.vz / v) * m.side, (s.vx / v) * m.side);
    }
    for (const o of b.foes)
      if (o.state === 'wind' && (o.move === 'dash' || o.move === 'slam') && o.t <= 4) {
        const rx = p.x - o.x,
          rz = p.z - o.z,
          d = Math.sqrt(rx * rx + rz * rz) || 1;
        if (d < 3.6) danger(`${o.id}:${b.tick >> 4}`, rx / d, rz / d);
      }
    if (m.dodgeAt && b.tick >= m.dodgeAt.t) {
      mx = m.dodgeAt.x;
      mz = m.dodgeAt.z;
      dodge = p.rollCd <= 0;
      m.dodgeAt = null;
    }
    let cast = 0;
    if (f && p.gcd <= 0 && f.state !== 'enter') {
      let best = null,
        bv = 0;
      for (const e of ELEMENTS) {
        const s = b.rules.spells[e];
        if (p.cd[e] > 0 || p.mana < s.mana) continue;
        const v =
          s.base *
          (1 + p.power[e] * 0.022) *
          (rng.chance(level.wheel) ? multiplier(b.rules, e, f.element) : 1) *
          rng.range(0.9, 1.1);
        if (v > bv) {
          bv = v;
          best = e;
        }
      }
      if (best && rng.chance(3 / level.react)) cast = ELEMENTS.indexOf(best) + 1;
    }
    return packInput({ dir: dirFromVector(mx, mz), cast, dodge, potion: p.potions > 0 && p.hp < p.maxHp * 0.35 });
  };
}

export function botFight(s, action, c, level) {
  const setup = battleSetup(s, action, c),
    b = createBattle(setup),
    brain = battleBrain(level, hashSeed(setup.seed, 'bot')),
    input = [];
  while (!b.over) {
    const bits = brain(b);
    pushInput(input, bits);
    stepBattle(b, bits);
  }
  return { action: { ...action, input }, battle: b };
}

const pickDaily = {
  plan(s, c, rng) {
    if (rivalHere(s, c) && s.energy >= 55) return { t: 'duel' };
    if (s.energy < 32) return { t: 'rest' };
    const left = nextRivalDay(s) - s.day;
    if (left === 1 && s.energy < 75) return { t: 'rest' };
    if (s.coins < 40 || (s.coins < 95 && rng.chance(0.35))) return { t: 'work', job: rng.pick(Object.keys(c.jobs)) };
    if (s.day > 9 && s.energy >= 60 && rng.chance(0.2))
      return { t: 'cave', floor: s.cave.best > 0 && rng.chance(0.4) ? s.cave.best - 1 : s.cave.best };
    // Train the element that beats the next rival, with some variety.
    const r = c.rivals[s.rival.index],
      want = Object.keys(c.elements.beats).find((e) => c.elements.beats[e] === r.element);
    const skill = rng.chance(0.55) ? c.skillOf[want] : rng.pick(Object.keys(c.skills));
    return { t: 'study', skill: s.skills[skill] > 95 ? rng.pick(Object.keys(c.skills)) : skill };
  },
  random(s, c, rng) {
    if (rivalHere(s, c) && s.energy >= 30 && (s.rival.tries === 0 || rng.chance(0.4))) return { t: 'duel' };
    if (s.energy < 15) return { t: 'rest' };
    return rng.pick([
      { t: 'study', skill: rng.pick(Object.keys(c.skills)) },
      { t: 'study', skill: rng.pick(Object.keys(c.skills)) },
      { t: 'work', job: rng.pick(Object.keys(c.jobs)) },
      { t: 'rest' },
      { t: 'cave', floor: rng.int(0, s.cave.best) },
    ]);
  },
};

function shop(s, c, level, rng, act) {
  if (!level.plan) {
    const id = rng.pick(Object.keys(c.items));
    if (rng.chance(0.15)) act({ t: 'buy', item: id });
    return;
  }
  const r = c.rivals[s.rival.index];
  if (!r) return;
  const want = Object.keys(c.elements.beats).find((e) => c.elements.beats[e] === r.element);
  for (const id of ['notebook', `charm_${want}`, 'cloak', 'bigcore', 'boots'])
    if (!s.items[id] && s.coins >= c.items[id].price + 45) act({ t: 'buy', item: id });
  if ((s.items.salve || 0) < 2 && s.coins > 80) act({ t: 'buy', item: 'salve' });
}

/** Plays until the story ends or maxDays pass. onDay is called once per day. */
export function playBot(seed, c, { level = 'average', maxDays = 260, onDay } = {}) {
  const L = BOTS[level],
    s = createGame(seed),
    rng = new Rng(hashSeed('plan', seed, level)),
    duels = [],
    caves = [];
  const act = (a) => step(s, a, c);
  act({ t: 'talk', script: 'prologue' });
  while (!s.ended && s.day < maxDays) {
    for (const npc of ['bori', 'garam', 'solmi']) {
      const d = c.dialogue.find((x) => x.npc === npc && !canDo(s, { t: 'talk', script: x.id }, c));
      if (d && !s.talked[npc] && rng.chance(0.3)) act({ t: 'talk', script: d.id, picks: [0] });
    }
    shop(s, c, L, rng, act);
    if (!s.acted) {
      let a = (L.plan ? pickDaily.plan : pickDaily.random)(s, c, rng);
      if (canDo(s, a, c)) a = canDo(s, { t: 'work', job: 'farm' }, c) ? { t: 'rest' } : { t: 'work', job: 'farm' };
      if (a.t === 'duel' || a.t === 'cave') {
        const before = { rival: s.rival.index, tries: s.rival.tries, stats: fighterStats(s, c) },
          f = botFight(s, a, c, L);
        const [ev] = act(f.action);
        if (a.t === 'duel')
          duels.push({
            rival: before.rival,
            first: before.tries === 0,
            win: ev.win,
            ticks: ev.ticks,
            hp: f.battle.player.hp / f.battle.player.maxHp,
          });
        else caves.push({ floor: a.floor, win: ev.win });
      } else act(a);
    }
    if (onDay) onDay(s);
    if (!s.ended) act({ t: 'sleep' });
  }
  return { state: s, duels, caves };
}
