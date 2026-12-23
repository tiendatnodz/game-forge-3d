// YOUR PLAY-TESTER'S BRAIN. Rewrite it for your game. It may only read state() and press real keys.
// It must finish the game the way a person would. window.__GAME__.debug is forbidden here: the report counts every use.

/** Each control must visibly do something. `ready` puts the game in a playable moment first. */
export const controls = [
  { name: 'attack', key: 'KeyJ', works: (a, b) => b.player.state === 'attack' },
  { name: 'dash', key: 'Space', works: (a, b) => b.player.dashCd > a.player.dashCd },
  { name: 'skill 1', key: 'KeyK', works: (a, b) => b.player.cd1 > a.player.cd1 },
  { name: 'skill 2', key: 'KeyL', works: (a, b) => b.player.cd2 > a.player.cd2 },
];
export const start = async (g) => { await g.click('#titleMenu .btn.p'); await g.until((s) => s.mode === 'play', 5); };
export const isWin = (s) => s.mode === 'win';
export const isLose = (s) => s.mode === 'dead';
/** Opens and closes the pause menu. */
export const pause = { key: 'Escape', is: (s) => s.mode === 'pause' };
/** A number that must survive a page reload. */
export const progress = (s) => s.step;
export const resume = async (g) => { await g.click('#titleMenu .btn.p'); await g.until((s) => s.mode === 'play', 5); };
/** Touch: the stick zone, the button to tap, and what must change. */
export const touch = { stick: '#stick', button: '[data-a=attack]', works: (a, b) => b.player.state === 'attack', targets: ['#actions button', '#menu'] };

/** Photograph a skill only after the game confirms that it started. Never guess with a fixed wait. */
async function cast(g, cooldown, name) { if (await g.until((s) => s.player[cooldown] > 0, 0.6)) { await g.wait(0.12); await g.shotOnce(name); } }
async function dialogue(g, s) {
  if (await g.visible('.choices button')) return g.click('.choices button');
  if (s.talk) return g.press('KeyE');
}
/** One decision. Called again and again until the game is won. */
export async function think(g, s, mem) {
  if (s.mode === 'talk') { await g.shotOnce('dialogue'); return dialogue(g, s); }
  if (s.mode === 'choice') { await g.wait(0.5); await g.shotOnce('upgrade'); const n = s.upgrades.length; return g.click(`[data-pick="${n ? 1 : 0}"]`); }
  if (s.mode === 'dead') { await g.shotOnce('defeat'); return g.click('#panel .btn.p'); }
  if (s.mode !== 'play') return g.wait(0.2);
  const p = s.player, live = s.foes.filter((f) => f.state !== 'born');
  if (!s.arena) {
    const d = Math.hypot(s.goal.x - p.x, s.goal.z - p.z);
    if (s.step === 0 && d < 2.2) { await g.stop(); await g.shotOnce('village'); return g.press('KeyE'); }
    return g.steer(s, s.goal.x - p.x, s.goal.z - p.z);
  }
  if (!live.length) return g.stop();
  const f = live.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) - a.r < Math.hypot(b.x - p.x, b.z - p.z) - b.r ? a : b)), dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) - f.r;
  if (s.boss) await g.shotOnce(s.boss.phase > 1 ? 'boss-phase-2' : 'boss'); else await g.shotOnce(`fight-${s.step}`);
  const danger = live.find((o) => o.state === 'wind' && Math.hypot(o.x - p.x, o.z - p.z) < 6);
  if (danger && p.dashCd <= 0) { mem.side = -(mem.side || 1); const l = Math.hypot(dx, dz) || 1; await g.steer(s, (-dz / l) * mem.side, (dx / l) * mem.side); return g.press('Space'); }
  if (d < 3.4 && p.cd1 <= 0) { await g.press('KeyK'); return cast(g, 'cd1', 'skill-1'); }
  if (d < 11 && p.cd2 <= 0) { await g.press('KeyL'); return cast(g, 'cd2', 'skill-2'); }
  if (d > 1.7) return g.steer(s, dx, dz);
  await g.stop(); return g.press('KeyJ');
}
/** Lose on purpose: walk into the fight and do nothing. */
export async function lose(g, s) { return s.mode === 'play' && s.arena ? g.stop() : think(g, s, {}); }
