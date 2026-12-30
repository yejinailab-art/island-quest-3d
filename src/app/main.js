// Browser entry point.
import * as THREE from 'three';
import { GameApp } from './game-app.js';
import { loadContent } from './loader.js';

const root = document.getElementById('app'),
  view = document.getElementById('view'),
  overlay = document.getElementById('overlay'),
  note = document.getElementById('note');
try {
  const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  const content = await loadContent(),
    Audio = window.AudioContext || window.webkitAudioContext;
  const app = new GameApp({
    win: window,
    doc: document,
    root,
    view,
    overlay,
    renderer,
    content,
    storage: window.localStorage,
    random: Math.random,
    makeAudio: Audio ? () => new Audio() : null,
  });
  note.remove();
  let last = performance.now();
  const loop = (t) => {
    app.frame((t - last) / 1000);
    last = t;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
} catch (e) {
  console.error(e);
  note.textContent =
    location.protocol === 'file:'
      ? '파일을 바로 열 수는 없어요. 터미널에서 npm start 를 실행해 주세요.'
      : `시작하지 못했어요: ${e.message}`;
}
