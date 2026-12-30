// Ground, sea, sky and clouds.
import * as THREE from 'three';
import { groundHeight, shore, roadDistance, noise2, smooth, SITES, BOXES, CIRCLES, LAMPS } from '../rules/world.js';
import { P } from './palette.js';
import { U, clay } from './materials.js';
import { lump, Clay } from './geo.js';

const lin = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const toByte = (v) => {
  v = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, v * 255));
};

/** Paints the whole ground into one texture: meadow, sand, roads, plaza stones, soft contact shade. */
export function paintGround(world, n = 1024) {
  const C = Object.fromEntries(
    ['grass', 'grassDark', 'sand', 'dirt', 'dirtDark', 'stoneWarm', 'cream', 'woodDark', 'leaf'].map((k) => [
      k,
      lin(P[k]),
    ]),
  );
  const sunny = lin('#bfd765'),
    cool = lin('#69a552'),
    cliff = lin('#c98f5f'),
    cliff2 = lin('#a9704a'),
    wet = lin('#d9b47c'),
    soil = lin('#8d5a3a'),
    soil2 = lin('#6f432c');
  const H = 512,
    hs = new Float32Array((H + 1) * (H + 1));
  for (let j = 0; j <= H; j++)
    for (let i = 0; i <= H; i++) hs[j * (H + 1) + i] = groundHeight((i / H) * 40 - 20, (j / H) * 40 - 20);
  const at = (x, z) => {
    const u = Math.min(H - 0.001, Math.max(0, ((x + 20) / 40) * H)),
      v = Math.min(H - 0.001, Math.max(0, ((z + 20) / 40) * H)),
      i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      k = j * (H + 1) + i;
    return (hs[k] * (1 - a) + hs[k + 1] * a) * (1 - b) + (hs[k + H + 1] * (1 - a) + hs[k + H + 2] * a) * b;
  };
  // Coarse occlusion map: how close the nearest solid thing is.
  const A = 320,
    ao = new Float32Array(A * A),
    blob = (x, z, r, k) => {
      const R = r + 0.75,
        i0 = Math.max(0, (((x - R + 20) / 40) * A) | 0),
        i1 = Math.min(A - 1, (((x + R + 20) / 40) * A) | 0),
        j0 = Math.max(0, (((z - R + 20) / 40) * A) | 0),
        j1 = Math.min(A - 1, (((z + R + 20) / 40) * A) | 0);
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const d = Math.hypot(((i + 0.5) / A) * 40 - 20 - x, ((j + 0.5) / A) * 40 - 20 - z);
          ao[j * A + i] = Math.max(ao[j * A + i], k * (1 - smooth(r * 0.55, R, d)));
        }
    };
  for (const t of world.trees) blob(t.x, t.z, 0.75 * t.s, 0.5);
  for (const t of world.rocks) blob(t.x, t.z, t.s * 0.8, 0.45);
  for (const t of world.bushes) blob(t.x, t.z, t.s * 0.4, 0.45);
  for (const c of CIRCLES) blob(c[0], c[1], c[2] + 0.1, 0.5);
  for (const c of LAMPS) blob(c[0], c[1], 0.15, 0.4);
  for (const [cx, cz, w, d, a] of BOXES) {
    const s = Math.sin(a),
      c = Math.cos(a);
    for (let j = 0; j < A; j++)
      for (let i = 0; i < A; i++) {
        const dx = ((i + 0.5) / A) * 40 - 20 - cx,
          dz = ((j + 0.5) / A) * 40 - 20 - cz;
        if (dx * dx + dz * dz > 12) continue;
        const qx = Math.max(0, Math.abs(dx * c - dz * s) - w),
          qz = Math.max(0, Math.abs(dx * s + dz * c) - d);
        ao[j * A + i] = Math.max(ao[j * A + i], 0.55 * (1 - smooth(0, 0.8, Math.hypot(qx, qz))));
      }
  }
  const aoAt = (x, z) => {
    const u = Math.max(0, Math.min(A - 1.001, ((x + 20) / 40) * A - 0.5)),
      v = Math.max(0, Math.min(A - 1.001, ((z + 20) / 40) * A - 0.5)),
      i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      k = j * A + i;
    return (ao[k] * (1 - a) + ao[k + 1] * a) * (1 - b) + (ao[k + A] * (1 - a) + ao[k + A + 1] * a) * b;
  };
  const data = new Uint8Array(n * n * 4),
    F = SITES.farm,
    R = SITES.arena,
    Z = SITES.plaza;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * 40 - 20,
        z = ((j + 0.5) / n) * 40 - 20,
        d = shore(x, z),
        k = (j * n + i) * 4;
      if (d < -4) {
        data[k + 3] = 255;
        continue;
      }
      const h = at(x, z),
        sl = Math.hypot(at(x + 0.12, z) - at(x - 0.12, z), at(x, z + 0.12) - at(x, z - 0.12)) / 0.24;
      const n1 = noise2(x * 0.55, z * 0.55),
        n2 = noise2(x * 2.3 + 40, z * 2.3),
        n3 = noise2(x * 9, z * 9 + 7),
        n4 = noise2(x * 3.1 + n2 * 2, z * 14);
      // Brushy dabs: three flat greens, broken up by noise.
      let c = mix3(C.grass, sunny, smooth(0.52, 0.6, n1 + (n2 - 0.5) * 0.35));
      c = mix3(c, cool, smooth(0.56, 0.62, 1 - n1 + (n3 - 0.5) * 0.25) * 0.65);
      c = mix3(c, C.grassDark, smooth(0.66, 0.7, n4) * 0.35);
      if (n3 > 0.8) c = mix3(c, sunny, 0.35);
      const beach = 1 - smooth(1.75, 2.0, d + (n2 - 0.5) * 0.25);
      if (beach > 0) {
        let s = mix3(C.sand, wet, (1 - smooth(0.2, 0.75, d)) * 0.85 + (n3 > 0.72 ? 0.18 : 0));
        s = mix3(s, C.cream, smooth(0.9, 1.6, d) * 0.35);
        c = mix3(c, s, beach);
      }
      const steep = smooth(0.75, 1.15, sl) * (1 - beach);
      if (steep > 0)
        c = mix3(
          c,
          mix3(cliff, cliff2, smooth(0.42, 0.58, (Math.sin(h * 15 + n1 * 3) * 0.5 + 0.5) * 0.7 + n3 * 0.3)),
          steep,
        );
      const rd = roadDistance(x, z),
        wob = (n2 - 0.5) * 0.34 + (n3 - 0.5) * 0.12,
        road = 1 - smooth(0.6, 0.7, rd + wob);
      if (road > 0 && d > 0.3) {
        let q = mix3(C.dirt, C.cream, (1 - smooth(0.1, 0.5, rd + wob)) * 0.35);
        if (n3 > 0.76) q = mix3(q, C.dirtDark, 0.3);
        q = mix3(q, C.dirtDark, smooth(0.46, 0.62, rd + wob) * 0.45);
        c = mix3(c, q, road * (1 - 0.25 * steep));
      }
      const pr = Math.hypot(x - Z.x, z - Z.z);
      if (pr < 3.25) {
        // plaza: rings of rounded stones
        const ringI = Math.floor(pr / 0.52),
          fr = pr / 0.52 - ringI,
          cnt = Math.max(1, Math.round(ringI * 6.6)),
          an = (Math.atan2(z - Z.z, x - Z.x) / 6.28318 + 0.5) * cnt + (ringI % 2) * 0.5,
          fa = an - Math.floor(an),
          wA = (0.075 * cnt) / (6.28 * Math.max(0.5, pr));
        const edge = Math.min(Math.min(fr, 1 - fr) / 0.12, Math.min(fa, 1 - fa) / Math.max(0.02, wA)),
          tone = noise2(ringI * 7.7, Math.floor(an) * 3.3);
        const st = mix3(mix3(C.stoneWarm, C.cream, tone), C.dirt, tone > 0.6 ? 0.35 : 0);
        c = mix3(
          c,
          mix3(mix3(C.dirtDark, cool, 0.35), st, smooth(0.35, 0.9, edge)),
          1 - smooth(3, 3.12, pr + wob * 0.4),
        );
      }
      const ar = Math.hypot(x - R.x, z - R.z);
      if (ar < 3) {
        let q = mix3(C.sand, C.dirt, n2 * 0.6);
        if (Math.abs(ar - 2.1) < 0.08 || Math.abs(ar - 0.7) < 0.06) q = C.cream;
        c = mix3(c, q, 1 - smooth(2.6, 2.75, ar + wob * 0.5));
      }
      const fx = x - F.x,
        fz = z - F.z;
      if (Math.abs(fx) < 2.3 && Math.abs(fz) < 1.9) {
        const e = Math.min(2.2 - Math.abs(fx), 1.8 - Math.abs(fz)) + wob * 0.4;
        c = mix3(
          c,
          mix3(soil, soil2, smooth(0.35, 0.65, Math.sin(fz * 8.4) * 0.5 + 0.5 + (n3 - 0.5) * 0.3)),
          smooth(0, 0.08, e),
        );
      }
      const shade = 1 - aoAt(x, z) * (0.85 + n3 * 0.15);
      c = [c[0] * shade, c[1] * shade, c[2] * (shade * 0.88 + 0.12)];
      data[k] = toByte(c[0]);
      data[k + 1] = toByte(c[1]);
      data[k + 2] = toByte(c[2]);
      data[k + 3] = 255;
    }
  const t = new THREE.DataTexture(data, n, n);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function buildTerrain(world, { res = 6, tex = 1024 } = {}) {
  const n = 40 * res,
    pos = [],
    uv = [],
    nor = [],
    idx = [],
    map = new Int32Array((n + 1) * (n + 1)).fill(-1);
  const e = 0.09,
    vert = (i, j) => {
      const k = j * (n + 1) + i;
      if (map[k] >= 0) return map[k];
      const x = i / res - 20,
        z = j / res - 20,
        h = groundHeight(x, z),
        dx = groundHeight(x + e, z) - groundHeight(x - e, z),
        dz = groundHeight(x, z + e) - groundHeight(x, z - e),
        l = Math.hypot(dx, 2 * e, dz);
      pos.push(x, h, z);
      nor.push(-dx / l, (2 * e) / l, -dz / l);
      uv.push((x + 20) / 40, (z + 20) / 40);
      return (map[k] = pos.length / 3 - 1);
    };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      if (shore((i + 0.5) / res - 20, (j + 0.5) / res - 20) < -2.6) continue;
      const a = vert(i, j),
        b = vert(i + 1, j),
        c = vert(i, j + 1),
        d = vert(i + 1, j + 1);
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, clay({ map: paintGround(world, tex), bump: 0.028, rough: 0.92, rim: 0.35 }));
  m.receiveShadow = true;
  m.castShadow = true;
  m.name = 'terrain';
  return m;
}

