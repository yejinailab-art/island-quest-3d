// The whole raising game as one reducer: step(state, action, content) -> events.
// Every accepted action goes to state.log, so seed + log rebuild the same state.
import { Rng, hashSeed } from './rng.js';
import { createBattle, stepBattle, readInput, ELEMENTS } from './combat.js';
import { DialogueRun, pickTalk, byTrigger } from './dialogue.js';

export const SEASON = 28;
export const SKILL_MAX = 100;
export const SAVE_VERSION = 3;
export const STUDY = { energy: 15, tuition: 9, base: 5 };
export const REST = 48,
  NIGHT = 9;

export function createGame(seed = 1) {
  return {
    v: SAVE_VERSION,
    seed: seed >>> 0,
    rng: hashSeed('game', seed),
    day: 1,
    coins: 60,
    shards: 0,
    energy: 100,
    acted: false,
    skills: { might: 6, lore: 6, craft: 6, heart: 6 },
    items: { salve: 1 },
    bond: {},
    talked: {},
    flags: {},
    rival: { index: 0, tries: 0, firstTry: [], wonOn: [] },
    cave: { best: 0, runs: 0 },
    totals: { earned: 0, spent: 0, studied: 0, worked: 0, rested: 0 },
    ended: null,
    log: [],
  };
}

export const rivalHere = (s, c) => !s.ended && s.rival.index < c.rivals.length && s.day >= SEASON * (s.rival.index + 1);
export const nextRivalDay = (s) => SEASON * (s.rival.index + 1);
export const season = (s) => Math.min(3, Math.floor((s.day - 1) / SEASON));

const has = (s, id) => (s.items[id] || 0) > 0;
const gear = (s, c) =>
  Object.keys(s.items)
    .filter((id) => has(s, id) && c.items[id].kind === 'gear')
    .map((id) => c.items[id]);

export function fighterStats(s, c) {
  const g = gear(s, c),
    sum = (k) => g.reduce((a, i) => a + (i[k] || 0), 0),
    k = s.skills;
  const power = {};
  for (const e of ELEMENTS) power[e] = k[c.skillOf[e]] + g.reduce((a, i) => a + ((i.power && i.power[e]) || 0), 0);
  return {
    maxHp: Math.round(90 + k.might * 1.1 + (k.lore + k.craft + k.heart) * 0.35 + sum('hp')),
    regen: 15 + k.lore * 0.1,
    guard: k.craft * 0.45 + sum('guard'),
    crit: 0.05 + k.heart * 0.0025,
    speed: 4.3 * (1 + sum('speed')),
    power,
    potions: Math.min(c.items.salve.max, s.items.salve || 0),
    heal: c.items.salve.heal,
  };
}

const foe = (kind, m, k = 1) => ({
  kind,
  name: m.name,
  element: m.element,
  ai: m.ai,
  hp: Math.round(m.hp * k),
  atk: m.atk * (0.5 + 0.7 * k),
  speed: m.speed,
  r: m.radius,
  cycle: m.cycle,
  lead: m.lead || 0.3,
  guard: m.guard || 0,
});

/** Everything a fight needs. The UI and the reducer both start from here. */
export function battleSetup(s, action, c) {
  const player = fighterStats(s, c);
  if (action.t === 'cave') {
    const f = c.cave.floors[action.floor];
    return {
      seed: hashSeed(s.seed, 'cave', s.day, action.floor, s.cave.runs),
      rules: c.elements,
      player,
      waves: f.waves.map((w) => w.map((id) => foe(id, c.monsters[id], f.scale))),
    };
  }
  const r = c.rivals[s.rival.index],
    k = Math.max(0.6, 1 - 0.05 * s.rival.tries); // a rival eases off a little after each win
  return {
    seed: hashSeed(s.seed, 'duel', s.day, s.rival.index, s.rival.tries),
    rules: c.elements,
    player,
    waves: [
      [
        {
          kind: r.id,
          name: r.name,
          element: r.element,
          second: r.second,
          ai: 'rival',
          hp: Math.round(r.hp * k),
          atk: r.atk * k,
          speed: r.speed,
          tempo: r.tempo,
          lead: r.lead,
          guard: r.guard,
          r: 0.42,
          dodgeCd: 0,
        },
      ],
    ],
  };
}
function fight(s, a, c) {
  const b = createBattle(battleSetup(s, a, c));
  for (const bits of readInput(a.input)) {
    stepBattle(b, bits);
    if (b.over) break;
  }
  if (!b.over) b.over = 'lose'; // giving up counts as a loss
  const used = Math.min(c.items.salve.max, s.items.salve || 0) - b.player.potions;
  if (used) s.items.salve -= used;
  return b;
}

