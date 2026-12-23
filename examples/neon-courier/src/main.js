import * as T from 'three';
import { setStyle } from './engine/styles.js';
import { Stage } from './engine/stage.js';
import { Vfx } from './engine/vfx.js';
import { CameraRig } from './engine/camera.js';
import { Input } from './engine/input.js';
import { saver } from './engine/save.js';
import { build, free, group, G } from './engine/model.js';
import { buildWorld } from './engine/world.js';
import { angDiff, clamp, dist, rnd } from './engine/util.js';
import { mood, sfx, unlock } from './engine/audio.js';
import { QUALITY, SAVE, TEST } from './game/config.js';
import { HUNTER, LOOK, PACKET, PROPS, RUNNER, SECTORS } from './game/content.js';

const $ = (i) => document.getElementById(i), touch = matchMedia('(pointer:coarse)').matches, errors = [];
addEventListener('error', (e) => errors.push(e.message));
$('app').classList.toggle('touch', touch); setStyle('neon');
const stage = new Stage($('view'), $('app'), { touch, quality: QUALITY }), vfx = new Vfx(stage, $('numbers')), rig = new CameraRig(stage, 'topdown'), saves = saver(SAVE, 1, {});
const input = new Input(stage, { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], pulse: ['KeyJ'], dash: ['Space'], pause: ['Escape'] }, { stickZone: $('stick'), buttons: { pulse: $('pulse'), dash: $('dash') }, mouse: { 0: 'pulse', 2: 'dash' } });
stage.theme(LOOK);
const ship = build(RUNNER), root = new T.Group(); root.add(ship); stage.scene.add(root);
const needle = build([[G.cone(0.2, 0.6, 4), '#ffd23c', [0, 0, 2], [1.57, 0.78, 0], 1, 1]], { outline: false, shadow: false }); stage.scene.add(needle); // points to the nearest goal that is off screen
let mode = 'title', sector = 0, t = 0, clock = 0, best = saves.read(), world, parts = [], bars = [], hunters = [], packets = [], gate, stop = 0;
const p = { x: 0, z: 0, vx: 0, vz: 0, a: Math.PI, hp: 4, inv: 0, pulse: 0, dash: 0, dashT: 0 };

