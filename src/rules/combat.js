// Real-time combat as a fixed-step simulation (30 ticks per second).
// One integer per tick holds the whole player input, so a fight can be replayed.
import { Rng } from './rng.js';

export const TPS = 30;
export const DT = 1 / TPS;
export const ARENA_R = 7.2;
const C1 = 0.9238795325112867,
  S1 = 0.3826834323650898,
  D = 0.7071067811865476;
// 16 literal directions keep results identical on every JavaScript engine.
export const DIR16 = [
  [1, 0],
  [C1, S1],
  [D, D],
  [S1, C1],
  [0, 1],
  [-S1, C1],
  [-D, D],
  [-C1, S1],
  [-1, 0],
  [-C1, -S1],
  [-D, -D],
  [-S1, -C1],
  [0, -1],
  [S1, -C1],
  [D, -D],
  [C1, -S1],
];
export const ELEMENTS = ['ember', 'wave', 'sprout', 'gale'];

export function packInput({ dir = 0, cast = 0, dodge = false, potion = false } = {}) {
  return (dir & 31) | ((cast & 7) << 5) | (dodge ? 256 : 0) | (potion ? 512 : 0);
}
export function unpackInput(bits) {
  return { dir: bits & 31, cast: (bits >> 5) & 7, dodge: !!(bits & 256), potion: !!(bits & 512) };
}
/** 0 = stand still, 1..16 = direction index + 1. */
export function dirFromVector(x, z) {
  if (x * x + z * z < 0.04) return 0;
  let best = 0,
    bv = -Infinity;
  for (let i = 0; i < 16; i++) {
    const v = DIR16[i][0] * x + DIR16[i][1] * z;
    if (v > bv) {
      bv = v;
      best = i;
    }
  }
  return best + 1;
}

/** Run-length helpers: a recorded fight is [bits, count, bits, count, ...]. */
export function pushInput(rle, bits) {
  const n = rle.length;
  if (n && rle[n - 2] === bits) rle[n - 1]++;
  else rle.push(bits, 1);
  return rle;
}
export function* readInput(rle) {
  for (let i = 0; i < rle.length; i += 2) for (let k = 0; k < rle[i + 1]; k++) yield rle[i];
}

export function multiplier(rules, attack, defend) {
  if (!defend || attack === defend) return defend ? rules.mult.same : rules.mult.even;
  if (rules.beats[attack] === defend) return rules.mult.strong;
  if (rules.beats[defend] === attack) return rules.mult.weak;
  return rules.mult.even;
}
export function damage({ base, power = 0, mult = 1, crit = false, guard = 0 }) {
  return Math.max(1, Math.round(base * (1 + power * 0.022) * mult * (crit ? 1.6 : 1) * (100 / (100 + guard))));
}

const len = (x, z) => Math.sqrt(x * x + z * z);

export function createBattle({ seed, rules, player, waves }) {
  const b = {
    rules,
    rng: new Rng(seed),
    tick: 0,
    over: null,
    wave: 0,
    waves,
    foes: [],
    shots: [],
    events: [],
    nextId: 1,
    rest: 20,
    stats: { dealt: 0, taken: 0, casts: 0, strong: 0, dodges: 0 },
    player: {
      x: 0,
      z: 3.4,
      fx: 0,
      fz: -1,
      r: 0.36,
      hp: player.maxHp,
      maxHp: player.maxHp,
      mana: 100,
      regen: player.regen,
      power: player.power,
      guard: player.guard,
      crit: player.crit,
      speed: player.speed,
      potions: player.potions,
      heal: player.heal,
      cd: { ember: 0, wave: 0, sprout: 0, gale: 0 },
      gcd: 0,
      stance: null,
      roll: 0,
      rollCd: 0,
      hurt: 0,
      castT: 0,
      moving: false,
      dx: 0,
      dz: 0,
      vx: 0,
      vz: 0,
    },
  };
  spawnWave(b);
  return b;
}

