// Off-screen WebGL2 renderer for tests, draw call counts and the clip.
import * as THREE from 'three';
import { createCanvas as glCanvas } from 'gl';
export function headlessRenderer(w, h, { antialias = false } = {}) {
  const canvas = glCanvas(w, h),
    gl = canvas.getContext('webgl2', { antialias });
  if (!gl) throw new Error('WebGL2 context is not available');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias });
  renderer.setSize(w, h, false);
  setupRenderer(renderer);
  const px = new Uint8Array(w * h * 4);
  return {
    renderer,
    gl,
    w,
    h,
    read(out = new Uint8ClampedArray(w * h * 4)) {
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      for (let y = 0; y < h; y++) out.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      return out;
    },
  };
}
export function setupRenderer(r) {
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.NoToneMapping;
  r.info.autoReset = false;
  return r;
}
