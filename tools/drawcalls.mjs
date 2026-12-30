// Counts draw calls and triangles with renderer.info on the real scenes.
import { headlessRenderer } from './headless.mjs';
import { loadContentSync } from '../src/rules/content-node.js';
import { buildWorld, SITES } from '../src/rules/world.js';
import { battleSetup, createGame } from '../src/rules/game.js';
import { createBattle, stepBattle } from '../src/rules/combat.js';
import { battleBrain, BOTS } from '../src/rules/bot.js';
import { WorldView } from '../src/view/world-view.js';
import { BattleView } from '../src/view/battle-view.js';
import { Post } from '../src/view/post.js';
const W = 640,
  H = 360,
  c = loadContentSync(),
  r = headlessRenderer(W, H),
  post = new Post(r.renderer, W, H),
  info = r.renderer.info,
  line = (n) =>
    console.log(
      `${n.padEnd(26)} ${String(info.render.calls).padStart(4)} calls  ${String(info.render.triangles).padStart(9)} triangles`,
    );
const v = new WorldView(buildWorld(), c);
console.log('all passes together: shadow map, scene, bloom, depth blur, final picture');
for (const [id, hour] of [
  ['plaza', 11],
  ['plaza', 22],
  ['pier', 11],
  ['cave', 15],
  ['lighthouse', 18],
]) {
  [v.hero.x, v.hero.z] = SITES[id].door;
  const look = v.update(1 / 30, hour),
    focus = v.aim(1 / 30, W, H, true);
  info.reset();
  post.render(v.scene, v.camera, { ...look, focus });
  line(`${id} ${hour}:00`);
}
let max = 0;
const s = createGame(3);
s.cave.best = 3;
const b = createBattle(battleSetup(s, { t: 'cave', floor: 3 }, c)),
  bv = new BattleView('cave', b),
  brain = battleBrain(BOTS.careful, 1);
let look, focus;
for (let i = 0; i < 240; i++) {
  stepBattle(b, brain(b));
  bv.tick();
  look = bv.frame(1 / 30);
  focus = bv.aim(1 / 30, W / H, i === 0);
  if (i % 20 === 19) {
    info.reset();
    post.render(bv.stage.scene, bv.camera, { ...look, focus });
    max = Math.max(max, info.render.calls);
  }
}
line('cave fight, last frame');
console.log(`cave fight, highest of 12 samples: ${max} calls`);
process.exit(0);