function spawnWave(b) {
  const list = b.waves[b.wave];
  list.forEach((f, i) => {
    const spot = DIR16[((12 + (i - (list.length - 1) / 2) * 2 + 32) % 16) | 0];
    b.foes.push({
      ...f,
      id: b.nextId++,
      x: spot[0] * 4.6,
      z: spot[1] * 4.6,
      fx: 0,
      fz: 1,
      maxHp: f.hp,
      state: 'enter',
      t: 18,
      cd: 20 + i * 14 + b.rng.int(0, 12),
      side: b.rng.chance(0.5) ? 1 : -1,
      hurt: 0,
      burn: 0,
      burnT: 0,
      cyc: 0,
      stun: 0,
    });
  });
  b.events.push({ k: 'wave', n: b.wave });
}

function clampArena(o) {
  const d = len(o.x, o.z),
    m = ARENA_R - o.r;
  if (d > m) {
    o.x *= m / d;
    o.z *= m / d;
  }
}

export function nearestFoe(b, x = b.player.x, z = b.player.z) {
  let best = null,
    bd = Infinity;
  for (const f of b.foes) {
    const d = len(f.x - x, f.z - z);
    if (d < bd) {
      bd = d;
      best = f;
    }
  }
  return best;
}

function shoot(b, o) {
  b.shots.push({ id: b.nextId++, age: 0, hits: [], ...o });
}

function castPlayer(b, elem) {
  const p = b.player,
    s = b.rules.spells[elem];
  if (p.gcd > 0 || p.cd[elem] > 0 || p.mana < s.mana || p.roll > 0) return false;
  const t = nearestFoe(b);
  let ax = p.fx,
    az = p.fz;
  if (t) {
    const d = len(t.x - p.x, t.z - p.z) || 1;
    ax = (t.x - p.x) / d;
    az = (t.z - p.z) / d;
  }
  p.fx = ax;
  p.fz = az;
  p.mana -= s.mana;
  p.cd[elem] = s.cooldown;
  p.gcd = 9;
  p.castT = 9;
  p.stance = elem;
  b.stats.casts++;
  shoot(b, {
    own: 'player',
    elem,
    x: p.x + ax * 0.5,
    z: p.z + az * 0.5,
    vx: ax * s.speed,
    vz: az * s.speed,
    r: s.radius,
    life: s.life,
    base: s.base,
    power: p.power[elem],
    spell: s,
    pierce: s.pierce || 1,
    target: t ? t.id : 0,
  });
  b.events.push({ k: 'cast', who: 'player', elem, x: p.x, z: p.z });
  return true;
}

function hitFoe(b, f, shot) {
  const s = shot.spell,
    mult = multiplier(b.rules, shot.elem, f.element);
  const crit = b.rng.chance(b.player.crit);
  const dmg = damage({ base: shot.base, power: shot.power, mult, crit, guard: f.guard || 0 });
  f.hp -= dmg;
  f.hurt = 6;
  b.stats.dealt += dmg;
  if (mult > 1) {
    b.stats.strong++;
    if (f.state === 'wind' && !f.heavy) {
      f.state = 'idle';
      f.cd = 16;
    }
  }
  if (s.burn) {
    f.burn = Math.max(1, Math.round(s.burn * (1 + shot.power * 0.015)));
    f.burnT = 3;
  }
  if (s.push && f.ai !== 'boss') {
    const d = len(shot.vx, shot.vz);
    f.x += (shot.vx / d) * s.push * 0.6;
    f.z += (shot.vz / d) * s.push * 0.6;
    clampArena(f);
  }
  if (s.leech) heal(b, Math.max(1, Math.round(dmg * s.leech)));
  b.events.push({ k: 'hit', id: f.id, elem: shot.elem, dmg, mult, crit, x: f.x, z: f.z });
  if (f.hp <= 0) die(b, f);
}
function die(b, f) {
  b.events.push({ k: 'down', id: f.id, kind: f.kind, elem: f.element, x: f.x, z: f.z });
  b.foes = b.foes.filter((o) => o !== f);
}
function heal(b, n) {
  const p = b.player,
    v = Math.min(n, p.maxHp - p.hp);
  if (v > 0) {
    p.hp += v;
    b.events.push({ k: 'heal', n: v, x: p.x, z: p.z });
  }
}

