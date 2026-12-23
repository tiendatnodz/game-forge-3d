// Renderer, light, sky, post-processing, sizing, automatic quality. One instance per game.
import * as T from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { style, time } from './styles.js';
import { GLSL_NOISE } from './util.js';

// The clamps matter: bloom gives values above 1, and the contrast curve goes NEGATIVE there.
// Without them, bright orange fire turns blue.
const GRADE = `uniform sampler2D tDiffuse;uniform float hit,amt,sat,con,vig,lev;uniform vec3 fc;varying vec2 u;
void main(){vec2 d=u-.5;float r=dot(d,d);vec2 o=d*(r*.004+hit*.022);
vec3 c=vec3(texture2D(tDiffuse,u+o).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-o).b);
c=max(c,0.);float m=max(c.r,max(c.g,c.b));if(m>1.)c=mix(c/m,vec3(1.),clamp((m-1.)*.3,0.,.75));
float l=dot(c,vec3(.3,.59,.11));c=clamp(mix(vec3(l),c,sat),0.,1.);
c=mix(c,c*c*(3.-2.*c),con);c*=1.-vig*smoothstep(.12,.62,r);
c=mix(c,fc,amt*smoothstep(.05,.5,r));if(lev>0.)c=floor(c*lev+.5)/lev;gl_FragColor=vec4(c,1.);}`;

export class Stage {
  constructor(canvas, root, { touch = false, quality = null, forceLandscape = true } = {}) {
    this.canvas = canvas; this.root = root; this.touch = touch; this.forceLandscape = forceLandscape;
    this.auto = quality === null; this.quality = quality ?? (touch ? 1 : 2);
    const r = (this.renderer = new T.WebGLRenderer({ canvas, antialias: !style.pixelHeight, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    r.toneMapping = style.aces ? T.ACESFilmicToneMapping : T.NoToneMapping;
    r.info.autoReset = false;
    this.scene = new T.Scene();
    this.scene.fog = new T.Fog(0, 34, 90);
    this.camera = new T.PerspectiveCamera(38, 2, 0.1, 320);
    this.hemi = new T.HemisphereLight(0xffffff, 0x888888, style.hemi);
    this.sun = new T.DirectionalLight(0xffffff, style.sun);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1536, 1536);
    Object.assign(this.sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    if (style.env) {
      const p = new T.PMREMGenerator(r);
      this.scene.environment = p.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environmentIntensity = style.env;
      p.dispose();
    }
    this.sky = this.#sky();
    this.scene.add(this.sky);
    this.composer = new EffectComposer(r, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: style.pixelHeight ? 0 : 4 }));
    this.bloom = new UnrealBloomPass(new T.Vector2(4, 4), ...style.bloom);
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, hit: { value: 0 }, amt: { value: 0 }, fc: { value: new T.Color() }, sat: { value: style.sat }, con: { value: style.contrast }, vig: { value: style.vignette }, lev: { value: style.levels || 0 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GRADE,
    });
    [new RenderPass(this.scene, this.camera), this.bloom, new OutputPass(), this.grade].forEach((p) => this.composer.addPass(p));
    this.fps = 60; this.slow = 0; this.frames = 0;
    addEventListener('resize', () => this.resize());
    addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
    this.resize();
  }
  #sky() {
    const m = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { t: time, a: { value: new T.Color() }, b: { value: new T.Color() }, stars: { value: 0 } },
      vertexShader: 'varying vec3 w;void main(){w=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 w;uniform vec3 a,b;uniform float t,stars;${GLSL_NOISE}
void main(){float y=max(w.y,0.);vec3 c=mix(a,b,smoothstep(0.,.55,y));vec2 q=w.xz/(w.y+.18);float k=vn(q*1.3+t*.02)*.6+vn(q*3.+t*.03)*.4;
c=mix(c,mix(a,vec3(1.,.95,.92),.55),smoothstep(.52,.72,k)*smoothstep(.02,.2,y)*.7);
float s=dot(w,normalize(vec3(-.35,.2,-.9)));c+=vec3(1.,.72,.45)*(smoothstep(.9965,.9975,s)*1.2+pow(max(s,0.),30.)*.4);
c+=step(.9975,h21(floor(w.xy*170.)))*stars;gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` });
    const s = new T.Mesh(new T.SphereGeometry(260, 32, 20), m);
    s.frustumCulled = false; s.renderOrder = -5;
    return s;
  }
  /** theme = { sky, zenith, fog:[near,far], sun, ambient:[skyColour, groundColour], stars } */
  theme(t) {
    this.scene.background = new T.Color(t.sky);
    this.scene.fog.color.set(t.sky);
    [this.scene.fog.near, this.scene.fog.far] = t.fog;
    this.sun.color.set(t.sun);
    this.hemi.color.set(t.ambient[0]);
    this.hemi.groundColor.set(t.ambient[1]);
    this.sky.material.uniforms.a.value.set(t.sky);
    this.sky.material.uniforms.b.value.set(t.zenith);
    this.sky.material.uniforms.stars.value = t.stars || 0;
  }
  resize() {
    const iw = innerWidth, ih = innerHeight;
    this.rot = this.touch && this.forceLandscape && ih > iw; // phone held upright: rotate the whole app
    this.w = this.rot ? ih : iw; this.h = this.rot ? iw : ih;
    Object.assign(this.root.style, { width: this.w + 'px', height: this.h + 'px', transform: this.rot ? `translateX(${iw}px) rotate(90deg)` : 'none' });
    const pr = style.pixelHeight ? style.pixelHeight / this.h : Math.min(devicePixelRatio || 1, [0.8, 1.35, 2][this.quality]);
    this.canvas.style.imageRendering = style.pixelHeight ? 'pixelated' : '';
    this.renderer.setPixelRatio(pr); this.renderer.setSize(this.w, this.h, false);
    this.composer.setPixelRatio(pr); this.composer.setSize(this.w, this.h);
    this.sun.castShadow = this.quality > 0;
    this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix();
    this.onresize?.();
  }
  /** Convert a pointer event to app coordinates. Always use this: raw clientX is wrong when rotated. */
  point(e) { return this.rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]; }
  /** Screen impact: hit = colour split, tint = coloured edge. */
  punch(hit = 1, colour, amount = 0) {
    const u = this.grade.uniforms;
    u.hit.value = Math.max(u.hit.value, hit);
    if (colour) { u.fc.value.set(colour); u.amt.value = amount; }
  }
  setQuality(q) { this.quality = q; this.resize(); }
  render(dt, focus) {
    time.value += dt;
    const u = this.grade.uniforms;
    u.hit.value = Math.max(0, u.hit.value - dt * 3.2);
    u.amt.value = Math.max(0, u.amt.value - dt * 1.1);
    this.sky.position.copy(this.camera.position);
    this.sun.position.set(focus.x - 14, 24, focus.z + 12);
    this.sun.target.position.set(focus.x, 0, focus.z);
    this.renderer.info.reset();
    if (this.quality > 0) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
    this.frames++;
    if (dt > 0) this.fps += (1 / dt - this.fps) * 0.05;
    if (this.auto && this.frames > 90) { // drop quality after 2.5 s below 42 fps
      this.slow = this.fps < 42 ? this.slow + dt : 0;
      if (this.slow > 2.5 && this.quality > 0) { this.slow = 0; this.setQuality(this.quality - 1); }
    }
  }
}
