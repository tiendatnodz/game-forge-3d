// CHARACTERS. Rule: each one must be recognisable from its black silhouette alone.
import * as T from 'three';
import { G, build, group, humanoid } from '../engine/model.js';
import { surface } from '../engine/styles.js';

const eyes = (x, y, z, s = 0.09, c = '#ffe27a') => [-1, 1].flatMap((k) => [[G.sphere(s * 1.35), '#191327', [k * x, y, z - 0.03]], [G.sphere(s), c, [k * x, y, z], [0, 0, 0], 1, 1]]);

export const hero = () => humanoid({
  skin: '#d79a72', cloth: '#2f5d8a', trim: '#f3e7cf', hair: '#5a2b2e', cape: '#e8573a', eyes: '#ff8a2e',
  extra: {
    head: [[-0.24, 0.6, -0.14, -0.55, 0.7], [0.02, 0.72, -0.2, -0.8, 0.05], [0.26, 0.58, -0.16, -0.7, -0.75], [-0.16, 0.56, 0.22, 2.55, -0.4], [0.12, 0.57, 0.23, 2.6, 0.3], [-0.35, 0.2, 0.04, 3.1, 0.1]].map(([x, y, z, a, b]) => [G.cone(0.15, 0.5, 7), '#5a2b2e', [x, y, z], [a, 0, b]]).concat([[G.cone(0.07, 0.24, 7), '#ff8a2e', [0.05, 0.98, -0.42], [-0.9, 0, 0.05], 1, 1]]),
    body: [[G.cyl(0.33, 0.47, 0.22), '#2f5d8a', [0, -0.07, 0]], [G.torus(0.45, 0.022, 6.3, 24), '#e2bf62', [0, -0.17, 0], [1.57, 0, 0]], [G.cyl(0.335, 0.35, 0.09), '#8a3f35', [0, 0.13, 0]], [G.sphere(0.09), '#ffb060', [0, 0.42, 0.24], [0, 0, 0], [1, 1, 0.5], 1]],
  },
  weapon: [[G.cyl(0.045, 0.055, 2, 10), '#7a5238', [0, 0.5, 0]], [G.torus(0.2, 0.035, 4.4, 16), '#e2bf62', [0, 1.6, 0], [0, 0, -0.6]], [G.lathe([[0.05, 0], [0.16, 0.06], [0.18, 0.24], [0.06, 0.36]], 10), '#ff9a3a', [0, 1.42, 0], [0, 0, 0], 1, 1], [G.cone(0.08, 0.3, 6), '#e2bf62', [0, -0.6, 0], [3.14, 0, 0]]],
});
export const keeper = () => humanoid({ skin: '#c98a66', cloth: '#6a4a7a', trim: '#e8d9b8', hair: '#d8d4e2', wide: 1.18, eyes: '#5a4a8a', extra: { head: [[G.sphere(0.2), '#d8d4e2', [0, 0.78, -0.16]], [G.torus(0.17, 0.03), '#e2bf62', [0, 0.68, -0.14], [1.2, 0, 0]]], body: [[G.box(0.5, 0.34, 0.06), '#b04a3a', [0, 0.05, 0.37], [-0.2, 0, 0]]] } });