export function canDo(s, a, c) {
  if (s.ended) return '이야기가 끝났어요';
  const daily = ['study', 'work', 'rest', 'cave', 'duel'].includes(a.t);
  if (daily && s.acted) return '오늘 할 일은 끝났어요';
  switch (a.t) {
    case 'study':
      if (!c.skills[a.skill]) return '모르는 과목';
      if (s.coins < STUDY.tuition) return '수업료가 모자라요';
      if (s.energy < 10) return '너무 지쳤어요';
      if (s.skills[a.skill] >= SKILL_MAX) return '다 배웠어요';
      return null;
    case 'work':
      if (!c.jobs[a.job]) return '모르는 일';
      if (s.energy < 10) return '너무 지쳤어요';
      return null;
    case 'cave':
      if (!c.cave.floors[a.floor]) return '모르는 층';
      if (a.floor > s.cave.best) return '아직 못 가요';
      if (s.energy < c.cave.energy) return '너무 지쳤어요';
      return null;
    case 'duel':
      if (!rivalHere(s, c)) return '아직 지기가 없어요';
      if (s.energy < 10) return '너무 지쳤어요';
      return null;
    case 'rest':
    case 'sleep':
      return null;
    case 'buy': {
      const i = c.items[a.item];
      if (!i) return '모르는 물건';
      if (s.coins < i.price) return '동전이 모자라요';
      if ((i.shards || 0) > s.shards) return '빛조각이 모자라요';
      if (i.kind === 'gear' && has(s, a.item)) return '이미 있어요';
      if (i.max && (s.items[a.item] || 0) >= i.max) return '더 못 들어요';
      return null;
    }
    case 'talk': {
      const sc = c.dialogue.find((d) => d.id === a.script);
      return sc && (!sc.npc || pickTalk(c.dialogue, sc.npc, s) === sc) ? null : '지금은 못 해요';
    }
    default:
      return '모르는 행동';
  }
}

const earn = (s, n) => {
  s.coins += n;
  s.totals.earned += n;
};
const spend = (s, n) => {
  s.coins -= n;
  s.totals.spent += n;
};
const tired = (s) => (s.energy >= 50 ? 1 : 0.45 + s.energy * 0.011);
const learn = (s, id, n) => {
  const v = Math.min(SKILL_MAX, Math.round((s.skills[id] + n) * 10) / 10),
    d = Math.round((v - s.skills[id]) * 10) / 10;
  s.skills[id] = v;
  return d;
};