function hurtPlayer(b, f, base, x, z) {
  const p = b.player;
  if (p.roll > 0 || p.hurt > 0 || p.hp <= 0) return false;
  const mult = multiplier(b.rules, f.element, p.stance);
  const dmg = damage({ base, mult, guard: p.guard });
  p.hp = Math.max(0, p.hp - dmg);
  p.hurt = 14;
  b.stats.taken += dmg;
  b.events.push({ k: 'ouch', elem: f.element, dmg, mult, x: p.x, z: p.z });
  const d = len(p.x - x, p.z - z) || 1;
  p.x += ((p.x - x) / d) * 0.5;
  p.z += ((p.z - z) / d) * 0.5;
  clampArena(p);
  return true;
}

function foeShot(b, f, spread = 0, speed = 5.4) {
  const p = b.player,
    lead = ((f.lead || 0) * len(p.x - f.x, p.z - f.z)) / speed;
  let ax = p.x + p.vx * lead - f.x,
    az = p.z + p.vz * lead - f.z;
  const d = len(ax, az) || 1;
  ax /= d;
  az /= d;
  if (spread) {
    const n = len(ax - az * spread, az + ax * spread);
    [ax, az] = [(ax - az * spread) / n, (az + ax * spread) / n];
  }
  shoot(b, {
    own: 'foe',
    src: { element: f.element },
    elem: f.element,
    x: f.x + ax * (f.r + 0.2),
    z: f.z + az * (f.r + 0.2),
    vx: ax * speed,
    vz: az * speed,
    r: 0.34,
    life: 70,
    base: f.atk,
    power: 0,
    pierce: 1,
  });
  b.events.push({ k: 'cast', who: f.id, elem: f.element, x: f.x, z: f.z });
}

function stepFoe(b, f) {
  const p = b.player;
  let dx = p.x - f.x,
    dz = p.z - f.z;
  const d = len(dx, dz) || 1;
  dx /= d;
  dz /= d;
  if (f.hurt > 0) f.hurt--;
  if (f.burnT > 0 && b.tick % 15 === 0) {
    f.burnT--;
    f.hp -= f.burn;
    b.stats.dealt += f.burn;
    b.events.push({ k: 'burn', id: f.id, dmg: f.burn, x: f.x, z: f.z });
    if (f.hp <= 0) {
      die(b, f);
      return;
    }
  }
  if (f.state === 'enter') {
    f.fx = dx;
    f.fz = dz;
    if (--f.t <= 0) f.state = 'idle';
    return;
  }
  if (f.cd > 0) f.cd--;
  let mx = 0,
    mz = 0,
    sp = f.speed;
  if (f.state === 'wind') {
    if (f.ai !== 'chase') {
      f.fx = dx;
      f.fz = dz;
    }
    if (--f.t <= 0) release(b, f);
  } else if (f.state === 'dash') {
    mx = f.fx;
    mz = f.fz;
    sp = 9.5;
    if (d < f.r + p.r + 0.18 && hurtPlayer(b, f, f.atk, f.x, f.z)) f.t = 0;
    if (--f.t <= 0) {
      f.state = 'idle';
      f.cd = f.tempo || 42;
    }
  } else {
    f.fx = dx;
    f.fz = dz;
    if (b.tick % 60 === (f.id * 17) % 60 && b.rng.chance(0.5)) f.side = -f.side;
    if (f.ai === 'chase') {
      if (d > 2.1) {
        mx = dx + -dz * f.side * 0.25;
        mz = dz + dx * f.side * 0.25;
      } else {
        mx = -dz * f.side;
        mz = dx * f.side;
        sp *= 0.6;
      }
      if (d < 2.9 && f.cd <= 0) wind(b, f, 16, 'dash');
    } else {
      const want = f.ai === 'boss' ? 3.4 : 4.6,
        k = d > want + 0.6 ? 1 : d < want - 0.8 ? -1 : 0;
      mx = dx * k - dz * f.side * 0.8;
      mz = dz * k + dx * f.side * 0.8;
      if (f.cd <= 0) {
        if (f.ai === 'shoot') wind(b, f, 18, 'shot');
        else if (f.ai === 'boss') wind(b, f, 24, d < 2.8 ? 'slam' : 'fan', d < 2.8);
        else rivalPlan(b, f, d);
      }
      if (f.ai === 'rival') rivalDodge(b, f);
    }
    // Boss and late rivals change element on a visible beat.
    if (f.cycle && b.tick % 180 === 179) {
      f.cyc = (f.cyc + 1) % f.cycle.length;
      f.element = f.cycle[f.cyc];
      b.events.push({ k: 'shift', id: f.id, elem: f.element, x: f.x, z: f.z });
    }
  }
  const m = len(mx, mz);
  if (m > 0) {
    f.x += (mx / m) * sp * DT;
    f.z += (mz / m) * sp * DT;
  }
  for (const o of b.foes)
    if (o !== f) {
      const ox = f.x - o.x,
        oz = f.z - o.z,
        od = len(ox, oz) || 0.01,
        min = f.r + o.r;
      if (od < min) {
        f.x += (ox / od) * (min - od) * 0.5;
        f.z += (oz / od) * (min - od) * 0.5;
      }
    }
  clampArena(f);
}

