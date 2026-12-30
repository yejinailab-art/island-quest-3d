// Renders the demo clip with the same modules the game ships: rules, bot, scene, overlay.
// node tools/capture.mjs [--scale 1] [--from 0] [--to N] [--every 1] [--frames dir] [--out clip.mp4]
import * as THREE from 'three';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { headlessRenderer } from './headless.mjs';
import { loadContentSync } from '../src/rules/content-node.js';
import { buildWorld, SITES, walkHeight, smooth } from '../src/rules/world.js';
import { createGame, step, battleSetup } from '../src/rules/game.js';
import { createBattle, stepBattle } from '../src/rules/combat.js';
import { battleBrain, BOTS } from '../src/rules/bot.js';
import { DialogueRun } from '../src/rules/dialogue.js';
import { WorldView } from '../src/view/world-view.js';
import { BattleView } from '../src/view/battle-view.js';
import { Post } from '../src/view/post.js';
import { Hud, projector } from '../src/view/hud2d.js';

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i < 0 ? d : process.argv[i + 1];
};
const FPS = 30,
  dt = 1 / FPS,
  scale = Number(arg('scale', 1)),
  W = Math.round((1080 * scale) / 2) * 2,
  H = Math.round((1350 * scale) / 2) * 2,
  every = Number(arg('every', 1)),
  dir = resolve(arg('frames', join(tmpdir(), 'island-frames'))),
  out = arg('out', '');
const fonts = join(dirname(createRequire(import.meta.url).resolve('pretendard/package.json')), 'dist/public/static');
for (const w of ['SemiBold', 'Bold', 'ExtraBold', 'Black'])
  GlobalFonts.registerFromPath(join(fonts, `Pretendard-${w}.otf`), 'Pretendard');

const content = loadContentSync(),
  gl = headlessRenderer(W, H),
  post = new Post(gl.renderer, W, H),
  wv = new WorldView(buildWorld(), content, { span: 14 }),
  flat = createCanvas(W, H),
  x = flat.getContext('2d'),
  over = createCanvas(W, H),
  hud = new Hud(over.getContext('2d'), W, H),
  img = x.createImageData(W, H);
const game = createGame(11),
  ease = (a, b, t) => smooth(a, b, t),
  mix = (a, b, t) => a + (b - a) * t,
  V3 = (a) => new THREE.Vector3(...a);
let banner = null;
const cam = (p, t, fov) => {
  wv.camera.position.copy(p);
  wv.camera.lookAt(t);
  wv.lens(W, H, fov);
  return p.distanceTo(t);
};
/** Smooth camera rail through [time, position, target, fov] keys. */
const rail = (keys) => {
  const P = new THREE.CatmullRomCurve3(
      keys.map((k) => V3(k[1])),
      false,
      'centripetal',
    ),
    T = new THREE.CatmullRomCurve3(
      keys.map((k) => V3(k[2])),
      false,
      'centripetal',
    );
  return (t) => {
    const n = keys.length - 1;
    let i = 0;
    while (i < n - 1 && t > keys[i + 1][0]) i++;
    const u = Math.max(0, Math.min(1, (t - keys[i][0]) / (keys[i + 1][0] - keys[i][0]))),
      s = (i + (n === 1 ? u * u * (3 - 2 * u) : u)) / n;
    return cam(P.getPoint(s), T.getPoint(s), mix(keys[i][3], keys[i + 1][3], u));
  };
};

