// EFFECTS. Shader meshes + particles + attack warnings + floating text. Everything is pooled.
import * as T from 'three';
import { time } from './styles.js';
import { GLSL_NOISE, TAU, clamp, lerp, pick, rnd } from './util.js';

// u = uv, p = progress 0..1, t = time, sd = random seed, a/b = colours, n/v = normal and view direction.
// Each snippet writes c (colour) and al (alpha).
export const gain = { value: 1 }; // lowered when post-processing is off, or additive fire clips to white
const RING = 'float rg(float r,float c,float w){return smoothstep(w,0.,abs(r-c));}';
const KINDS = {
  pillar: `float g=u.x*6.2832,y=u.y;float f=fbm(vec2(sin(g),cos(g))*2.2+vec2(sd,y*2.6-t*3.2));float e=y*.85+p*.55;al=smoothstep(e,e+.22,f+.32)*(1.-p*p)*.62;c=mix(a,b,smoothstep(e+.1,e+.5,f+.32))*1.25;`,
  twist: `float g=u.x*6.2832,y=u.y;float s=.5+.5*sin(g*3.+y*9.-t*15.);float f=fbm(vec2(sin(g+t*3.),cos(g+t*3.))*2.+vec2(sd,y*3.-t*2.));al=smoothstep(.35,.8,s*.6+f*.6)*smoothstep(0.,.08,y)*smoothstep(1.,.55,y)*smoothstep(0.,.12,p)*smoothstep(1.,.7,p);c=mix(a,b,s*f*1.4)*1.5;`,
  nova: `float fr=pow(1.-abs(dot(normalize(n),normalize(v))),2.2);float f=fbm(u*vec2(14.,7.)+t);al=(fr*.8+.03)*smoothstep(p*1.1-.25,p*1.1,f+.18)*(1.-p);c=mix(a,b,fr*f*1.4)*1.3;`,
  rune: `vec2 q=u*2.-1.;float r=length(q),g=atan(q.y,q.x)+t*.9;float k=rg(r,.95,.022)+rg(r,.8,.014)+rg(r,.42,.014);k+=step(.55,h21(floor(vec2(g*24./6.2832,r*9.))))*step(.83,r)*step(r,.92)*.8;float w=6.2832/3.;for(int i=0;i<2;i++){float h=g*(i==0?1.:-1.)-t*1.4+float(i)*w*.5;k+=rg(cos(floor(.5+h/w)*w-h)*r,.4,.012)*step(r,.81);}al=k*smoothstep(0.,.12,p)*smoothstep(1.,.65,p)*step(r,1.);c=mix(a,b,k*.5)*1.6;`,
  crack: `vec2 q=u*2.-1.;float r=length(q);vec2 w=q*4.+sd,k=floor(w);float m1=9.,m2=9.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 g=k+vec2(i,j);float d=length(w-g-vec2(h21(g),h21(g+9.)));if(d<m1){m2=m1;m1=d;}else if(d<m2)m2=d;}float e=smoothstep(.13,0.,m2-m1),ed=smoothstep(1.,.55,r+vn(q*5.+sd)*.25);al=ed*(e*(1.-p)+.4*(1.-p*p));c=mix(vec3(.03,.02,.06),mix(a,b,.5)*2.,e*(1.-p));`,
  beam: `float d=abs(dot(normalize(n),normalize(v)));float f=vn(vec2(u.y*3.-t*6.,u.x*12.));al=pow(d,1.6)*(.65+f*.5)*smoothstep(1.,.35,p)*smoothstep(0.,.08,p)*smoothstep(1.,.45,u.y);c=mix(a,b,d*d)*1.7;`,
  flash: `vec2 q=u*2.-1.;float r=length(q);float s=.05/(abs(q.x)*abs(q.y)*26.+.05)*smoothstep(1.,.1,r);al=(s+smoothstep(.55,0.,r))*(1.-p);c=mix(a,b,smoothstep(.35,0.,r))*1.8;`,
  slash: `float x=u.x,y=u.y;float al0=smoothstep(p*1.7-1.,p*1.7,x)*step(x,p*1.7);float st=.55+.45*sin(y*46.+sin(x*9.)*3.);al=al0*(pow(y,1.6)*(.5+.4*st)+smoothstep(.8,.95,y)*.8)*(1.-p*p)*smoothstep(1.,.93,y);c=mix(a,b,smoothstep(.7,.95,y))*1.7;`,
  hole: `vec2 q=u*2.-1.;float r=length(q),g=atan(q.y,q.x);float f=fbm(vec2(sin(g+r*5.-t*5.),cos(g+r*5.-t*5.))*2.+r*3.);float o=smoothstep(0.,.15,p)*smoothstep(1.,.85,p),co=smoothstep(.52,.47,r),ri=rg(r,.53,.06)*2.+smoothstep(1.,.5,r)*f*1.3;c=mix(mix(a,b,f)*ri*1.6,vec3(.01,0.,.03),co);al=clamp(max(co,ri*smoothstep(1.,.75,r)),0.,1.)*o;`,
};
const NORMAL = new Set(['crack', 'hole']), BILLBOARD = new Set(['flash', 'hole']), TALL = new Set(['pillar', 'twist', 'beam']);
const flat = () => new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const tube = (bottom) => new T.CylinderGeometry(1, bottom, 1, 36, 8, true).translate(0, 0.5, 0);
function slashGeometry() {
  const g = new T.RingGeometry(0.4, 1, 48, 1, 0, Math.PI * 1.1), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, Math.atan2(p.getY(i), p.getX(i)) < -0.01 ? (Math.atan2(p.getY(i), p.getX(i)) + TAU) / (Math.PI * 1.1) : Math.atan2(p.getY(i), p.getX(i)) / (Math.PI * 1.1), Math.hypot(p.getX(i), p.getY(i)) > 0.7 ? 1 : 0);
  return g.rotateX(-Math.PI / 2);
}