export const FOES = {
  husk() {
    const m = surface(), b = build([[G.lathe([[0.1, 0], [0.5, 0.2], [0.55, 0.6], [0.36, 1.05], [0.05, 1.3]], 9), '#4a3f6a'], [G.torus(0.44, 0.06), '#7a5fb0', [0, 0.42, 0], [1.57, 0, 0]], [G.cone(0.13, 0.5, 6), '#7a5fb0', [-0.3, 1.18, 0], [0, 0, 0.6]], [G.cone(0.13, 0.5, 6), '#7a5fb0', [0.3, 1.18, 0], [0, 0, -0.6]], ...eyes(0.17, 0.82, 0.38)], { material: m });
    const claw = (s) => group([s * 0.55, 0.55, 0.15], build([[G.sphere(0.15, 10, 8), '#5a4c80'], ...[-1, 0, 1].map((k) => [G.cone(0.04, 0.26, 5), '#e8dcff', [k * 0.08, -0.02, 0.18], [1.5, 0, 0]])], { material: m }));
    const L = claw(-1), R = claw(1), root = new T.Group(); root.add(b, L, R);
    return { root, mat: m, anim(t, e) { const w = e.wind; b.position.y = Math.abs(Math.sin(t * 8)) * 0.12 * (e.moving ? 1 : 0.25); b.rotation.x = -w * 0.35 + (e.state === 'act' ? 0.45 : 0); L.position.z = R.position.z = 0.15 - w * 0.4 + (e.state === 'act' ? 0.7 : 0); } };
  },
  spitter() {
    const m = surface(), b = build([[G.sphere(0.46, 16, 12), '#7a3f6a', [0, 0, 0], [0, 0, 0], [1, 0.85, 1]], [G.cyl(0.2, 0.3, 0.36, 12), '#a8588a', [0, 0, 0.42], [1.57, 0, 0]], [G.sphere(0.15), '#ff7ac8', [0, 0, 0.6], [0, 0, 0], 1, 1], ...eyes(0.24, 0.26, 0.3, 0.07), ...[0, 1, 2, 3, 4].map((i) => [G.cone(0.06, 0.6, 5), '#5a2f52', [Math.sin(i * 1.256) * 0.24, -0.5, Math.cos(i * 1.256) * 0.24], [3.14, 0, 0]])], { material: m });
    const root = new T.Group(); root.add(b);
    return { root, mat: m, anim(t, e) { b.position.y = 1.25 + Math.sin(t * 3) * 0.14; b.scale.setScalar(1 + e.wind * 0.28); b.rotation.x = -e.wind * 0.4; } };
  },
  brute() {
    const m = surface(), b = build([[G.rock(0.95, 1), '#4f5a7a', [0, 1.25, 0], [0.2, 0.3, 0], [1.15, 1, 0.9]], [G.rock(0.42, 0), '#6b789c', [0, 2.1, 0.25]], [G.sphere(0.24), '#ff7ac8', [0, 1.3, 0.75], [0, 0, 0], [1, 1, 0.5], 1], ...eyes(0.15, 2.16, 0.58, 0.07), [G.rock(0.36), '#414a66', [-0.45, 0.35, 0]], [G.rock(0.36), '#414a66', [0.45, 0.35, 0]]], { material: m });
    const arm = (s) => group([s * 1.1, 1.6, 0], build([[G.rock(0.34), '#6b789c'], [G.rock(0.52), '#4f5a7a', [s * 0.1, -0.85, 0.1]]], { material: m }));
    const L = arm(-1), R = arm(1), root = new T.Group(); root.add(b, L, R);
    return { root, mat: m, anim(t, e) { L.rotation.x = R.rotation.x = -e.wind * 2.7 + (e.state === 'act' ? -0.4 : Math.sin(t * 3) * 0.12); b.rotation.z = e.moving ? Math.sin(t * 4) * 0.06 : 0; } };
  },
  snuffer() {
    const m = surface(), robe = '#2c2748', gold = '#e2bf62';
    const b = build([[G.lathe([[1.75, 0], [1.45, 0.5], [1.05, 1.8], [0.85, 2.9], [0.3, 3.3]], 20), robe], ...[0.35, 1.2, 2.1].map((y, i) => [G.torus([1.58, 1.28, 1.02][i], 0.06, 6.3, 28), gold, [0, y, 0], [1.57, 0, 0]]), [G.sphere(0.62, 20, 14), '#d9d0e8', [0, 3.45, 0.18]], [G.cone(0.98, 1.7, 14), '#3a3460', [0, 4.35, -0.05], [-0.1, 0, 0]], [G.torus(0.92, 0.09, 6.3, 26), gold, [0, 3.62, 0], [1.45, 0, 0]], [G.sphere(0.13), '#6a3dff', [0, 5.25, -0.13], [0, 0, 0], 1, 1], ...eyes(0.22, 3.45, 0.75, 0.1, '#ff9ae0'), ...[0, 1, 2, 3, 4, 5].map((i) => [G.box(0.12, 0.5, 0.05), '#ff9ae0', [Math.sin(i * 1.047) * 1.18, 1.6, Math.cos(i * 1.047) * 1.18], [0, i * 1.047, 0], 1, 1])], { material: m });
    const hand = (s) => group([s * 1.9, 2.2, 0.7], build([[G.sphere(0.4, 14, 10), '#d9d0e8'], [G.cyl(0.42, 0.55, 0.35), robe, [0, 0.35, -0.1]], ...[-1, 0, 1].map((k) => [G.cone(0.09, 0.5, 6), '#efe9ff', [k * 0.2, -0.42, 0.12], [2.9, 0, 0]])], { material: m }));
    const L = hand(-1), R = hand(1), root = new T.Group(); root.add(b, L, R);
    return { root, mat: m, anim(t, e) { const w = e.wind, a = e.state === 'act'; b.position.y = 0.2 + Math.sin(t * 1.7) * 0.12; b.rotation.z = Math.sin(t * 1.2) * 0.04; L.position.y = 2.2 + Math.sin(t * 2) * 0.18 + w * 1.9 - (a ? 1.3 : 0); R.position.y = 2.2 + Math.cos(t * 2) * 0.18 + w * 1.9 - (a ? 1.3 : 0); } };
  },
};
