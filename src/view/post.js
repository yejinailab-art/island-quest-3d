// Final picture: soft bloom, miniature depth blur, tone curve, vignette.
import * as THREE from 'three';

const VS = 'out vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fs, uniforms) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VS,
    fragmentShader: `precision highp float; in vec2 v; out vec4 o;\n${fs}`,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });

export class Post {
  constructor(renderer, w, h, { samples = 4 } = {}) {
    this.r = renderer;
    const half = {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    };
    this.main = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples,
      depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType),
    });
    this.a = new THREE.WebGLRenderTarget(1, 1, half);
    this.b = this.a.clone();
    this.c = this.a.clone();
    this.d = this.a.clone();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    this.bright = pass(
      'uniform sampler2D t; uniform vec2 px; void main(){ vec3 s=vec3(0); for(int i=-1;i<2;i+=2)for(int j=-1;j<2;j+=2) s+=min(texture(t,v+vec2(i,j)*px).rgb,vec3(12.)); s*=.25; float l=max(s.r,max(s.g,s.b)); o=vec4(s*smoothstep(1.05,2.2,l),1.); }',
      { t: { value: null }, px: { value: new THREE.Vector2() } },
    );
    this.copy = pass(
      'uniform sampler2D t; uniform vec2 px; void main(){ vec3 s=vec3(0); for(int i=-1;i<2;i+=2)for(int j=-1;j<2;j+=2) s+=min(texture(t,v+vec2(i,j)*px).rgb,vec3(6.)); o=vec4(s*.25,1.); }',
      { t: { value: null }, px: { value: new THREE.Vector2() } },
    );
    this.blur = pass(
      'uniform sampler2D t; uniform vec2 d; void main(){ vec3 s=texture(t,v).rgb*.196; s+=(texture(t,v+d*1.41).rgb+texture(t,v-d*1.41).rgb)*.297; s+=(texture(t,v+d*3.29).rgb+texture(t,v-d*3.29).rgb)*.0945; s+=(texture(t,v+d*5.2).rgb+texture(t,v-d*5.2).rgb)*.0105; o=vec4(s,1.); }',
      { t: { value: null }, d: { value: new THREE.Vector2() } },
    );
    this.mix = pass(
      `uniform sampler2D t, bloom, soft, dep; uniform float near, far, focus, range, dof, exposure, vig, fade, sat; uniform vec3 lift, tint;
      float lin(float z){ return near*far/(far-z*(far-near)); }
      vec3 curve(vec3 x){ x=max(x,0.); vec3 y=x*(1.+x*.06)/(1.+x*.74); return y*1.32; }
      void main(){
        vec3 c=texture(t,v).rgb; float z=lin(texture(dep,v).r);
        float k=dof*clamp((abs(z-focus)-range*.35)/range,0.,1.); c=mix(c,texture(soft,v).rgb,k*k*(3.-2.*k));
        c+=texture(bloom,v).rgb*.55; c*=exposure*tint;
        vec2 q=v-.5; c*=1.-vig*smoothstep(.12,.62,dot(q,q)*1.25);
        c=min(curve(c),1.); c=mix(c,c*c*(3.-2.*c),.32); float l=dot(c,vec3(.25,.65,.1)); c=mix(vec3(l),c,sat); c=c+lift*(1.-l)*(1.-l); c=clamp(c,0.,1.);
        c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
        c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; o=vec4(c*(1.-fade),1.); }`,
      {
        t: { value: null },
        bloom: { value: null },
        soft: { value: null },
        dep: { value: null },
        near: { value: 0.1 },
        far: { value: 100 },
        focus: { value: 14 },
        range: { value: 14 },
        dof: { value: 1 },
        exposure: { value: 1 },
        vig: { value: 0.42 },
        fade: { value: 0 },
        sat: { value: 1.1 },
        lift: { value: new THREE.Color(0.012, 0.006, 0.014) },
        tint: { value: new THREE.Color(1, 1, 1) },
      },
    );
    this.setSize(w, h);
  }
  setSize(w, h) {
    this.w = w;
    this.h = h;
    this.main.setSize(w, h);
    this.a.setSize(w >> 1, h >> 1);
    this.b.setSize(w >> 1, h >> 1);
    this.c.setSize(w >> 2, h >> 2);
    this.d.setSize(w >> 2, h >> 2);
  }
  draw(material, target) {
    this.quad.material = material;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }
  soften(from, a, b, w, h, spread) {
    for (let i = 0; i < 2; i++) {
      this.blur.uniforms.t.value = a.texture;
      this.blur.uniforms.d.value.set((spread * (1 + i)) / w, 0);
      this.draw(this.blur, b);
      this.blur.uniforms.t.value = b.texture;
      this.blur.uniforms.d.value.set(0, (spread * (1 + i)) / h);
      this.draw(this.blur, a);
    }
  }
  render(scene, camera, look = {}) {
    const r = this.r,
      m = this.mix.uniforms,
      w = this.w,
      h = this.h;
    r.setRenderTarget(this.main);
    r.render(scene, camera);
    this.calls = { scene: r.info.render.calls };
    if (look.dof !== 0) {
      this.copy.uniforms.t.value = this.main.texture;
      this.copy.uniforms.px.value.set(0.5 / w, 0.5 / h);
      this.draw(this.copy, this.a);
      this.soften(this.a, this.a, this.b, w >> 1, h >> 1, (h / 1350) * 0.9);
    }
    this.bright.uniforms.t.value = this.main.texture;
    this.bright.uniforms.px.value.set(1 / w, 1 / h);
    this.draw(this.bright, this.c);
    this.soften(this.c, this.c, this.d, w >> 2, h >> 2, (h / 1350) * 2.1);
    m.t.value = this.main.texture;
    m.dep.value = this.main.depthTexture;
    m.bloom.value = this.c.texture;
    m.soft.value = this.a.texture;
    m.near.value = camera.near;
    m.far.value = camera.far;
    for (const k of ['focus', 'range', 'dof', 'exposure', 'vig', 'fade', 'sat'])
      if (look[k] !== undefined) m[k].value = look[k];
    if (look.tint) m.tint.value.set(look.tint);
    this.draw(this.mix, null);
  }
  dispose() {
    for (const t of [this.main, this.a, this.b, this.c, this.d]) t.dispose();
  }
}