export function buildWater() {
  const n = 256,
    S = 60,
    f = new Float32Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) f[(j * n + i) * 4] = shore(((i + 0.5) / n) * S - S / 2, ((j + 0.5) / n) * S - S / 2);
  const t = new THREE.DataTexture(f, n, n, THREE.RGBAFormat, THREE.FloatType);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  const u = {
    shoreT: { value: t },
    uTime: U.uTime,
    uNight: U.uNight,
    light: { value: new THREE.Color() },
    fogC: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunC: { value: new THREE.Color() },
    fogR: { value: new THREE.Vector2(62, 190) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    vertexShader: `varying vec3 w; uniform float uTime; void main(){ vec4 p = modelMatrix*vec4(position,1.); p.y += sin(p.x*.5+uTime*.9)*.025+sin(p.z*.7-uTime*.7)*.025; w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `varying vec3 w; uniform sampler2D shoreT; uniform float uTime,uNight; uniform vec3 light,fogC,sunDir,sunC; uniform vec2 fogR;
      float s1(vec2 p){ vec2 q=(p/${S.toFixed(1)}+.5)*${n.toFixed(1)}-.5; vec2 i=floor(q), f=q-i; f=f*f*(3.-2.*f); ivec2 a=ivec2(i); 
        #define T(o) texelFetch(shoreT, clamp(a+o,ivec2(0),ivec2(${n - 1})),0).r
        return mix(mix(T(ivec2(0,0)),T(ivec2(1,0)),f.x),mix(T(ivec2(0,1)),T(ivec2(1,1)),f.x),f.y); }
      float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float n2(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      vec2 cell(vec2 x){ vec2 i=floor(x),f=fract(x); float a=9.,b=9.; for(int y=-1;y<2;y++)for(int k=-1;k<2;k++){ vec2 g=vec2(k,y); vec2 o=vec2(h2(i+g),h2(i+g+17.)); o=.5+.4*sin(uTime*.6+6.28*o); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return vec2(a,b); }
      void main(){ float far=length(w.xz); float d = far<29. ? -s1(w.xz) : far-17.; float t=uTime;
        float wob=(n2(w.xz*1.4+t*.15)-.5)*.8;
        vec3 c=mix(vec3(.30,.78,.72),vec3(.055,.42,.50),smoothstep(-.2,3.4,d)); c=mix(c,vec3(.02,.24,.36),smoothstep(3.,14.,d));
        vec2 ce=cell(w.xz*.62+vec2(t*.05,0.)); float web=smoothstep(.09,.0,ce.y-ce.x)*(1.-smoothstep(9.,30.,far-14.)); c+=vec3(.16,.26,.24)*web*.55;
        float band=d+wob*.55; float f1=smoothstep(.16,.10,abs(band-.12-.10*sin(t*.9))); float r2=fract(t*.14); float f2=smoothstep(.09,.04,abs(band-mix(1.9,.2,r2)))*sin(r2*3.14)*.8; float r3=fract(t*.14+.5); float f3=smoothstep(.09,.04,abs(band-mix(1.9,.2,r3)))*sin(r3*3.14)*.8;
        float foam=clamp(f1+max(f2,f3)*step(.32,n2(w.xz*2.+3.)),0.,1.);
        c*=light; vec3 V=normalize(cameraPosition-w); vec3 N=normalize(vec3((n2(w.xz*2.+t*.4)-.5)*.35,1.,(n2(w.xz*2.+9.-t*.3)-.5)*.35)); vec3 H=normalize(V+sunDir); float sp=pow(max(dot(N,H),0.),260.); c+=sunC*step(.35,sp)*.9;
        float fr=pow(1.-max(V.y,0.),4.); c=mix(c,fogC,fr*.45); c=mix(c,light*vec3(1.,.98,.92)*.95,foam*.92);
        c=mix(c,fogC,smoothstep(fogR.x,fogR.y,length(cameraPosition-w))); float al=mix(.62,.96,smoothstep(-.1,2.6,d)); gl_FragColor=vec4(c,max(al,foam)); }`,
  });
  const g = new THREE.CircleGeometry(170, 64);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.position.y = 0.02;
  m.renderOrder = 1;
  m.name = 'water';
  m.userData.u = u;
  return m;
}

export function buildSky() {
  const u = {
    top: { value: new THREE.Color() },
    low: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunC: { value: new THREE.Color() },
    uNight: U.uNight,
    uTime: U.uTime,
  };
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(180, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: u,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top,low,sunDir,sunC; uniform float uNight,uTime; float h(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.3); return fract((p.x+p.y)*p.z); }
      void main(){ vec3 n=normalize(d); vec3 c=mix(low,top,smoothstep(-.02,.55,n.y)); float s=max(dot(n,sunDir),0.); c+=sunC*(pow(s,900.)*4.+pow(s,14.)*.16);
        vec3 g=n*70.; vec3 id=floor(g); float r=h(id); vec3 f=fract(g)-.5; float tw=.6+.4*sin(uTime*2.+r*40.); c+=uNight*step(.965,r)*smoothstep(.22,.03,length(f))*tw*smoothstep(.0,.2,n.y)*vec3(1.2,1.15,1.); gl_FragColor=vec4(c,1.); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -10;
  m.name = 'sky';
  m.userData.u = u;
  return m;
}

export function buildClouds(count = 11) {
  const c = new Clay();
  for (const [x, y, r] of [
    [-1.7, 0, 0.9],
    [-0.6, 0.35, 1.25],
    [0.8, 0.25, 1.1],
    [1.9, 0, 0.8],
    [0.2, -0.05, 1.1],
  ])
    c.add(lump(r, 0.06, 1.5, x, 2, 0.55), { pos: [x, y, 0], color: '#e9dfe6', color2: '#ffffff' });
  const g = c.build(),
    mesh = new THREE.InstancedMesh(
      g,
      clay({ bump: 0, rough: 1, rim: 0.6, emissive: '#ffffff', emissiveIntensity: 0.12 }),
      count,
    );
  mesh.name = 'clouds';
  mesh.frustumCulled = false;
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    place = (t) => {
      for (let i = 0; i < count; i++) {
        const a = i * 2.399 + t * 0.006,
          r = 27 + (i % 4) * 9,
          s = 1.3 + (i % 3) * 0.55;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + 1.57);
        m.compose(
          new THREE.Vector3(Math.cos(a) * r, 11 + (i % 5) * 1.7, Math.sin(a) * r),
          q,
          new THREE.Vector3(s, s * 0.8, s),
        );
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
  place(0);
  mesh.userData.place = place;
  return mesh;
}
