// Plays "Signal Courier": plans a route over the islands, waits for sweepers, stuns hunters.
export const controls = [{ name: 'pulse', key: 'KeyJ', works: (a, b) => b.player.pulse > a.player.pulse }, { name: 'dash', key: 'Space', works: (a, b) => b.player.dash > a.player.dash }];
export const start = async (g) => { await g.click('#row button:last-child'); await g.until((s) => s.mode === 'play', 5); };
export const resume = async (g) => { await g.click('#row button:first-child'); await g.until((s) => s.mode === 'play', 5); };
export const isWin = (s) => s.mode === 'win', isLose = (s) => s.mode === 'dead', progress = (s) => s.step;
export const pause = { key: 'Escape', is: (s) => s.mode === 'pause' };
export const touch = { stick: '#stick', button: '#pulse', works: (a, b) => b.player.pulse > a.player.pulse, targets: ['#pulse', '#dash', '#menu'] };
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), home = (s, o) => s.nodes.reduce((m, n, i) => (D(n, o) - n.r < D(s.nodes[m], o) - s.nodes[m].r ? i : m), 0);
function next(s, target) { // next waypoint: the graph of islands and bridges
  const a = home(s, s.player), b = home(s, target); if (a === b) return target;
  const from = { [a]: -1 }, q = [a]; while (q.length) { const c = q.shift(); for (const [i, j] of s.links) for (const [u, v] of [[i, j], [j, i]]) if (u === c && !(v in from)) { from[v] = c; q.push(v); } }
  let c = b; while (from[c] !== a) c = from[c]; const A = s.nodes[a], B = s.nodes[c], l = D(A, B), at = (n) => ({ x: A.x + ((B.x - A.x) * n) / l, z: A.z + ((B.z - A.z) * n) / l }), edge = at(A.r - 1);
  return D(s.player, edge) > 1.6 && D(s.player, B) > D(edge, B) - 0.5 ? edge : B;
}
export async function think(g, s) {
  if (s.mode === 'dead') { await g.shotOnce('defeat'); return g.click('#row button:first-child'); }
  if (s.mode !== 'play') return g.wait(0.2);
  const p = s.player; await g.shotOnce('sector-' + (s.step + 1));
  const f = s.foes.find((h) => !h.stun && D(h, p) < 4.5); if (f && !p.pulse) { await g.press('KeyJ'); return g.shotOnce('pulse-' + (s.step + 1)); }
  const goal = s.packets.length ? s.packets.reduce((a, b) => (D(a, p) < D(b, p) ? a : b)) : s.gate; if (!s.packets.length) await g.shotOnce('gate-' + (s.step + 1));
  const w = next(s, goal); let dx = w.x - p.x, dz = w.z - p.z; const bar = s.bars.find((b) => D(b, p) < 6.6);
  if (bar) { const ang = Math.atan2(p.x - bar.x, p.z - bar.z), gap = (((ang - bar.a) * bar.dir) % 6.283 + 6.283) % 6.283; if (gap < 0.9 && !p.dash) { await g.steer(s, Math.sin(bar.a), Math.cos(bar.a)); await g.steer(s, dx, dz); return g.press('Space'); } if (D(bar, p) < 2.2) { const l = Math.hypot(dx, dz) || 1, sx = (p.x - bar.x) || 1; dx = dx / l + Math.sign(sx) * 1.2; dz = dz / l; } }
  if (s.step === 2 && s.packets.length && D(goal, p) < 5 && !p.pulse) await g.press('KeyJ');
  return g.steer(s, dx, dz);
}
let phase = 0;
export async function lose(g, s) { const b = s.bars[0]; return D(b, s.player) > 2.5 ? g.steer(s, b.x - s.player.x, b.z - s.player.z) : g.stop(); }
