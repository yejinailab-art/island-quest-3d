// Boots the real app in jsdom with an off-screen WebGL2 renderer and a real 2D overlay.
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { headlessRenderer } from '../tools/headless.mjs';
import { loadContentSync } from '../src/rules/content-node.js';

export async function bootApp({ w = 480, h = 600, storage = new Map(), random = () => 0.25 } = {}) {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(
      /<script[\s\S]*?<\/script>/g,
      '',
    ),
    dom = new JSDOM(html, { pretendToBeVisual: true, url: 'http://localhost/' }),
    win = dom.window,
    doc = win.document;
  Object.defineProperty(win, 'innerWidth', { value: w });
  Object.defineProperty(win, 'innerHeight', { value: h });
  const overlay = doc.getElementById('overlay'),
    flat = createCanvas(w, h),
    ctx = flat.getContext('2d');
  Object.defineProperty(overlay, 'width', {
    set: (v) => {
      flat.width = v;
    },
    get: () => flat.width,
  });
  Object.defineProperty(overlay, 'height', {
    set: (v) => {
      flat.height = v;
    },
    get: () => flat.height,
  });
  overlay.getContext = () => ctx;
  overlay.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h });
  const gl = headlessRenderer(w, h),
    { GameApp } = await import('../src/app/game-app.js');
  const store = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
  };
  const app = new GameApp({
    win,
    doc,
    root: doc.getElementById('app'),
    view: doc.getElementById('view'),
    overlay,
    renderer: gl.renderer,
    content: loadContentSync(),
    storage: store,
    random,
    makeAudio: null,
  });
  const key = (type, code) => win.dispatchEvent(new win.KeyboardEvent(type, { code, bubbles: true }));
  const press = (text) => {
    const b = [...doc.querySelectorAll('button')].find((n) => n.textContent.includes(text) && !n.disabled);
    if (!b)
      throw new Error(
        `no button "${text}" in: ${[...doc.querySelectorAll('button')].map((n) => n.textContent).join(' | ')}`,
      );
    b.click();
  };
  // Logic-only frames are much faster: skip drawing but keep everything else.
  const fast = (n, dt = 1 / 30) => {
    const real = app.post.render;
    app.post.render = () => {};
    for (let i = 0; i < n; i++) app.frame(dt);
    app.post.render = real;
  };
  return { app, dom, win, doc, gl, flat, key, press, fast, storage, close: () => win.close() };
}