function wind(b, f, t, move, heavy = false) {
  f.state = 'wind';
  f.t = t;
  f.move = move;
  f.heavy = heavy;
  b.events.push({ k: 'wind', id: f.id, move, elem: f.element, x: f.x, z: f.z, t });
}
function release(b, f) {
  f.state = 'idle';
  f.cd = f.tempo || 48;
  const p = b.player,
    d = len(p.x - f.x, p.z - f.z);
  if (f.move === 'dash') {
    f.state = 'dash';
    f.t = 11;
    f.fx = (p.x - f.x) / (d || 1);
    f.fz = (p.z - f.z) / (d || 1);
  } else if (f.move === 'shot') foeShot(b, f, 0, f.ai === 'rival' ? 8 : 5.6);
  else if (f.move === 'fan') {
    for (const s of [-0.36, 0, 0.36]) foeShot(b, f, s, f.ai === 'rival' ? 7.4 : 5.6);
    f.cd += 14;
  } else if (f.move === 'slam') {
    b.events.push({ k: 'slam', id: f.id, elem: f.element, x: f.x, z: f.z, r: 3 });
    if (d < 3 + p.r) hurtPlayer(b, f, f.atk * 1.4, f.x, f.z);
    f.cd += 14;
  }
}
function rivalPlan(b, f, d) {
  const roll = b.rng.next();
  if (f.hp < f.maxHp * 0.5 && !f.shifted) {
    f.shifted = true;
    if (f.second !== f.element) {
      f.element = f.second;
      b.events.push({ k: 'shift', id: f.id, elem: f.element, x: f.x, z: f.z });
    }
  }
  if (d < 2.6 && roll < 0.55) wind(b, f, 20, 'slam', true);
  else if (roll < 0.62) wind(b, f, 12, 'shot');
  else wind(b, f, 18, 'fan');
}
function rivalDodge(b, f) {
  if (f.dodgeCd > 0) {
    f.dodgeCd--;
    return;
  }
  for (const s of b.shots) {
    if (s.own !== 'player') continue;
    const rx = f.x - s.x,
      rz = f.z - s.z;
    if (len(rx, rz) < 1.7 && rx * s.vx + rz * s.vz > 0) {
      f.dodgeCd = 60;
      if (b.rng.chance(0.3)) {
        f.x += -s.vz * 0.11;
        f.z += s.vx * 0.11;
        b.events.push({ k: 'hop', id: f.id, x: f.x, z: f.z });
      }
      return;
    }
  }
}

