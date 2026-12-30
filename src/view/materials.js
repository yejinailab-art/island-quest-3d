// Shared uniforms and the "painted clay" material used by almost everything.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uRim: { value: new THREE.Color('#ffe6c0') },
  uRimK: { value: 0.3 },
  uGlowK: { value: 1 },
  // See-through hole around the hero: xy = screen 0..1, z = view depth, w = strength.
  uHole: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
  uHoleR: { value: 0.17 },
  uRes: { value: new THREE.Vector2(1, 1) },
};
const NOISE = `
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

/** opts: bump (hand-made surface), sway (wind), rough, glowAlways (glow parts shine by day too), map, sheen */
export function clay(opts = {}) {
  const {
    bump = 0.02,
    sway = false,
    rough = 0.74,
    glowAlways = false,
    map = null,
    hole = false,
    rim = 1,
    ...rest
  } = opts;
  const m = new THREE.MeshStandardMaterial({ vertexColors: !map, roughness: rough, metalness: 0, map, ...rest });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
      attribute float aGlow; attribute float aSway; varying float vGlow; varying vec3 vToy; uniform float uTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vGlow = aGlow; vToy = position;
      ${
        sway
          ? `{ vec4 o = modelMatrix ${'*'}
      #ifdef USE_INSTANCING
        instanceMatrix *
      #endif
        vec4(0.,0.,0.,1.); float ph = o.x*.45+o.z*.3; float gust = .6+.4*sin(uTime*.5+o.x*.12);
        transformed.x += aSway*gust*(sin(uTime*1.7+ph)*.06+sin(uTime*3.9+ph*2.+position.y*3.)*.018);
        transformed.z += aSway*gust*cos(uTime*1.3+ph)*.04; }`
          : ''
      }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying float vGlow; varying vec3 vToy; uniform float uNight, uRimK, uGlowK; uniform vec3 uRim; uniform vec4 uHole; uniform vec2 uRes; uniform float uHoleR; ${NOISE}`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
      ${hole ? `if(uHole.w>0. && vViewPosition.z<uHole.z-1.){ vec2 q=(gl_FragCoord.xy/uRes-uHole.xy)*vec2(uRes.x/uRes.y,1.); float k=uHole.w*smoothstep(uHoleR,uHoleR*.5,length(q)); vec2 g=mod(floor(gl_FragCoord.xy),4.); float d=fract(52.9829189*fract(dot(g,vec2(.06711056,.00583715))*7.)); if(d<k) discard; }` : ''}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      ${
        bump
          ? `{ float fade = 1./(1.+.0016*dot(vViewPosition,vViewPosition));
        float h = (vn3(vToy*9.)*.7 + vn3(vToy*23.)*.3) * ${bump.toFixed(4)} * fade;
        vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), r1=cross(dy,normal), r2=cross(normal,dx); float det=dot(dx,r1);
        vec3 gr = sign(det)*(dFdx(h)*r1+dFdy(h)*r2); normal = normalize(abs(det)*normal-gr); }`
          : ''
      }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vGlow * uGlowK * ${glowAlways ? '1.' : 'mix(.12, 1., uNight)'};`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        { float f = pow(1.-saturate(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += uRim * diffuseColor.rgb * f * uRimK * ${rim.toFixed(2)}; }
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => `clay:${bump}:${sway}:${glowAlways}:${rim}:${hole}`;
  return m;
}
/** Depth material with the same sway, so shadows move with the leaves. */
export function swayDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      { vec4 o = modelMatrix *
      #ifdef USE_INSTANCING
        instanceMatrix *
      #endif
        vec4(0.,0.,0.,1.); float ph=o.x*.45+o.z*.3; transformed.x += aSway*.8*sin(uTime*1.7+ph)*.06; }`,
      );
  };
  return m;
}
