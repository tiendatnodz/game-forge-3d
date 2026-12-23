// WORLD. A level is data: round clearings (nodes) joined by paths (links). Ground, shore, water and
// props are generated from a signed distance function, so collision always matches what is drawn.
import * as T from 'three';
import { build, free, merge, G } from './model.js';
import { shared, outlineMaterial, time } from './styles.js';
import { GLSL_NOISE, clamp, noise, seeded } from './util.js';

export function distanceField(nodes, links, path = 2.7) {
  return (x, z) => {
    let d = 1e9;
    for (const n of nodes) d = Math.min(d, Math.hypot(x - n.x, z - n.z) - n.r);
    for (const [a, b] of links) {
      const A = nodes[a], B = nodes[b], dx = B.x - A.x, dz = B.z - A.z, t = clamp(((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz), 0, 1);
      d = Math.min(d, Math.hypot(x - A.x - dx * t, z - A.z - dz * t) - path);
    }
    return d; // negative = on land
  };
}
/** level = { nodes, links, fixed:[{prop,x,z,s,a,r}] }, theme = { ground:[4], water:[3], tall, low, small, grass:[..] }, props = { name: () => parts } */
export function buildWorld(level, theme, props, seed = 1) {
  const g = new T.Group(), sd = distanceField(level.nodes, level.links), R = seeded(seed * 977 + 13), own = [];
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const n of level.nodes) { x0 = Math.min(x0, n.x - n.r); x1 = Math.max(x1, n.x + n.r); z0 = Math.min(z0, n.z - n.r); z1 = Math.max(z1, n.z + n.r); }
  x0 -= 12; x1 += 12; z0 -= 12; z1 += 12;
  const st = 0.85, nx = Math.ceil((x1 - x0) / st), nz = Math.ceil((z1 - z0) / st), pos = [], col = [], idx = [], D = [], c = new T.Color(), cc = theme.ground.map((k) => new T.Color(k));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * st, z = z0 + j * st, s = sd(x, z) + noise(x * 0.35, z * 0.35) * 0.9 - 0.9;
    D.push(s); pos.push(x, s < 0 ? noise(x * 0.22, z * 0.22) * 0.05 : -Math.min(9, s * s * 0.35 + s * 0.9), z);
    const n = noise(x * 0.13 + 9, z * 0.13) + noise(x * 0.5, z * 0.5) * 0.35;
    c.copy(cc[0]).lerp(cc[1], clamp(Math.round((n + 0.5) * 3) / 3, 0, 1));
    if (s > -0.9) c.lerp(cc[2], clamp((s + 0.9) / 1.3, 0, 1));
    if (s > 0.8) c.lerp(cc[3], clamp((s - 0.8) / 2, 0, 1));
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; if (Math.min(D[a], D[a + 1], D[b], D[b + 1]) < 5) idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const land = new T.Mesh(geo, shared('land')); land.receiveShadow = true; g.add(land);
  // Shore distance baked to a texture: the water shader draws foam that hugs the coast.
  const N = 192, buf = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = x0 + ((i + 0.5) / N) * (x1 - x0), z = z0 + ((j + 0.5) / N) * (z1 - z0); buf[j * N + i] = clamp((sd(x, z) + noise(x * 0.35, z * 0.35) * 0.9) * 20, 0, 255); }
  const tex = new T.DataTexture(buf, N, N, T.RedFormat); tex.magFilter = tex.minFilter = T.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true; own.push(tex);
  const C = (k) => ({ value: new T.Color(k) });
  const water = new T.ShaderMaterial({
    uniforms: { t: time, s: { value: tex }, b: { value: new T.Vector4(x0, z0, x1 - x0, z1 - z0) }, c1: C(theme.water[0]), c2: C(theme.water[1]), c3: C(theme.water[2]), fc: C(theme.sky), fn: { value: theme.fog[0] }, ff: { value: theme.fog[1] } },
    vertexShader: 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 v=viewMatrix*p;d=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader: `uniform float t,fn,ff;uniform sampler2D s;uniform vec4 b;uniform vec3 c1,c2,c3,fc;varying vec3 w;varying float d;${GLSL_NOISE}
void main(){vec2 u=(w.xz-b.xy)/b.zw;float e=12.7;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)e=texture2D(s,u).r*12.75;
float a=vn(w.xz*.28+vec2(t*.25,t*.12))+.5*vn(w.xz*.7-vec2(t*.3,0.));vec3 c=mix(c1,c2,smoothstep(.55,.6,a)*.5+smoothstep(9.,1.,e)*.6);
float f=sin(e*2.6-t*1.4+vn(w.xz*.9)*2.6);c=mix(c,c3,step(.82-smoothstep(4.5,0.,e)*.5,f)*step(e,4.5)*.75);
c=mix(c,c3,step(.62,vn(w.xz*1.6+t*.4)*vn(w.xz*1.1-t*.3))*.6);c=mix(c,fc,smoothstep(fn,ff,d));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  own.push(water);
  const sea = new T.Mesh(new T.PlaneGeometry(520, 520), water); sea.rotation.x = -Math.PI / 2; sea.position.set((x0 + x1) / 2, -1.05, (z0 + z1) / 2); g.add(sea);
  // Props ring the shore. The camera side gets low props only, so nothing hides the player.
  const B = {}, used = [], solids = [], put = (k, x, z, s, a) => (B[k] ??= []).push([x, z, s, a]);
  const fixed = level.fixed || [], near = (x, z, d) => fixed.some((f) => Math.hypot(f.x - x, f.z - z) < (f.r || 1.5) + d);
  for (let k = 0; k < (x1 - x0) * (z1 - z0) * 0.3; k++) {
    const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0), s = sd(x, z);
    if (s > 0.35 && s < 3.4) {
      if (near(x, z, 1) || used.some((o) => Math.hypot(o[0] - x, o[1] - z) < 2)) continue;
      used.push([x, z]);
      const front = sd(x, z - 3.5) < 0 || sd(x - 2.5, z - 3) < 0 || sd(x + 2.5, z - 3) < 0, l = front ? theme.low : theme.tall;
      put(l[(R() * l.length) | 0], x, z, 0.75 + R() * 0.6, R() * 6.28);
    } else if (s < -1 && R() < 0.15 && !near(x, z, 0)) put(theme.small[(R() * theme.small.length) | 0], x, z, 0.6 + R() * 0.6, R() * 6.28);
  }
  for (const f of fixed) { put(f.prop, f.x, f.z, f.s || 1, f.a || 0); if (f.r) solids.push(f); }
  const M = new T.Matrix4(), Q = new T.Quaternion(), U = new T.Vector3(0, 1, 0);
  const place = (im, i, x, y, z, s, a) => im.setMatrixAt(i, M.compose(new T.Vector3(x, y, z), Q.setFromAxisAngle(U, a), new T.Vector3(s, s, s)));
  for (const k in B) {
    if (!props[k]) throw new Error(`Theme uses unknown prop "${k}"`);
    const ge = merge(props[k]()), big = !theme.small.includes(k);
    for (const m of [shared(), big && outlineMaterial()].filter(Boolean)) {
      const im = new T.InstancedMesh(ge, m, B[k].length);
      B[k].forEach(([x, z, s, a], i) => place(im, i, x, sd(x, z) > 0.6 ? -0.45 : 0, z, s, a));
      im.castShadow = big && m === shared(); im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); own.push(im);
    }
  }
  if (theme.grass) {
    const n = theme.grassCount || 1500, im = new T.InstancedMesh(merge([0, 1, 2].map((i) => [G.tri([[-0.05, 0, 0], [0.05, 0, 0], [0.1 * (i - 1), 0.42 + 0.1 * i, 0.07]]), theme.grass[i % theme.grass.length], [(i - 1) * 0.09, 0, (i % 2) * 0.07], [0, i * 1.1, 0]])), shared('sway'), n);
    let k = 0;
    for (let t = 0; t < n * 14 && k < n; t++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (sd(x, z) < 0.4 && noise(x * 0.16 + 4, z * 0.16) > -0.1) place(im, k++, x, -0.02, z, 0.6 + R() * 0.8, R() * 6.28); }
    im.count = k; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); own.push(im);
  }
  return {
    group: g, sd, solids, nodes: level.nodes, links: level.links,
    /** Keep a body on land, or inside an arena circle. Slides along the edge instead of sticking to it. */
    confine(o, radius, arena) {
      const f = arena ? (x, z) => Math.hypot(x - arena.x, z - arena.z) - arena.r : sd;
      const d = f(o.x, o.z) + radius + 0.5;
      if (d > 0) { const e = 0.2, gx = f(o.x + e, o.z) - f(o.x - e, o.z), gz = f(o.x, o.z + e) - f(o.x, o.z - e), l = Math.hypot(gx, gz) || 1; o.x -= (gx / l) * d; o.z -= (gz / l) * d; }
      for (const s of solids) { const dx = o.x - s.x, dz = o.z - s.z, l = Math.hypot(dx, dz), r = s.r + radius; if (l < r && l > 0.001) { o.x = s.x + (dx / l) * r; o.z = s.z + (dz / l) * r; } }
    },
    dispose() { free(g); own.forEach((q) => q.dispose()); },
  };
}
export { build };
