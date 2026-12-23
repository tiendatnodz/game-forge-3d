// MODELS FROM CODE. A model is a list of parts merged into one geometry: one draw call per rigid piece.
// part = [geometry, colour, position?, rotation?, scale?, glow?]
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { shared, surface, outlineMaterial } from './styles.js';
import { clamp, damp, lerp } from './util.js';

export const G = {
  box: (w, h, d) => (Math.min(w, h, d) < 0.07 ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.2)),
  voxel: (w, h, d) => new T.BoxGeometry(w, h, d),
  sphere: (r, a = 18, b = 12) => new T.SphereGeometry(r, a, b),
  dome: (r, a = 16, b = 8) => new T.SphereGeometry(r, a, b, 0, Math.PI * 2, 0, Math.PI / 2),
  cyl: (top, bottom, h, s = 14) => new T.CylinderGeometry(top, bottom, h, s),
  cone: (r, h, s = 12) => new T.ConeGeometry(r, h, s),
  torus: (r, tube, arc = Math.PI * 2, s = 18) => new T.TorusGeometry(r, tube, 7, s, arc),
  rock: (r, d = 0) => new T.IcosahedronGeometry(r, d),
  lathe: (pts, s = 16) => new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), s),
  /** Double-sided triangles, for cloth, leaves and fins. */
  tri: (...tris) => {
    const a = [];
    for (const t of tris) a.push(...t.flat(), ...t[0], ...t[2], ...t[1]);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(a, 3));
    g.computeVertexNormals();
    return g;
  },
};

export function merge(parts) {
  const P = [], N = [], C = [], S = [], L = [];
  const c = new T.Color(), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  for (const [g0, colour, p = [0, 0, 0], r = [0, 0, 0], s = 1, glow = 0] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    c.set(colour);
    const sc = typeof s === 'number' ? [s, s, s] : s;
    g.applyMatrix4(M.compose(new T.Vector3(...p), q.setFromEuler(e.set(...r)), new T.Vector3(...sc)));
    const a = g.attributes.position, n = g.attributes.normal, smooth = new Map();
    const key = (i) => `${a.getX(i).toFixed(3)},${a.getY(i).toFixed(3)},${a.getZ(i).toFixed(3)}`;
    for (let i = 0; i < a.count; i++) {
      const v = smooth.get(key(i)) || [0, 0, 0];
      v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i);
      smooth.set(key(i), v);
    }
    for (let i = 0; i < a.count; i++) {
      P.push(a.getX(i), a.getY(i), a.getZ(i));
      N.push(n.getX(i), n.getY(i), n.getZ(i));
      C.push(c.r, c.g, c.b);
      const v = smooth.get(key(i)), l = Math.hypot(...v) || 1;
      S.push(v[0] / l, v[1] / l, v[2] / l);
      L.push(glow);
    }
    g.dispose();
    g0.dispose();
  }
  const o = new T.BufferGeometry();
  for (const [k, d, n] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['sn', S, 3], ['glow', L, 1]]) o.setAttribute(k, new T.Float32BufferAttribute(d, n));
  return o;
}

/** outline:false for faces and other small details. Outlining them turns a mouth into a moustache. */
export function build(parts, { material = shared(), outline = true, shadow = true } = {}) {
  const g = merge(parts), m = new T.Mesh(g, material), ink = outline && outlineMaterial();
  m.castShadow = shadow;
  m.receiveShadow = true;
  if (ink) m.add(new T.Mesh(g, ink));
  return m;
}
export const group = (pos, ...children) => {
  const g = new T.Group();
  g.position.set(...pos);
  g.add(...children);
  return g;
};
/** Call for EVERY object you remove from the scene. scene.remove() alone leaks GPU memory. */
export function free(o) {
  o.removeFromParent();
  o.traverse((q) => q.geometry?.dispose());
}

/**
 * Jointed character: body, head, two arms, two legs, optional weapon and cape.
 * extra.{head,body,armR,armL,face} take part lists, so silhouettes can differ per character.
 */