export class Vfx {
  constructor(stage, layer) {
    this.stage = stage; this.layer = layer; this.live = []; this.pool = {}; this.warn = []; this.texts = [];
    const cyl = tube(1), pl = flat(), bb = new T.PlaneGeometry(2, 2);
    this.geo = { pillar: cyl, beam: cyl, twist: tube(0.35), nova: new T.SphereGeometry(1, 30, 20), rune: pl, crack: pl, flash: bb, hole: bb, slash: slashGeometry() };
    this.warnGeo = { circle: new T.CircleGeometry(1, 48).rotateX(-Math.PI / 2), line: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5) };
    this.#particles(1400);
  }
  /** spawn('nova', x, y, z, { size, height, from, to, dur, a, b, rot, follow }) */
  spawn(kind, x, y, z, o = {}) {
    if (!KINDS[kind]) throw new Error('Unknown effect: ' + kind);
    if (this.live.length > 120) return null; // hard budget: extra effects are noise, not beauty
    const list = (this.pool[kind] ??= []);
    let m = list.find((q) => !q.visible);
    if (!m) {
      m = new T.Mesh(this.geo[kind], new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, blending: NORMAL.has(kind) ? T.NormalBlending : T.AdditiveBlending,
        uniforms: { gn: gain, p: { value: 0 }, t: time, sd: { value: 0 }, a: { value: new T.Color() }, b: { value: new T.Color() } },
        vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;vec4 q=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-q.xyz;gl_Position=projectionMatrix*q;}',
        fragmentShader: `varying vec2 u;varying vec3 n,v;uniform float p,t,sd,gn;uniform vec3 a,b;${GLSL_NOISE}${RING}void main(){vec3 c;float al;${KINDS[kind]}gl_FragColor=vec4(max(c,0.),clamp(al,0.,1.)*gn);\n#include <colorspace_fragment>\n}`,
      }));
      m.frustumCulled = false; m.renderOrder = 3;
      list.push(m); this.stage.scene.add(m);
    }
    const u = m.material.uniforms;
    m.visible = true; u.p.value = 0; u.sd.value = rnd(40); u.a.value.set(o.a || '#ff5a1a'); u.b.value.set(o.b || '#ffe08a');
    m.position.set(x, y, z); m.rotation.set(0, o.rot || 0, 0);
    const e = { kind, m, t: 0, dur: o.dur || 0.6, size: o.size || 1, height: o.height || o.size || 1, from: o.from ?? 1, to: o.to ?? 1, follow: o.follow, flip: o.flip ? -1 : 1 };
    this.live.push(e); this.#fit(e);
    return e;
  }
  #fit(e) {
    const s = e.size * lerp(e.from, e.to, 1 - Math.pow(1 - e.t, 3));
    e.m.scale.set(s * e.flip, TALL.has(e.kind) ? e.height : s, s);
  }
  /** Layered impact: ground crack + shock dome + fire column + flash + sparks. One layer never looks good alone. */
  impact(x, z, size, [a, b], { light = false } = {}) {
    this.spawn('crack', x, 0.06, z, { size: size * 1.15, dur: 1.5, a, b });
    this.spawn('nova', x, 0.2, z, { size, from: 0.2, dur: 0.45, a, b });
    if (!light) this.spawn('pillar', x, 0, z, { size: size * 0.5, to: 1.35, height: size * 1.4, dur: 0.55, a, b });
    this.spawn('flash', x, 0.8, z, { size: size * 1.1, dur: 0.2, a, b });
    this.burst(x, 0.5, z, light ? 14 : 30, [a, b, '#ffffff'], 3 + size * 2, { up: 3 });
  }
  /** Warning shape on the ground. Fills up, then calls done(inside) so damage always matches what was drawn. */
  telegraph(shape, x, z, { r = 2, len = 6, width = 1.6, angle = 0, dur = 0.8, colour = '#ff4a35', owner = null }, done) {
    const line = shape === 'line';
    const m = new T.Mesh(this.warnGeo[shape], new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { p: { value: 0 }, c: { value: new T.Color(colour) } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: line
        ? 'varying vec2 u;uniform float p;uniform vec3 c;void main(){float a=.2+.34*step(1.-u.y,p)+.5*step(.94,abs(u.x*2.-1.));gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}'
        : 'varying vec2 u;uniform float p;uniform vec3 c;void main(){float d=length(u*2.-1.);float a=.18+.34*step(d,p)+.55*step(.93,d);gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}',
    }));
    m.position.set(x, 0.07, z); m.rotation.y = angle; m.scale.set(line ? width : r, 1, line ? len : r); m.renderOrder = 2;
    this.stage.scene.add(m);
    const w = { m, t: 0, dur, done, owner };
    w.inside = (o, pad = 0.3) => {
      const dx = o.x - x, dz = o.z - z;
      if (!line) return Math.hypot(dx, dz) < r + pad;
      const f = dx * Math.sin(angle) + dz * Math.cos(angle), s = Math.abs(dx * Math.cos(angle) - dz * Math.sin(angle));
      return f > -pad && f < len + pad && s < width / 2 + pad;
    };
    this.warn.push(w);
    return w;
  }
  /** Draw every effect once behind the title screen. Otherwise the first use of each skill freezes while its shader compiles. */
  warm(x, z) {
    for (const k in KINDS) this.spawn(k, x, 0.2, z);
    this.telegraph('circle', x, z, {}); this.telegraph('line', x, z, {}); this.burst(x, 1, z, 4, '#fff');
    this.stage.render(0, { x, z }); this.clear();
  }
  cancel(owner) { for (const w of this.warn) if (w.owner === owner) w.dead = true; }
  #particles(n) {
    this.N = n; this.next = 0;
    this.P = Array.from({ length: n }, () => ({ l: 0, m: 1, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, g: 0, s: 1, c: new T.Color() }));
    const g = (this.pg = new T.BufferGeometry());
    for (const [k, s] of [['position', 3], ['color', 3], ['size', 1]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s));
    this.pm = new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { h: { value: 600 } },
      vertexShader: 'attribute float size;attribute vec3 color;varying vec3 c;uniform float h;void main(){c=color;vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=size*h/-v.z;gl_Position=projectionMatrix*v;}',
      fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(c*(1.+.7*smoothstep(.25,0.,d)),smoothstep(.5,.16,d));\n#include <colorspace_fragment>\n}',
    });
    const pts = new T.Points(g, this.pm);
    pts.frustumCulled = false; pts.renderOrder = 4;
    this.stage.scene.add(pts);
  }
  burst(x, y, z, n, colours, speed = 4, { up = 1, gravity = 9, life = 0.55, size = 0.17 } = {}) {
    for (let i = 0; i < n; i++) {
      const p = this.P[(this.next = (this.next + 1) % this.N)], a = rnd(TAU), s = rnd(0.3, 1) * speed;
      Object.assign(p, { x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rnd(-0.2, 1) * s + up, g: gravity, s: rnd(0.6, 1.3) * size });
      p.l = p.m = rnd(0.6, 1.2) * life;
      p.c.set(Array.isArray(colours) ? pick(colours) : colours).multiplyScalar(1.4);
    }
  }
  text(x, y, z, str, colour = '#fff', scale = 1) {
    let e = this.texts.find((q) => q.t >= 1);
    if (!e) {
      if (this.texts.length > 40) return;
      e = { el: document.createElement('span'), v: new T.Vector3() };
      this.layer.append(e.el); this.texts.push(e);
    }
    e.t = 0; e.x = x + rnd(-0.4, 0.4); e.y = y; e.z = z; e.scale = scale;
    e.el.textContent = str; e.el.style.color = colour;
  }
  step(dt) {
    gain.value = (this.stage.quality > 0 ? 1 : 0.5) * (this.stage.eyes ? 0.35 : 1);
    for (const e of this.live) {
      e.t += dt / e.dur;
      if (e.t >= 1) { e.m.visible = false; e.dead = true; continue; }
      e.m.material.uniforms.p.value = e.t;
      if (e.follow) { const f = e.follow(); e.m.position.set(f.x, e.m.position.y, f.z); }
      if (BILLBOARD.has(e.kind)) e.m.quaternion.copy(this.stage.camera.quaternion);
      this.#fit(e);
    }
    this.live = this.live.filter((e) => !e.dead);
    for (const w of [...this.warn]) {
      w.t += dt; w.m.material.uniforms.p.value = clamp(w.t / w.dur, 0, 1);
      if (!w.dead && w.t >= w.dur) { w.dead = true; w.done?.(w); }
      if (w.dead) { w.m.removeFromParent(); w.m.material.dispose(); }
    }
    this.warn = this.warn.filter((w) => !w.dead);
    const A = this.pg.attributes;
    for (let i = 0; i < this.N; i++) {
      const p = this.P[i];
      if (p.l <= 0) { A.size.array[i] = 0; continue; }
      p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.04 && p.g > 0) { p.y = 0.04; p.vx *= 0.8; p.vz *= 0.8; }
      A.position.setXYZ(i, p.x, p.y, p.z); A.color.setXYZ(i, p.c.r, p.c.g, p.c.b); A.size.array[i] = p.s * clamp((p.l / p.m) * 2, 0, 1);
    }
    A.position.needsUpdate = A.color.needsUpdate = A.size.needsUpdate = true;
    const { w, h, camera, renderer } = this.stage;
    this.pm.uniforms.h.value = (h * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    for (const e of this.texts) {
      if (e.t >= 1) continue;
      e.t += dt / 0.8;
      e.v.set(e.x, e.y + e.t * 1.3, e.z).project(camera);
      const show = e.t < 1 && e.v.z < 1;
      e.el.style.opacity = show ? String(Math.min(1, (1 - e.t) * 2.5)) : '0';
      if (show) e.el.style.transform = `translate(${((e.v.x + 1) / 2) * w}px,${((1 - e.v.y) / 2) * h}px) translate(-50%,-50%) scale(${(e.scale * (1 + Math.max(0, 0.25 - e.t) * 2.4)).toFixed(3)})`;
    }
  }
  clear() {
    for (const e of this.live) e.m.visible = false;
    for (const w of this.warn) { w.m.removeFromParent(); w.m.material.dispose(); }
    this.live = []; this.warn = [];
  }
}
