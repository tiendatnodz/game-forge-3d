import { setStyle } from './engine/styles.js';
import { Stage } from './engine/stage.js';
import { Vfx } from './engine/vfx.js';
import { CameraRig } from './engine/camera.js';
import { Input } from './engine/input.js';
import { saver } from './engine/save.js';
import { unlock, volume } from './engine/audio.js';
import { CONFIG, TEST } from './game/config.js';
import { Ui } from './game/ui.js';
import { Game } from './game/game.js';

const $ = (id) => document.getElementById(id), errors = [];
addEventListener('error', (e) => errors.push(String(e.error?.stack || e.message)));
addEventListener('unhandledrejection', (e) => errors.push('Promise: ' + String(e.reason?.stack || e.reason)));

const touch = matchMedia('(pointer:coarse)').matches, app = $('app');
app.classList.toggle('touch', touch);
setStyle(CONFIG.style); // must run before any material exists
const options = { difficulty: 1, shake: 1, quality: null };
try { const o = JSON.parse(localStorage.getItem(CONFIG.saveKey + '-options') || '{}'); Object.assign(volume, o.volume); delete o.volume; Object.assign(options, o); } catch { /* first run or storage blocked */ }

const stage = new Stage($('view'), app, { touch, quality: CONFIG.quality ?? options.quality, forceLandscape: CONFIG.forceLandscape });
const vfx = new Vfx(stage, $('numbers')), rig = new CameraRig(stage, CONFIG.camera);
rig.shakeScale = options.shake; stage.eyes = !!rig.r.eyes; // effects around a first-person camera must not blind the player
const input = new Input(stage, {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  attack: ['KeyJ'], dash: ['Space', 'ShiftLeft'], skill1: ['KeyK', 'Digit1'], skill2: ['KeyL', 'Digit2'], interact: ['KeyE', 'Enter'], pause: ['Escape', 'KeyP'],
}, { stickZone: $('stick'), buttons: Object.fromEntries([...document.querySelectorAll('[data-a]')].map((b) => [b.dataset.a, b])), mouse: { 0: 'attack', 2: 'dash' } });
// v1 -> v2 added upgrades. Old saves keep their progress.
const saves = saver(CONFIG.saveKey, CONFIG.saveVersion, { 1: (d) => ({ upgrades: [], power: 1, haste: 1, ...d }) });
const ui = new Ui(stage, saves, options), game = new Game({ stage, vfx, rig, input, ui, options });
ui.game = game;
input.mouseLook = (x, y) => game.mode === 'play' && rig.look(x, y);
input.onpress = (a) => { if (a === 'pause') ui.pause(); else if (ui.dialogue.open && ['interact', 'attack', 'dash'].includes(a)) ui.dialogue.next(); };

let leftFull = false; // respect a player who pressed Esc to leave full screen
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) leftFull = true; setTimeout(() => stage.resize(), 60); });
function gesture() {
  unlock();
  const e = document.documentElement, ask = e.requestFullscreen || e.webkitRequestFullscreen;
  if (!TEST && !leftFull && !document.fullscreenElement && ask) Promise.resolve(ask.call(e, { navigationUI: 'hide' })).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  if (rig.r.orbit && !touch && game.mode === 'play' && document.pointerLockElement !== stage.canvas) Promise.resolve(stage.canvas.requestPointerLock?.()).catch(() => {});
}
for (const v of ['click', 'touchend', 'keydown']) addEventListener(v, gesture, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { input.reset(); if (game.mode === 'play') { ui.persist(); ui.pause(); } } });

const STEP = 1 / 60;
let last = performance.now(), acc = 0, held = false;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.min((now - last) / 1000, TEST ? 0.35 : 0.1); last = now; if (!held) acc += raw;
  while (acc >= STEP) { acc -= STEP; input.step(STEP); game.step(STEP); }
  ui.step(raw); stage.render(raw, game.p);
}
ui.title(); game.step(STEP); vfx.warm(game.p.x, game.p.z);
requestAnimationFrame((t) => { last = t; frame(t); });

/* TEST CONTRACT. state() is read-only. Everything in debug counts as a cheat and is reported by the play-tester. */
let cheats = 0;
const cheat = (fn) => (...a) => { cheats++; return fn(...a); };
window.__GAME__ = {
  build: typeof __BUILD__ === 'undefined' ? 'dev' : __BUILD__, errors,
  state() {
    const p = game.p, i = stage.renderer.info, r = (v) => Math.round(v * 100) / 100;
    return { mode: game.mode, t: r(game.t), frames: stage.frames, step: game.save.step, player: { x: r(p.x), z: r(p.z), hp: r(p.hp), maxHp: game.save.maxHp, state: p.state, facing: r(p.a), dashCd: r(p.dashCd), cd1: r(p.cd1), cd2: r(p.cd2), hits: p.hits },
      foes: game.foes.map((f) => ({ kind: f.kind, x: r(f.x), z: r(f.z), hp: r(f.hp), max: r(f.max), state: f.state, r: f.r })), warnings: vfx.warn.length, boss: game.boss && { hp: r(game.boss.hp), max: game.boss.max, phase: game.boss.phase },
      goal: game.goal(), arena: !!game.arena, talk: ui.dialogue.open, upgrades: [...game.save.upgrades], basis: rig.basis(), stuck: false, cheats, fps: Math.round(stage.fps), quality: stage.quality, rotated: !!stage.rot,
      gpu: { geometries: i.memory.geometries, textures: i.memory.textures, calls: i.render.calls, triangles: i.render.triangles, programs: i.programs?.length } };
  },
  /** For pictures only: full quality, and time stands still so the moment is not missed. Returns the previous level. */
  view(level, hold = false) { held = hold; const q = stage.quality; stage.auto = false; stage.setQuality(level); return q; },
  debug: { teleport: cheat((x, z) => Object.assign(game.p, { x, z })), god: cheat((on) => (game.god = on)), checkpoint: cheat((step) => { game.save.step = step; ui.begin(game.save); }), power: cheat((k) => (game.save.power = k)) },
};