export function step(s, a, c) {
  const why = canDo(s, a, c);
  if (why) return [{ k: 'no', why }];
  const rng = new Rng(s.rng),
    out = [];
  s.log.push(a);
  switch (a.t) {
    case 'study': {
      const study = 1 + gear(s, c).reduce((x, i) => x + (i.study || 0), 0);
      spend(s, STUDY.tuition);
      const gain = learn(s, a.skill, (STUDY.base + rng.range(0, 2)) * tired(s) * study * (1 - s.skills[a.skill] / 135));
      s.energy = Math.max(0, s.energy - STUDY.energy);
      s.totals.studied++;
      s.acted = true;
      out.push({ k: 'study', skill: a.skill, gain });
      break;
    }
    case 'work': {
      const j = c.jobs[a.job],
        bond = Math.min(10, s.bond[j.boss] || 0);
      const pay = Math.round(rng.int(j.pay[0], j.pay[1]) * tired(s)) + Math.floor(bond / 2);
      earn(s, pay);
      learn(s, j.skill, 0.6);
      s.bond[j.boss] = (s.bond[j.boss] || 0) + 1;
      s.energy = Math.max(0, s.energy - j.energy);
      s.totals.worked++;
      s.acted = true;
      out.push({ k: 'work', job: a.job, pay });
      break;
    }
    case 'rest':
      s.energy = Math.min(100, s.energy + REST);
      s.totals.rested++;
      s.acted = true;
      out.push({ k: 'rest', gain: REST });
      break;
    case 'cave': {
      const f = c.cave.floors[a.floor],
        b = fight(s, a, c),
        win = b.over === 'win';
      s.energy -= c.cave.energy;
      s.acted = true;
      s.cave.runs++;
      const coins = win ? rng.int(f.coins[0], f.coins[1]) : 6,
        shards = win ? f.shards : 0;
      earn(s, coins);
      s.shards += shards;
      if (win && a.floor === s.cave.best && s.cave.best < c.cave.floors.length - 1) s.cave.best++;
      for (const id of Object.keys(s.skills)) learn(s, id, win ? 0.5 + a.floor * 0.15 : 0.2);
      out.push({ k: 'cave', floor: a.floor, win, coins, shards, ticks: b.tick, hp: b.player.hp });
      break;
    }
    case 'duel': {
      const r = c.rivals[s.rival.index],
        b = fight(s, a, c),
        win = b.over === 'win';
      s.energy = Math.max(0, s.energy - 20);
      s.acted = true;
      s.rival.tries++;
      out.push({
        k: 'duel',
        rival: r.id,
        win,
        tries: s.rival.tries,
        ticks: b.tick,
        hp: b.player.hp,
        maxHp: b.player.maxHp,
      });
      if (win) {
        s.rival.firstTry.push(s.rival.tries === 1);
        s.rival.wonOn.push(s.day);
        earn(s, r.prize);
        s.flags[`light_${r.id}`] = true;
        s.rival.index++;
        s.rival.tries = 0;
        if (s.rival.index === c.rivals.length) {
          s.ended = ending(s, c);
          out.push({ k: 'ending', ...s.ended });
        }
      }
      break;
    }
    case 'sleep':
      s.day++;
      s.acted = false;
      s.talked = {};
      s.energy = Math.min(100, s.energy + NIGHT);
      if (s.energy < 25 && rng.chance(0.3)) {
        s.acted = true;
        s.energy = Math.min(100, s.energy + 40);
        out.push({ k: 'cold' });
      }
      out.push({ k: 'day', day: s.day });
      if (rivalHere(s, c) && s.day === nextRivalDay(s)) out.push({ k: 'rival', rival: c.rivals[s.rival.index].id });
      break;
    case 'buy': {
      const i = c.items[a.item];
      spend(s, i.price);
      s.shards -= i.shards || 0;
      if (i.kind === 'food') s.energy = Math.min(100, s.energy + i.energy);
      else s.items[a.item] = (s.items[a.item] || 0) + 1;
      out.push({ k: 'buy', item: a.item });
      break;
    }
    case 'talk': {
      const sc = c.dialogue.find((d) => d.id === a.script),
        run = new DialogueRun(sc);
      for (let i = 0, guard = 0; !run.done && guard < 60; guard++) {
        run.shown = run.full;
        if (run.advance() === 'choose') run.choose((a.picks || [])[i++] || 0);
      }
      if (sc.npc && !s.talked[sc.npc]) {
        s.talked[sc.npc] = true;
        s.bond[sc.npc] = (s.bond[sc.npc] || 0) + 1 + run.bond;
      }
      for (const f of sc.set || []) s.flags[f] = true;
      if (sc.give && !s.flags[`got_${sc.id}`]) {
        s.flags[`got_${sc.id}`] = true;
        if (sc.give.coins) earn(s, sc.give.coins);
        if (sc.give.item) {
          const i = c.items[sc.give.item];
          if (i.kind === 'food') s.energy = Math.min(100, s.energy + i.energy);
          else s.items[sc.give.item] = (s.items[sc.give.item] || 0) + 1;
        }
        out.push({ k: 'gift', ...sc.give });
      }
      out.push({ k: 'talk', script: sc.id });
      break;
    }
  }
  s.rng = rng.state;
  return out;
}

export function ending(s, c) {
  const best = Object.entries(s.skills).sort((a, b) => b[1] - a[1])[0][0],
    first = s.rival.firstTry.filter(Boolean).length;
  const title = {
    might: '든든한 등지기',
    lore: '지혜로운 등지기',
    craft: '솜씨 좋은 등지기',
    heart: '노래하는 등지기',
  }[best];
  return { title, best, first, day: s.day, stars: first >= 4 ? 3 : first >= 2 ? 2 : 1, rivals: c.rivals.length };
}

/** Rebuilds a game from its seed and action log. */
export function replay(seed, log, c) {
  const s = createGame(seed);
  for (const a of log) step(s, a, c);
  return s;
}
export const triggerScript = (c, t) => byTrigger(c.dialogue, t);