/* Each scene: length in seconds, start(), frame(t) -> { scene, camera, look, focus, range, ui } */
const railRun = rail([
  [0, [1.35, 1.55, 14.3], [0.75, 1.45, 10], 42],
  [1.4, [1.1, 1.9, 12.6], [0.2, 1.7, 7], 42],
  [3.0, [0.7, 4.3, 11.2], [-0.2, 2.2, 1], 44],
]);
const railDusk = rail([
  [0, [1.9, 5.7, 11.4], [-0.3, 2.1, 0.6], 46],
  [3.0, [-3.0, 4.4, 11.6], [0.3, 2.4, 0], 44],
]);
const railEnd = rail([
  [0, [3.1, 3.0, -5.9], [9.2, 4.2, -10.4], 48],
  [3.4, [3.0, 3.6, -5.2], [10.2, 5.7, -11.2], 55],
]);
function battleScene(seed, floor, skip, secs, tilt, near, swing) {
  let v, b, brain, ghosts;
  const s = createGame(seed);
  s.day = 60;
  s.cave.best = 3;
  s.skills = { might: 62, lore: 62, craft: 62, heart: 62 };
  return {
    secs,
    start() {
      b = createBattle(battleSetup(s, { t: 'cave', floor }, content));
      brain = battleBrain(BOTS.careful, seed);
      v = new BattleView('cave', b);
      v.tilt = tilt;
      v.near = near;
      ghosts = {};
      const n = typeof skip === 'function' ? skip(s, seed, floor) : skip;
      for (let i = 0; i < n; i++) {
        stepBattle(b, brain(b));
        v.tick();
        v.frame(dt);
        v.aim(dt, W / H, i === 0);
      }
    },
    frame(t) {
      if (!b.over) {
        stepBattle(b, brain(b));
      } else {
        b.events = [];
      }
      v.tick();
      v.swing = mix(swing[0], swing[1], t / secs);
      const look = v.frame(dt),
        focus = v.aim(dt, W / H);
      return {
        scene: v.stage.scene,
        camera: v.camera,
        look,
        focus,
        range: 12,
        ui() {
          hud.battle(b, content.elements, { ghosts });
          hud.pops(v.pops, projector(v.camera, W, H, THREE.Vector3));
        },
      };
    },
  };
}
const lastTicks = (n) => (s, seed, floor) => {
  const b = createBattle(battleSetup(s, { t: 'cave', floor }, content)),
    brain = battleBrain(BOTS.careful, seed);
  while (!b.over) stepBattle(b, brain(b));
  return b.tick - n;
};
let run = null,
  open = 0;
const scenes = [
  {
    name: 'arrive',
    secs: 3.0,
    start() {
      const h = wv.hero;
      h.x = 1.05;
      h.z = 11.2;
      h.speed = 2.25;
      h.goTo(-0.25, 4.7);
      wv.setGuest(null);
    },
    frame(t) {
      const look = wv.update(dt, 9.6 + t * 0.05);
      const focus = railRun(t);
      wv.focus.set(wv.hero.x, 1, wv.hero.z - 2);
      wv.hole(W, H, 0);
      return {
        look,
        focus: Math.min(focus, wv.camera.position.distanceTo(V3([wv.hero.x, 1, wv.hero.z])) + 1.5),
        range: 13,
      };
    },
  },
  {
    name: 'village',
    secs: 3.0,
    start() {
      const h = wv.hero;
      h.speed = 3.5;
      wv.cam = null;
      wv.yaw = 0.42;
      wv.pitch = 0.6;
      wv.dist = 12;
      h.speed = 2.7;
      h.goTo(-5.3, -1.1);
    },
    frame(t) {
      wv.yaw = 0.42 - t * 0.05;
      const look = wv.update(dt, 11 + t * 0.25),
        focus = wv.aim(dt, W, H, t === 0);
      return {
        look,
        focus,
        range: 14,
        ui() {
          hud.status(game, 11 + t * 0.25, { next: `잎새까지 ${27}일` });
        },
      };
    },
  },
  {
    name: 'dusk',
    secs: 3.0,
    start() {
      wv.hero.stop();
    },
    frame(t) {
      const hour = mix(16.6, 21, ease(0, 1, t / 2.8)),
        look = wv.update(dt, hour),
        focus = railDusk(t);
      wv.focus.set(-0.5, 1, 3);
      wv.hole(W, H, 0);
      return { look, focus, range: 20 };
    },
  },
  {
    name: 'talk',
    secs: 4.3,
    start() {
      const v = wv.folk.find((f) => f.id === 'bori'),
        h = wv.hero;
      h.x = -0.75;
      h.z = 5.55;
      h.y = walkHeight(h.x, h.z);
      Object.assign(v, { x: 0.3, z: 4.75, path: [] });
      v.y = walkHeight(v.x, v.z);
      step(game, { t: 'talk', script: 'bori_first' }, content);
      game.day = 2;
      run = new DialogueRun(content.dialogue.find((d) => d.id === 'bori_night'));
      wv.startTalk(v);
      wv.cam = null;
      open = 0;
    },
    frame(t) {
      open = Math.min(1, open + dt * 4);
      if (t > 0.35) run.tick(dt, 19);
      if (t > 2.25 && run.node === run.script.nodes.a && !run.typing) run.advance();
      const look = wv.update(dt, 20.8, 0, 0, run.typing ? 'bori' : null),
        focus = wv.aim(dt, W, H, t === 0);
      if (t === 0) console.log('talk yaw', wv.talkYaw.toFixed(2));
      wv.talkYaw += dt * 0.035;
      return {
        look,
        focus,
        range: 8,
        ui() {
          hud.dialogue(run, content.people, t, { open, color: '#d9694a' });
        },
      };
    },
    end() {
      wv.endTalk();
    },
  },
  { name: 'cave', ...battleScene(11, 2, 12, 3.4, 0.62, 0.72, [-0.12, 0.1]) },
  { name: 'boss', ...battleScene(54, 3, lastTicks(88), 3.7, 0.56, 0.84, [0.16, -0.12]) },
  {
    name: 'light',
    secs: 3.4,
    start() {
      const h = wv.hero,
        m = wv.folk.find((f) => f.id === 'moram');
      h.x = 6.7;
      h.z = -8.45;
      h.stop();
      Object.assign(m, { x: 7.2, z: -9.5, path: [], talking: true });
      for (const q of [h, m]) {
        q.y = walkHeight(q.x, q.z);
        q.heading = Math.atan2(11.4 - q.x, -11.8 - q.z);
        q.moving = false;
      }
      wv.stage.light.level = [0, 0, 0, 0];
      wv.stage.light.want = [0, 0, 0, 0];
    },
    frame(t) {
      const L = wv.stage.light;
      L.want = [0, 1, 2, 3].map((i) => (t > 0.25 + i * 0.4 ? 1 : 0));
      const look = wv.update(dt, 21.2),
        focus = railEnd(t);
      wv.focus.set(8, 2, -8);
      wv.hole(W, H, 0);
      return {
        look,
        focus,
        range: 26,
        ui() {
          hud.title('네빛 등대', '하루에 한 가지씩, 작은 섬 이야기', ease(1.9, 2.4, t), 0.8);
        },
      };
    },
  },
];