function stepShots(b) {
  const p = b.player;
  for (const s of b.shots) {
    s.age++;
    if (s.own === 'player' && s.spell.homing) {
      const t = b.foes.find((f) => f.id === s.target) || nearestFoe(b, s.x, s.z);
      if (t) {
        const d = len(t.x - s.x, t.z - s.z) || 1,
          v = s.spell.speed,
          k = s.spell.homing;
        s.vx += (((t.x - s.x) / d) * v - s.vx) * k;
        s.vz += (((t.z - s.z) / d) * v - s.vz) * k;
      }
    }
    s.x += s.vx * DT;
    s.z += s.vz * DT;
    if (s.own === 'player') {
      for (const f of [...b.foes]) {
        if (s.hits.includes(f.id) || len(f.x - s.x, f.z - s.z) > s.r + f.r) continue;
        s.hits.push(f.id);
        hitFoe(b, f, s);
        if (s.hits.length >= s.pierce) {
          s.life = 0;
          break;
        }
      }
    } else if (len(p.x - s.x, p.z - s.z) < s.r + p.r && hurtPlayer(b, s.src, s.base, s.x - s.vx, s.z - s.vz))
      s.life = 0;
    if (s.age >= s.life || len(s.x, s.z) > ARENA_R + 0.5) {
      s.dead = true;
      b.events.push({ k: 'pop', elem: s.elem, x: s.x, z: s.z });
    }
  }
  b.shots = b.shots.filter((s) => !s.dead);
}

export function stepBattle(b, bits) {
  b.events = [];
  if (b.over) return b;
  b.tick++;
  const p = b.player,
    inp = unpackInput(bits);
  for (const e of ELEMENTS) if (p.cd[e] > 0) p.cd[e]--;
  if (p.gcd > 0) p.gcd--;
  if (p.castT > 0) p.castT--;
  if (p.rollCd > 0) p.rollCd--;
  if (p.hurt > 0) p.hurt--;
  p.mana = Math.min(100, p.mana + p.regen * DT);
  const dir = inp.dir ? DIR16[(inp.dir - 1) % 16] : null,
    ox = p.x,
    oz = p.z;
  if (inp.dodge && p.rollCd <= 0 && p.roll <= 0) {
    p.roll = 10;
    p.rollCd = 32;
    [p.dx, p.dz] = dir || [-p.fx, -p.fz];
    b.stats.dodges++;
    b.events.push({ k: 'roll', x: p.x, z: p.z });
  }
  if (p.roll > 0) {
    p.roll--;
    p.x += p.dx * 9 * DT;
    p.z += p.dz * 9 * DT;
    p.moving = true;
  } else if (dir) {
    p.x += dir[0] * p.speed * DT;
    p.z += dir[1] * p.speed * DT;
    if (p.castT <= 0) {
      p.fx = dir[0];
      p.fz = dir[1];
    }
    p.moving = true;
  } else p.moving = false;
  clampArena(p);
  p.vx = (p.x - ox) * TPS;
  p.vz = (p.z - oz) * TPS; // foes aim ahead of this
  if (inp.cast) castPlayer(b, ELEMENTS[inp.cast - 1]);
  if (inp.potion && p.potions > 0 && p.hp < p.maxHp) {
    p.potions--;
    heal(b, Math.round(p.maxHp * p.heal));
  }
  for (const f of [...b.foes]) if (b.foes.includes(f)) stepFoe(b, f);
  stepShots(b);
  if (p.hp <= 0) {
    b.over = 'lose';
    b.events.push({ k: 'over', result: 'lose' });
  } else if (!b.foes.length) {
    if (b.wave + 1 >= b.waves.length) {
      b.over = 'win';
      b.events.push({ k: 'over', result: 'win' });
    } else if (--b.rest <= 0) {
      b.wave++;
      b.rest = 20;
      spawnWave(b);
    }
  }
  if (!b.over && b.tick >= TPS * 180) {
    b.over = 'lose';
    b.events.push({ k: 'over', result: 'lose', timeout: true });
  }
  return b;
}
