import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { loadContentSync } from '../src/rules/content-node.js';
import { buildWorld, SITES } from '../src/rules/world.js';
import { battleSetup, createGame, SEASON } from '../src/rules/game.js';
import { createBattle, stepBattle } from '../src/rules/combat.js';
import { battleBrain, BOTS } from '../src/rules/bot.js';

test('rules never import three.js or the view', () => {
  const dir = new URL('../src/rules/', import.meta.url);
  for (const f of readdirSync(dir))
    assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /from ['"](three|\.\.\/view|\.\.\/app)/, f);
});

let gl = null,
  why = false;
try {
  gl = await import('../tools/headless.mjs');
  gl.headlessRenderer(8, 8);
} catch (e) {
  why = `no WebGL2 here: ${e.message}`;
}
const stats = (px) => {
  const seen = new Set();
  let sum = 0,
    sq = 0,
    n = 0;
  for (let i = 0; i < px.length; i += 4) {
    const l = px[i] * 0.3 + px[i + 1] * 0.6 + px[i + 2] * 0.1;
    sum += l;
    sq += l * l;
    n++;
    seen.add((px[i] >> 4) * 256 + (px[i + 1] >> 4) * 16 + (px[i + 2] >> 4));
  }
  const mean = sum / n;
  return { mean, dev: Math.sqrt(sq / n - mean * mean), colors: seen.size };
};

test('the village renders a real picture with few draw calls', { skip: why }, async () => {
  const { WorldView } = await import('../src/view/world-view.js'),
    { Post } = await import('../src/view/post.js'),
    W = 320,
    H = 400,
    r = gl.headlessRenderer(W, H),
    post = new Post(r.renderer, W, H),
    v = new WorldView(buildWorld(), loadContentSync(), { shadow: 1024, tex: 512 });
  v.hero.x = 0.5;
  v.hero.z = 5;
  const shot = (hour) => {
    const look = v.update(1 / 30, hour),
      focus = v.aim(1 / 30, W, H, true);
    r.renderer.info.reset();
    post.render(v.scene, v.camera, { ...look, focus });
    return stats(r.read());
  };
  const day = shot(11),
    calls = r.renderer.info.render.calls,
    night = shot(23);
  assert.ok(day.colors > 150 && day.dev > 20, JSON.stringify(day));
  assert.ok(night.mean < day.mean * 0.75, `${night.mean} vs ${day.mean}`);
  assert.ok(calls <= 70, `${calls} draw calls`);
  const p = v.pick(0, -0.05);
  assert.ok(p && Math.hypot(p[0] - v.hero.x, p[1] - v.hero.z) < 4);
});
test('both fighting stages render while a real battle runs', { skip: why }, async () => {
  const { BattleView } = await import('../src/view/battle-view.js'),
    { Post } = await import('../src/view/post.js'),
    W = 320,
    H = 400,
    r = gl.headlessRenderer(W, H),
    post = new Post(r.renderer, W, H),
    c = loadContentSync(),
    s = createGame(4);
  s.cave.best = 3;
  s.day = SEASON;
  for (const [kind, a] of [
    ['cave', { t: 'cave', floor: 3 }],
    ['ring', { t: 'duel' }],
  ]) {
    const b = createBattle(battleSetup(s, a, c)),
      v = new BattleView(kind, b, { shadow: 512 }),
      brain = battleBrain(BOTS.careful, 1);
    let look, focus;
    for (let i = 0; i < 90; i++) {
      stepBattle(b, brain(b));
      v.tick();
      look = v.frame(1 / 30);
      focus = v.aim(1 / 30, W / H, i === 0);
    }
    r.renderer.info.reset();
    post.render(v.stage.scene, v.camera, { ...look, focus });
    const q = stats(r.read());
    assert.ok(q.colors > 80 && q.dev > 12, `${kind} ${JSON.stringify(q)}`);
    assert.ok(r.renderer.info.render.calls <= 70);
  }
});
test('the whole app can be played through its own buttons', { skip: why }, async () => {
  const { bootApp } = await import('./support.mjs'),
    t = await bootApp({ w: 320, h: 400 }),
    { app, press, fast, doc } = t;
  fast(3);
  app.frame(1 / 30);
  assert.ok(stats(t.gl.read()).colors > 60);
  press('새로 시작');
  assert.equal(app.mode, 'talk');
  for (let i = 0; i < 20 && app.mode === 'talk'; i++) {
    t.key('keydown', 'Space');
    fast(1);
    t.key('keyup', 'Space');
    fast(2);
  }
  assert.equal(app.mode, 'walk');
  assert.ok(app.state.flags.met_moram);
  const z = app.wv.hero.z;
  t.key('keydown', 'KeyW');
  fast(20);
  t.key('keyup', 'KeyW');
  assert.ok(app.wv.hero.z < z - 0.5, 'W walks north');
  press('일정');
  press('가기');
  for (let i = 0; i < 60 && !app.ui.panel; i++) fast(20);
  assert.equal(doc.querySelector('.panel h2').textContent, SITES.dojo.name);
  press('배우기');
  fast(40);
  assert.ok(app.state.skills.might > 6);
  assert.ok(app.state.acted);
  press('일정');
  press('하루 마치기');
  fast(40);
  assert.equal(app.state.day, 2);
  app.pause();
  assert.ok(app.paused);
  const hour = app.hour;
  fast(30);
  assert.equal(app.hour, hour);
  press('조작법');
  assert.match(doc.querySelector('.panel').textContent, /상성/);
  app.ui.close();
  assert.ok(app.paused);
  press('계속하기');
  assert.ok(!app.paused);
  app.doDaily({ t: 'cave', floor: 0 });
  fast(20);
  assert.equal(app.mode, 'battle');
  const brain = battleBrain(BOTS.careful, 2);
  app.playerBits = () => brain(app.battle);
  for (let i = 0; i < 200 && app.mode === 'battle'; i++) fast(30);
  assert.equal(app.mode, 'walk');
  assert.equal(app.state.cave.runs, 1);
  assert.ok(app.state.shards >= 1);
  assert.ok(t.storage.size >= 1);
  t.close();
  const again = await bootApp({ w: 320, h: 400, storage: t.storage });
  again.press('이어하기');
  assert.equal(again.app.state.day, 2);
  assert.equal(again.app.state.cave.runs, 1);
  again.close();
});