mkdirSync(dir, { recursive: true });
const total = scenes.reduce((a, s) => a + Math.round(s.secs * FPS), 0),
  from = Number(arg('from', 0)),
  to = Number(arg('to', total)),
  marks = [];
let n = 0,
  t0 = Date.now();
for (const s of scenes) {
  const len = Math.round(s.secs * FPS),
    first = n;
  marks.push([s.name, first / FPS, (first + len) / FPS]);
  if (first >= to) {
    n += len;
    continue;
  }
  s.start();
  for (let i = 0; i < len; i++, n++) {
    const f = s.frame(i / FPS);
    if (n < from || n >= to || (n - from) % every || existsSync(join(dir, `f${String(n).padStart(4, '0')}.jpg`)))
      continue;
    const edge = Math.min(n < 1 ? 1 : (i + 1) / 4, (len - i) / 4, 1);
    gl.renderer.info.reset();
    post.render(f.scene || wv.scene, f.camera || wv.camera, {
      ...f.look,
      focus: f.focus,
      range: f.range,
      dof: 1,
      fade: n === 0 ? 0 : 1 - (s.name === 'light' && len - i < 6 ? 1 : edge),
    });
    img.data.set(gl.read());
    x.putImageData(img, 0, 0);
    hud.clear();
    if (f.ui) {
      f.ui();
      x.globalAlpha = edge;
      x.drawImage(over, 0, 0);
      x.globalAlpha = 1;
    }
    writeFileSync(join(dir, `f${String(n).padStart(4, '0')}.jpg`), flat.toBuffer('image/jpeg', 97));
    if (n % 60 === 0)
      console.log(n, s.name, `${gl.renderer.info.render.calls} calls`, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  if (s.end) s.end();
}
console.log(JSON.stringify(marks), total, 'frames');
if (out) {
  const r = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-framerate',
      String(FPS),
      '-i',
      join(dir, 'f%04d.jpg'),
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '17',
      '-pix_fmt',
      'yuv420p',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-colorspace',
      'bt709',
      '-vf',
      'scale=in_range=full:out_range=tv:out_color_matrix=bt709',
      '-movflags',
      '+faststart',
      '-an',
      out,
    ],
    { stdio: 'inherit' },
  );
  if (r.status) process.exit(r.status);
  console.log(out);
}
process.exit(0);