export function humanoid({ skin = '#e8b08a', cloth = '#2b4a86', trim = '#efe9da', pants = '#1c2748', hair = '#5a2b2e', shoe = '#7b4c34', eyes = '#3c2a4a', wide = 1, extra = {}, weapon, cape } = {}) {
  const mat = surface(), mk = (p, o = {}) => build(p, { material: mat, ...o });
  const root = new T.Group(), spin = new T.Group();
  root.add(spin);
  const torso = mk([
    [G.cyl(0.24 * wide, 0.37 * wide, 0.64), cloth, [0, 0.3, 0]],
    [G.cyl(0.38 * wide, 0.41 * wide, 0.11), trim, [0, 0.02, 0]],
    [G.torus(0.22, 0.07), trim, [0, 0.6, 0], [Math.PI / 2, 0, 0]],
    ...(extra.body || []),
  ]);
  const head = group([0, 0.68, 0], mk([[G.sphere(0.36, 24, 18), skin, [0, 0.3, 0], [0, 0, 0], [1, 0.94, 0.95]], ...(hair ? [[G.sphere(0.385, 16, 12), hair, [0, 0.36, -0.06], [0, 0, 0], [1, 0.92, 0.95]]] : []), ...(extra.head || [])]),
    mk([-1, 1].flatMap((s) => [
      [G.sphere(0.078, 16, 12), '#1a1428', [s * 0.14, 0.285, 0.298], [0, s * 0.35, 0], [0.95, 1.3, 0.5]],
      [G.sphere(0.066, 16, 12), '#fbf7ff', [s * 0.14, 0.275, 0.31], [0, s * 0.35, 0], [0.92, 1.2, 0.5]],
      [G.sphere(0.047, 14, 10), eyes, [s * 0.137, 0.272, 0.338], [0, s * 0.3, 0], [1, 1.3, 0.45]],
      [G.sphere(0.016), '#ffffff', [s * 0.136 + 0.02, 0.312, 0.364], [0, 0, 0], 1, 1],
      [G.sphere(0.052), '#e8806f', [s * 0.215, 0.165, 0.27], [0, s * 0.6, 0], [1.1, 0.5, 0.3]],
    ]).concat([[G.torus(0.034, 0.008, 2.2, 10), '#8a3a40', [0, 0.148, 0.33], [-0.35, 0, 3.62]]], extra.face || []), { outline: false, shadow: false }));
  const body = group([0, 0.62, 0], torso, head);
  const arm = (s) => {
    const a = group([s * 0.3 * wide, 0.5, 0], mk([[G.cyl(0.085, 0.13, 0.36), cloth, [0, -0.16, 0]], [G.sphere(0.095), skin, [0, -0.38, 0]], ...(extra[s < 0 ? 'armL' : 'armR'] || [])]));
    a.rotation.z = s * 0.28;
    body.add(a);
    return a;
  };
  const leg = (s) => {
    const a = group([s * 0.15, 0.62, 0], mk([[G.cyl(0.12, 0.1, 0.42), pants, [0, -0.24, 0]], [G.box(0.17, 0.14, 0.28), shoe, [0, -0.53, 0.04]]]));
    spin.add(a);
    return a;
  };
  const rig = { root, spin, body, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1), mat };
  spin.add(body);
  if (weapon) { rig.weapon = group([0, -0.38, 0.02], mk(weapon)); rig.weapon.rotation.x = 0.2; rig.armR.add(rig.weapon); }
  if (cape) {
    rig.cape = group([0, 0.56, -0.25], mk([[G.tri([[-0.27, 0, 0], [0, 0, -0.05], [-0.36, -0.95, -0.12]], [[0, 0, -0.05], [0.02, -0.8, -0.18], [-0.36, -0.95, -0.12]], [[0, 0, -0.05], [0.27, 0, 0], [0.38, -0.88, -0.12]], [[0, 0, -0.05], [0.38, -0.88, -0.12], [0.02, -0.8, -0.18]]), cape]]));
    body.add(rig.cape);
  }
  return rig;
}

/**
 * Procedural animation. s = { move: 0..1, act: ''|'attack'|'dash'|'cast'|'down', p: 0..1 progress, combo }.
 * Every joint is damped, so states blend without keyframes.
 */
export function animate(r, t, dt, s) {
  const go = (o, k, v, rate = 16) => (o.rotation[k] = damp(o.rotation[k], v, rate, dt));
  const run = clamp(s.move || 0, 0, 1.3), sw = Math.sin(t * 12) * run * 0.95, dash = s.act === 'dash';
  go(r.legL, 'x', dash ? -1 : sw, 22);
  go(r.legR, 'x', dash ? 0.9 : -sw, 22);
  go(r.body, 'x', dash ? 0.75 : run * 0.16);
  go(r.spin, 'x', s.act === 'down' ? -1.5 : 0, 9);
  r.body.position.y = 0.62 + Math.sin(t * 2.5) * 0.012 + (run > 0.2 ? Math.abs(sw) * 0.05 : 0);
  if (s.act === 'attack') {
    const e = 1 - Math.pow(1 - clamp((s.p - 0.12) / 0.55, 0, 1), 3);
    if (s.combo === 3) {
      r.armR.rotation.x = lerp(-3, -0.75, e);
      r.spin.rotation.y = lerp(0.4, -0.2, e);
      r.spin.position.y = Math.sin(clamp(s.p * 1.7, 0, 1) * Math.PI) * 0.5;
    } else {
      const d = s.combo === 2 ? -1 : 1;
      r.armR.rotation.x = -1.45;
      r.spin.rotation.y = lerp(1.5 * d, -1.5 * d, e);
    }
  } else {
    r.spin.position.y = damp(r.spin.position.y, 0, 18, dt);
    go(r.spin, 'y', 0, 14);
    go(r.armR, 'x', s.act === 'cast' ? -2.6 : dash ? 0.9 : 0.25 + sw * 0.35);
    go(r.armL, 'x', s.act === 'cast' ? -2.2 : dash ? 0.9 : -sw * 0.9);
  }
  if (r.weapon) go(r.weapon, 'x', s.act === 'attack' ? Math.PI / 2 : dash ? 1.2 : 0.2 + run * 0.5, s.act === 'attack' ? 40 : 12); // upright at rest, swung forward to strike
  if (r.cape) go(r.cape, 'x', 0.12 + run * 0.75 + (dash ? 0.7 : 0) + Math.sin(t * 7) * 0.07, 12);
}
