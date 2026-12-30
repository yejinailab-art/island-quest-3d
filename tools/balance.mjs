// Lets bots play many seeded runs and prints win rates and economy numbers.
import { loadContentSync } from '../src/rules/content-node.js';
import { playBot, BOTS } from '../src/rules/bot.js';
const runs = Number(process.argv[2] || 300),
  c = loadContentSync(),
  t0 = Date.now();
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : '-').padStart(7),
  avg = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
console.log(`seeds 1..${runs}, ${c.rivals.length} rivals, one every 28 days`);
for (const level of Object.keys(BOTS)) {
  const R = c.rivals.map(() => ({ first: 0, tries: 0, wins: 0, sec: [], hp: [] })),
    end = [],
    coins = [],
    earned = [],
    spent = [],
    cave = [],
    energy = [],
    atSeason = [[], [], [], []],
    floors = c.cave.floors.map(() => [0, 0]);
  let done = 0,
    battles = 0;
  for (let seed = 1; seed <= runs; seed++) {
    const {
      state: s,
      duels,
      caves,
    } = playBot(seed, c, {
      level,
      onDay: (d) => {
        energy.push(d.energy);
        if (d.day % 28 === 0 && d.day <= 112)
          atSeason[d.day / 28 - 1].push(Object.values(d.skills).reduce((a, b) => a + b, 0));
      },
    });
    if (s.ended) {
      done++;
      end.push(s.ended.day);
    }
    battles += duels.length + s.cave.runs;
    coins.push(s.coins);
    earned.push(s.totals.earned / s.day);
    spent.push(s.totals.spent / s.day);
    cave.push(s.cave.runs);
    for (const v of caves) {
      floors[v.floor][1]++;
      if (v.win) floors[v.floor][0]++;
    }
    for (const d of duels) {
      const r = R[d.rival];
      r.tries++;
      if (d.win) {
        r.wins++;
        r.sec.push(d.ticks / 30);
        r.hp.push(d.hp);
        if (d.first) r.first++;
      }
    }
  }
  console.log(`\n[${level}] story finished ${done}/${runs}, last day avg ${avg(end).toFixed(0)}, fights ${battles}`);
  console.log('  rival     first-try  all tries  seconds  hp left  skill sum');
  R.forEach((r, i) =>
    console.log(
      `  ${c.rivals[i].id.padEnd(8)} ${pct(r.first, runs)}    ${pct(r.wins, r.tries)}  ${avg(r.sec).toFixed(1).padStart(7)}  ${pct(avg(r.hp), 1)}  ${avg(atSeason[i]).toFixed(0).padStart(6)}`,
    ),
  );
  console.log(`  cave wins ${floors.map(([w, n], i) => `floor ${i + 1}: ${pct(w, n).trim()} of ${n}`).join(', ')}`);
  console.log(
    `  economy   earned/day ${avg(earned).toFixed(1)}, spent/day ${avg(spent).toFixed(1)}, coins at end ${avg(coins).toFixed(0)}, energy avg ${avg(energy).toFixed(0)}, cave runs ${avg(cave).toFixed(1)}`,
  );
}
console.log(`\n${((Date.now() - t0) / 1000).toFixed(1)} s`);