function load(i) {
  for (const o of parts) free(o); if (world) { world.group.removeFromParent(); world.dispose(); } vfx.clear();
  const s = SECTORS[i]; sector = i; parts = [];
  const add = (o, x, y, z) => { o.position.set(x, y, z); stage.scene.add(o); parts.push(o); return o; };
  world = buildWorld({ ...s, fixed: [] }, LOOK, PROPS, 31 + i); stage.scene.add(world.group);
  packets = s.packets.map(([x, z]) => ({ x, z, m: add(build(PACKET, { outline: false }), x, 1, z) }));
  bars = s.sweep.map(([x, z], k) => ({ x, z, a: k * 1.3, dir: k % 2 ? -1 : 1, m: add(group([0, 0, 0], build([[G.cyl(0.3, 0.45, 1, 8), '#7a4454', [0, 0.5, 0]], [G.box(0.16, 0.16, 5), '#ff4a35', [0, 0.7, 2.7], [0, 0, 0], 1, 1]])), x, 0, z) }));
  hunters = s.hunt.map(([x, z], k) => ({ x, z, hx: x, hz: z, a: k * 2, stun: 0, alert: 0, m: add(build(HUNTER), x, 0, z) }));
  gate = add(build([[G.torus(1.7, 0.13, 6.3, 6), '#b8ff3c', [0, 1.8, 0], [0, 0, 0], 1, 1], [G.box(0.5, 0.6, 0.5), '#3f5a70', [-1.7, 0.3, 0]], [G.box(0.5, 0.6, 0.5), '#3f5a70', [1.7, 0.3, 0]]]), s.gate[0], 0, s.gate[1]);
  Object.assign(p, { x: 0, z: 2, vx: 0, vz: 0, a: Math.PI, hp: 4, inv: 1, pulse: 0, dash: 0, dashT: 0 }); rig.snap(); mood.tension = i ? 1 : 0;
}
function screen(h, body, ...buttons) { $('screen').hidden = !h; if (!h) return; $('screen').children[0].textContent = h; $('screen').children[1].textContent = body; $('row').replaceChildren(...buttons.map(([l, f]) => { const b = document.createElement('button'); b.textContent = l; b.onclick = () => { sfx('ok'); f(); }; return b; })); $('row').firstChild?.focus({ preventScroll: true }); }
const go = (i, time) => { clock = time; load(i); mode = 'play'; $('hud').hidden = false; screen(); vfx.text(0, 2, -1, SECTORS[i].name, '#b8ff3c', 1.3); };
function title() { mode = 'title'; $('hud').hidden = true; load(best?.sector || 0); screen('Signal Courier', 'You are the last light in a network that went dark.\nNo weapon. Only speed, and one pulse.' + (touch ? '' : '\nWASD to move, J to pulse, Space to dash.'), ...(best?.sector ? [['Continue', () => go(best.sector, best.clock)]] : []), ['Launch', () => go(0, 0)]); }
function pause() { if (mode === 'play') { mode = 'pause'; input.reset(); screen('Paused', SECTORS[sector].brief, ['Resume', pause], ['Quit', title]); } else if (mode === 'pause') { mode = 'play'; screen(); } }
function hurt(x, z) { if (p.inv > 0 || p.dashT > 0) return; p.hp--; p.inv = 1.3; const l = Math.hypot(p.x - x, p.z - z) || 1; p.vx = ((p.x - x) / l) * 13; p.vz = ((p.z - z) / l) * 13; stop = 0.07; rig.shake(0.5); stage.punch(1, '#ff2a1a', 0.5); vfx.burst(p.x, 0.6, p.z, 20, ['#ff4a35', '#fff'], 7); sfx('hurt'); if (p.hp <= 0) { mode = 'dead'; vfx.spawn('nova', p.x, 0.5, p.z, { size: 5, a: '#ff4a35', b: '#ffd23c' }); screen('Signal lost', 'Red bars turn steadily: follow behind them. Hunters are blind from the back. You can dash through both.', ['Try again', () => go(sector, clock)], ['Quit', title]); } }
function step(dt) {
  if (mode === 'pause') return;
  t += dt;
  packets.forEach((k, i) => { k.m.rotation.y = t * 2 + i; k.m.position.set(k.x, 1 + Math.sin(t * 3 + i) * 0.2, k.z); });
  if (mode === 'title') { rig.step(dt, p); root.position.set(p.x, 0, p.z); root.rotation.y = p.a; vfx.step(dt); return; }
  if (mode !== 'play') { vfx.step(dt); return; }
  if (stop > 0) { stop -= dt; dt *= 0.05; }
  clock += dt; for (const k of ['inv', 'pulse', 'dash', 'dashT']) p[k] = Math.max(0, p[k] - dt);
  const l = Math.hypot(input.dir.x, input.dir.y);
  if (l > 0.1) p.a += clamp(angDiff(Math.atan2(input.dir.x, input.dir.y), p.a), -16 * dt, 16 * dt);
  const f = Math.exp(-6 * dt), sp = 9.5; p.vx = p.vx * f + input.dir.x * sp * (1 - f); p.vz = p.vz * f + input.dir.y * sp * (1 - f);
  if (!p.dash && input.take('dash')) { p.dash = 1.1; p.dashT = 0.24; p.vx = Math.sin(p.a) * 24; p.vz = Math.cos(p.a) * 24; sfx('dash'); }
  if (!p.pulse && input.take('pulse')) { p.pulse = 3.5; vfx.spawn('nova', p.x, 0.3, p.z, { size: 6, from: 0.1, dur: 0.5, a: '#4a9a2a', b: '#d8ff8a' }); vfx.spawn('rune', p.x, 0.1, p.z, { size: 6, from: 0.3, dur: 0.5, a: '#5fae2a', b: '#d8ff8a' }); rig.shake(0.25); sfx('cast'); for (const h of hunters) if (dist(h, p) < 6) { h.stun = 2.6; h.alert = 0; vfx.burst(h.x, 1, h.z, 14, ['#b8ff3c', '#fff'], 5); } for (const k of packets) if (dist(k, p) < 6) k.slow = 2; }
  p.x += p.vx * dt; p.z += p.vz * dt; world.confine(p, 0.45);
  if (Math.random() < 0.5) vfx.burst(p.x - Math.sin(p.a) * 0.6, 0.4, p.z - Math.cos(p.a) * 0.6, 1, p.dashT ? '#ff7a3c' : '#b8ff3c', 0.5, { gravity: 0, up: 0, size: p.dashT ? 0.35 : 0.15 });
  for (const b of bars) { b.a += b.dir * (0.85 + sector * 0.15) * dt; b.m.rotation.y = b.a; const dx = p.x - b.x, dz = p.z - b.z, along = dx * Math.sin(b.a) + dz * Math.cos(b.a), side = Math.abs(dx * Math.cos(b.a) - dz * Math.sin(b.a)); if ((along > 0 && along < 5.3 && side < 0.42) || Math.hypot(dx, dz) < 0.75) hurt(b.x, b.z); }
  for (const h of hunters) {
    const d = dist(h, p), to = Math.atan2(p.x - h.x, p.z - h.z), sees = d < 9 && Math.abs(angDiff(to, h.a)) < 0.75; h.stun = Math.max(0, h.stun - dt);
    if (!h.stun) { if (sees && !h.alert) { sfx('warn'); vfx.text(h.x, 2.4, h.z, '!', '#ff4a35', 1.8); } h.alert = sees ? 1.6 : Math.max(0, h.alert - dt); if (h.alert) { h.a += clamp(angDiff(to, h.a), -3 * dt, 3 * dt); const v = 4.9; h.x += Math.sin(h.a) * v * dt; h.z += Math.cos(h.a) * v * dt; } else { const q = Math.hypot(h.hx - h.x, h.hz - h.z); if (q > 0.5) { h.a += clamp(angDiff(Math.atan2(h.hx - h.x, h.hz - h.z), h.a), -2 * dt, 2 * dt); h.x += Math.sin(h.a) * 2.5 * dt; h.z += Math.cos(h.a) * 2.5 * dt; } else h.a += 0.75 * dt; } world.confine(h, 0.5); if (d < 1) hurt(h.x, h.z); }
    h.m.position.set(h.x, h.stun ? -0.3 : Math.sin(t * 4) * 0.1, h.z); h.m.rotation.set(0, h.a, h.stun ? 0.5 : 0);
  }
  for (const k of [...packets]) { const d = dist(k, p); k.slow = Math.max(0, (k.slow || 0) - dt); if (SECTORS[sector].flee && d < 5 && d > 0.1) { const v = k.slow ? 1 : 5; k.x += ((k.x - p.x) / d) * v * dt; k.z += ((k.z - p.z) / d) * v * dt; world.confine(k, 1); } if (d < 1.3) { packets.splice(packets.indexOf(k), 1); k.m.visible = false; vfx.spawn('beam', k.x, 0, k.z, { size: 0.5, height: 6, dur: 0.5, a: '#c98a1a', b: '#fff3b0' }); vfx.burst(k.x, 1, k.z, 18, ['#ffd23c', '#fff'], 6); sfx('perfect'); } }
  gate.scale.setScalar(packets.length ? 0.75 : 1 + Math.sin(t * 5) * 0.05); gate.rotation.y = packets.length ? 0 : Math.sin(t) * 0.4;
  if (!packets.length && dist({ x: gate.position.x, z: gate.position.z }, p) < 1.9) { sfx('win'); if (sector === SECTORS.length - 1) { best = null; saves.clear(); mode = 'win'; screen('Connected', `The whole network lit up again after ${Math.round(clock)} seconds.\nSomeone at the other end just answered: "I can hear you."`, ['Run again', () => go(0, 0)]); } else { best = { sector: sector + 1, clock }; saves.write(best); go(sector + 1, clock); } }
  root.position.set(p.x, 0.1 + Math.sin(t * 5) * 0.05, p.z); root.rotation.y = p.a; ship.rotation.z = clamp(angDiff(Math.atan2(p.vx, p.vz), p.a), -0.5, 0.5); root.visible = !(p.inv > 0 && Math.sin(t * 45) > 0.3);
  const aim = packets.length ? packets.reduce((a, b) => (dist(a, p) < dist(b, p) ? a : b)) : { x: gate.position.x, z: gate.position.z };
  needle.visible = dist(aim, p) > 5; needle.position.set(p.x, 0.5, p.z); needle.rotation.y = Math.atan2(aim.x - p.x, aim.z - p.z);
  vfx.step(dt); rig.step(dt, p);
}
let shown = '';
function hud() { const k = [sector, packets.length, p.hp, Math.floor(clock), !!p.pulse, !!p.dash].join(); if (k === shown) return; shown = k; $('goal').textContent = packets.length ? `${SECTORS[sector].name}: ${packets.length} packets left` : 'Reach the lit gate!'; $('time').textContent = `${Math.floor(clock)} s`; $('life').innerHTML = [0, 1, 2, 3].map((i) => `<i class="${i < p.hp ? '' : 'off'}"></i>`).join(''); $('pulse').classList.toggle('wait', !!p.pulse); $('dash').classList.toggle('wait', !!p.dash); }
input.onpress = (a) => a === 'pause' && pause(); $('menu').onclick = pause; let left = false;
document.addEventListener('fullscreenchange', () => { left ||= !document.fullscreenElement; setTimeout(() => stage.resize(), 60); });
for (const v of ['click', 'touchend', 'keydown']) addEventListener(v, () => { unlock(); if (!TEST && !left && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); }, { passive: true });
document.addEventListener('visibilitychange', () => document.hidden && mode === 'play' && pause());
title(); step(1 / 60); vfx.warm(p.x, p.z);
let last = performance.now(), acc = 0, held = false; const S = 1 / 60;
requestAnimationFrame(function frame(n) { requestAnimationFrame(frame); const d = Math.max(0, Math.min((n - last) / 1000, TEST ? 0.35 : 0.1)); last = n; for (acc += held ? 0 : d; acc >= S; acc -= S) { input.step(S); step(S); } hud(); stage.render(d, p); });
let cheats = 0; const r2 = (v) => Math.round(v * 100) / 100;
window.__GAME__ = { build: __BUILD__, errors, view(q, h = false) { held = h; const o = stage.quality; stage.auto = false; stage.setQuality(q); return o; },
  state() { const i = stage.renderer.info; return { mode, t: r2(t), frames: stage.frames, step: sector, cheats, rotated: !!stage.rot, basis: rig.basis(), player: { x: r2(p.x), z: r2(p.z), hp: p.hp, pulse: r2(p.pulse), dash: r2(p.dash) }, packets: packets.map((k) => ({ x: r2(k.x), z: r2(k.z) })), gate: { x: gate.position.x, z: gate.position.z }, nodes: SECTORS[sector].nodes, links: SECTORS[sector].links, bars: bars.map((b) => ({ x: b.x, z: b.z, a: r2(b.a), dir: b.dir })), foes: hunters.map((h) => ({ x: r2(h.x), z: r2(h.z), hp: 1, stun: r2(h.stun), alert: r2(h.alert) })), gpu: { geometries: i.memory.geometries, calls: i.render.calls, triangles: i.render.triangles } }; },
  debug: { skip() { cheats++; go((sector + 1) % 3, clock); } } };
