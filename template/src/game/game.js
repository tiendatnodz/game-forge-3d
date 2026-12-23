// RULES. Runs at a fixed 60 steps per second and never touches the DOM directly (see ui.js).
import * as T from 'three';
import { G, animate, build, free } from '../engine/model.js';
import { TAU, angDiff, clamp, dist, pick, rnd } from '../engine/util.js';
import { buildWorld } from '../engine/world.js';
import { mood, sfx } from '../engine/audio.js';
import { DIFFICULTY, ENEMIES, FIRE, LEVEL, PLAYER, PROPS, SHADE, THEME } from './content.js';
import { FOES, hero, keeper } from './actors.js';

export const fresh = () => ({ step: 0, hp: PLAYER.hp, maxHp: PLAYER.hp, power: 1, haste: 1, upgrades: [], time: 0 });

export class Game {
  constructor({ stage, vfx, rig, input, ui, options }) {
    Object.assign(this, { stage, vfx, rig, input, ui, options });
    this.mode = 'title'; this.t = 0; this.stop = 0; this.slow = 0; this.timers = []; this.foes = []; this.shots = []; this.queue = []; this.save = fresh();
    this.hero = hero(); stage.scene.add(this.hero.root);
    this.lamp = new T.PointLight('#ff9a4a', 13, 10, 1.6); stage.scene.add(this.lamp);
    stage.theme(THEME);
    this.world = buildWorld(LEVEL, THEME, PROPS, 7); stage.scene.add(this.world.group);
    this.npc = keeper(); this.npc.root.position.set(-2.4, 0, -1.6); this.npc.root.rotation.y = 0.5; stage.scene.add(this.npc.root);
    this.flames = LEVEL.fixed.filter((f) => f.shrine).map((f) => { const m = build([[G.sphere(0.2, 12, 10), '#ffb24a', [0, 0, 0], [0, 0, 0], [1, 1.35, 1], 1]], { outline: false, shadow: false }); m.position.set(f.x, 2 * f.s, f.z); m.scale.setScalar(f.s); m.visible = false; stage.scene.add(m); return m; });
    this.wall = new T.Mesh(new T.RingGeometry(0.975, 1, 72).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#a884ff', transparent: true, opacity: 0.6, depthWrite: false })); this.wall.visible = false; stage.scene.add(this.wall);
    this.p = { x: 0, z: 4, y: 0, a: Math.PI, kx: 0, kz: 0 };
    this.place(0);
  }
  /** Reset to a checkpoint. Also the only place that clears fights, so nothing can leak between runs. */
  place(step) {
    for (const f of this.foes) this.#drop(f);
    for (const s of this.shots) this.#dropShot(s);
    this.foes = []; this.shots = []; this.timers = []; this.queue = []; this.vfx.clear(); this.arena = null; this.boss = null; this.waves = []; this.wall.visible = false; mood.tension = 0;
    this.save.step = step;
    this.flames.forEach((m, i) => (m.visible = i < step - 1 || step > 3));
    const n = LEVEL.nodes[clamp(step - 1, 0, 3)], back = step > 1 ? 3.5 : 4;
    Object.assign(this.p, { x: n.x, z: n.z + back, y: 0, a: Math.PI, state: 'move', t: 0, inv: 0.6, hp: this.save.hp, combo: 0, comboT: 0, dashCd: 0, cd1: 0, cd2: 0, kx: 0, kz: 0, vx: 0, vz: 0, hits: 0, hitT: 0 });
    this.stop = this.slow = 0; this.rig.snap(); this.rig.yaw = Math.PI;
  }
  start(save) { this.save = save || fresh(); if (this.save.step > 3) this.save = fresh(); this.save.hp = this.save.maxHp; this.place(this.save.step); this.mode = 'play'; }
  goal() {
    const s = this.save.step;
    if (s === 0) return { step: 0, x: this.npc.root.position.x, z: this.npc.root.position.z };
    const n = LEVEL.nodes[Math.min(s, 3)];
    return { step: s, x: n.x, z: n.z };
  }
  after(t, fn, owner) { this.timers.push({ t, fn, owner }); }
  get nearNpc() { return !this.arena && dist(this.p, this.npc.root.position) < 2.5; }

  step(dt) {
    if (this.mode === 'title') { this.t += dt; this.#pose(dt); return; }
    if (this.mode !== 'play') return;
    let k = 1;
    if (this.stop > 0) { this.stop -= dt; k = 0.04; } else if (this.slow > 0) { this.slow -= dt; k = 0.35; }
    const h = dt * k;
    this.t += h; this.save.time += dt;
    this.#player(h);
    for (const q of [...this.timers]) if ((q.t -= h) <= 0) { q.dead = true; if (!q.owner?.dead) q.fn(); }
    this.timers = this.timers.filter((q) => !q.dead);
    for (const f of [...this.foes]) if (!f.dead) this.#foe(f, h);
    this.foes = this.foes.filter((f) => !f.dead);
    this.#shots(h); this.#fights(h); this.vfx.step(h); this.#pose(h);
  }

  /* ---------- player ---------- */
  #player(dt) {
    const p = this.p, i = this.input, b = this.rig.basis(), mx = i.dir.x * b.rx - i.dir.y * b.fx, mz = i.dir.x * b.rz - i.dir.y * b.fz, len = Math.hypot(mx, mz), ox = p.x, oz = p.z;
    p.t += dt; p.inv = Math.max(0, p.inv - dt); p.comboT = Math.max(0, p.comboT - dt); p.flash = Math.max(0, (p.flash || 0) - dt * 5);
    for (const c of ['dashCd', 'cd1', 'cd2']) p[c] = Math.max(0, p[c] - dt);
    if ((p.hitT -= dt) <= 0) p.hits = 0;
    if (p.kx || p.kz) { p.x += p.kx * dt; p.z += p.kz * dt; const f = Math.exp(-9 * dt); p.kx *= f; p.kz *= f; }
    if (this.rig.r.orbit && p.state === 'move' && this.rig.r.eyes) p.a = this.rig.yaw;
    if (p.state === 'move') {
      if (len > 0.1) { if (!this.rig.r.eyes) p.a += clamp(angDiff(Math.atan2(mx, mz), p.a), -14 * dt, 14 * dt); p.x += mx * PLAYER.speed * dt; p.z += mz * PLAYER.speed * dt; }
      if (i.take('interact') && this.nearNpc && this.save.step === 0) return this.ui.talk();
      if (p.dashCd <= 0 && i.take('dash')) this.#dash(len > 0.1 ? Math.atan2(mx, mz) : p.a);
      else if (p.cd1 <= 0 && i.take('skill1')) this.#spin();
      else if (p.cd2 <= 0 && i.take('skill2')) this.#bolt();
      else if (i.take('attack') || i.held.has('attack')) this.#attack();
    } else if (p.state === 'dash') {
      const s = 17 * (1 - p.t * 1.7); p.x += Math.sin(p.a) * s * dt; p.z += Math.cos(p.a) * s * dt;
      if (Math.random() < 0.6) this.vfx.burst(p.x, 0.7, p.z, 1, '#ff9a4a', 0.6, { gravity: -1, size: 0.26 });
      if (p.t > PLAYER.dash) { p.state = 'move'; p.t = 0; }
    } else if (p.state === 'attack') {
      const f = p.t / p.dur;
      if (f < 0.5) { p.x += Math.sin(p.a) * p.lunge * dt; p.z += Math.cos(p.a) * p.lunge * dt; }
      if (!p.done && f > (p.combo === 3 ? 0.42 : 0.28)) { p.done = true; this.#swing(); }
      if (p.dashCd <= 0 && f > 0.35 && i.take('dash')) this.#dash(len > 0.1 ? Math.atan2(mx, mz) : p.a); // attacks can be cancelled into a dash
      else if (f >= 1) { p.state = 'move'; p.comboT = 0.45; }
    } else if (p.state === 'cast' && p.t > 0.36) p.state = 'move';
    this.world.confine(p, 0.35, this.arena);
    p.vx = (p.x - ox) / Math.max(dt, 1e-3); p.vz = (p.z - oz) / Math.max(dt, 1e-3);
  }
  target(range) { let best = null, d = range; for (const f of this.foes) { const q = dist(f, this.p) - f.r; if (q < d) { d = q; best = f; } } return best; }
  #face(range) { if (this.rig.r.eyes) return; const t = this.target(range); if (t) this.p.a = Math.atan2(t.x - this.p.x, t.z - this.p.z); }
  #attack() {
    const p = this.p; p.combo = p.comboT > 0 ? (p.combo % 3) + 1 : 1; p.state = 'attack'; p.t = 0; p.done = false; p.dur = p.combo === 3 ? 0.42 : 0.27; this.#face(4);
    const t = this.target(4); p.lunge = t ? clamp((dist(t, p) - t.r - 1.1) * 7, 0, 9) : 3; sfx('swing');
  }
  #swing() {
    const p = this.p, c = p.combo, reach = c === 3 ? 3 : 2.5;
    this.vfx.spawn('slash', p.x, 1, p.z, { size: reach + 0.3, dur: 0.24, a: FIRE[0], b: FIRE[1], rot: p.a + Math.PI, flip: c === 2 });
    for (const f of [...this.foes]) if (dist(f, p) - f.r < reach && (Math.abs(angDiff(Math.atan2(f.x - p.x, f.z - p.z), p.a)) < 1.5 || dist(f, p) - f.r < 0.5)) this.hit(f, PLAYER.combo[c - 1], c === 3 ? 11 : 4, c === 3);
    if (c === 3) { const x = p.x + Math.sin(p.a) * 1.9, z = p.z + Math.cos(p.a) * 1.9; this.vfx.impact(x, z, 1.7, FIRE, { light: true }); this.rig.shake(0.22); }
  }
  #dash(a) { const p = this.p; p.a = this.rig.r.eyes ? p.a : a; if (this.rig.r.eyes) { p.kx += Math.sin(a) * 14; p.kz += Math.cos(a) * 14; } p.state = 'dash'; p.t = 0; p.inv = Math.max(p.inv, PLAYER.dash + 0.05); p.dashCd = PLAYER.dashCd; p.perfect = false; sfx('dash'); }
  #cast() { const p = this.p; p.state = 'cast'; p.t = 0; this.vfx.spawn('rune', p.x, 0.08, p.z, { size: 1.8, dur: 0.7, a: FIRE[0], b: FIRE[1] }); sfx('cast'); }
  #spin() {
    const p = this.p; this.#cast(); p.cd1 = PLAYER.skill1Cd * this.save.haste; p.inv = Math.max(p.inv, 0.25);
    this.vfx.spawn('twist', p.x, 0, p.z, { size: 3, from: 0.3, height: 5, dur: 1, a: FIRE[0], b: FIRE[1], follow: () => p });
    for (let i = 0; i < 4; i++) this.after(i * 0.2, () => { this.rig.shake(0.16); for (const f of [...this.foes]) if (dist(f, p) < 3.9 + f.r) this.hit(f, 0.75, i === 3 ? 12 : -4, true); });
  }
  #bolt() { const p = this.p; this.#face(14); this.#cast(); p.cd2 = PLAYER.skill2Cd * this.save.haste; this.shoot(p.x, p.z, p.a, 15, { ally: true, power: 2.6, r: 0.42, life: 1.1, colours: FIRE }); }

  hit(f, mult, knock = 4, heavy = false) {
    if (f.dead || f.state === 'born') return;
    const p = this.p, crit = Math.random() < 0.12 || p.focus > this.t, d = Math.round(PLAYER.damage * this.save.power * mult * rnd(0.92, 1.08) * (crit ? 1.8 : 1)), l = dist(f, p) || 1;
    f.hp -= d; f.flash = 1; p.hits++; p.hitT = 2.2;
    if (!f.def.boss) { f.vx += ((f.x - p.x) / l) * knock; f.vz += ((f.z - p.z) / l) * knock; if (heavy && f.state === 'wind' && f.kind !== 'brute') { f.state = 'recover'; f.t = 0.4; f.wind = 0; this.vfx.cancel(f); } }
    // Weight = hit stop + shake + flash + sparks + sound + number, all on the same frame.
    this.stop = Math.max(this.stop, crit ? 0.075 : heavy ? 0.055 : 0.03); this.rig.shake(crit ? 0.26 : 0.12); if (crit) this.stage.punch(0.5);
    this.vfx.spawn('flash', f.x, f.def.boss ? 2 : 1.1, f.z, { size: crit ? 2.2 : 1.3, dur: 0.18, a: FIRE[0], b: '#fff' });
    this.vfx.burst(f.x, 1.1, f.z, crit ? 14 : 7, ['#ffffff', ...FIRE], crit ? 8 : 5); this.vfx.text(f.x, f.def.boss ? 4.2 : 2, f.z, String(d), crit ? '#ffc35c' : '#fff', crit ? 1.35 : 0.95); sfx(crit ? 'crit' : 'hit');
    if (f.hp <= 0) this.#kill(f);
  }
  hurt(damage, from) {
    const p = this.p;
    if (this.mode !== 'play' || p.state === 'down') return;
    if (p.inv > 0) {
      if (p.state === 'dash' && !p.perfect) { p.perfect = true; this.slow = 0.7; p.focus = this.t + 3; this.vfx.spawn('nova', p.x, 0.9, p.z, { size: 3, from: 0.3, dur: 0.6, a: '#3a7dff', b: '#d8fbff' }); this.vfx.text(p.x, 2.3, p.z, this.ui.text.perfect, '#7ff0e4', 1.2); sfx('perfect'); }
      return;
    }
    if (this.god) return;
    const d = Math.max(1, Math.round(damage * DIFFICULTY[this.options.difficulty].damage * rnd(0.9, 1.1))), l = dist(p, from) || 1;
    p.hp -= d; p.inv = 0.9; p.flash = 1; p.hits = 0; p.kx = ((p.x - from.x) / l) * 7; p.kz = ((p.z - from.z) / l) * 7;
    this.stop = 0.06; this.rig.shake(0.5); this.stage.punch(1, '#ff2a1a', 0.5); this.vfx.burst(p.x, 1, p.z, 12, ['#ff6b5c', '#fff'], 5); this.vfx.text(p.x, 2.1, p.z, '-' + d, '#ff6b5c', 1.15); sfx('hurt');
    if (p.hp <= 0) { p.hp = 0; p.state = 'down'; p.t = 0; this.slow = 1; sfx('kill'); this.after(0.7, () => { this.mode = 'dead'; this.ui.dead(); }); }
  }

  /* ---------- enemies ---------- */
  spawn(kind, x, z) {
    const def = ENEMIES[kind], m = FOES[kind](), k = DIFFICULTY[this.options.difficulty], f = { kind, def, m, x, z, y: 0, a: 0, vx: 0, vz: 0, r: def.r, hp: def.hp * k.hp, max: def.hp * k.hp, state: 'born', t: def.boss ? 1 : 0.5, wind: 0, cd: rnd(0.5, 1.2), flash: 0, n: 0, phase: 1, seed: rnd(9), side: pick([-1, 1]) };
    m.root.position.set(x, 0, z); m.root.scale.setScalar(0.01); this.stage.scene.add(m.root); this.foes.push(f);
    this.vfx.spawn('rune', x, 0.08, z, { size: def.boss ? 4 : 1.5, dur: 0.9, a: SHADE[0], b: SHADE[1] }); this.vfx.burst(x, 0.6, z, 14, ['#5b48a8', '#2a2350'], 4);
    return f;
  }
  #drop(f) { f.dead = true; free(f.m.root); f.m.mat.dispose(); this.vfx.cancel(f); }
  #kill(f) {
    this.#drop(f); this.vfx.burst(f.x, 1, f.z, f.def.boss ? 110 : 24, ['#2a2350', ...SHADE, '#ffc35c'], f.def.boss ? 13 : 6, { up: 4 });
    this.vfx.spawn('nova', f.x, 0.9, f.z, { size: f.def.boss ? 8 : 1.8, from: 0.3, dur: f.def.boss ? 1.2 : 0.4, a: SHADE[0], b: SHADE[1] }); sfx(f.def.boss ? 'boom' : 'kill'); this.stop = 0.07;
    if (f.def.boss) { this.boss = null; this.slow = 1.3; this.rig.shake(1); for (const o of this.foes) if (!o.dead) this.#kill(o); for (const s of this.shots) s.life = 0; }
  }
  #begin(f, time, act) { f.state = 'wind'; f.t = f.t0 = time; f.act = act; f.didHit = false; }
  #foe(f, dt) {
    const p = this.p, d = dist(f, p); f.t -= dt; f.moving = false; f.flash = Math.max(0, f.flash - dt * 7);
    f.x += f.vx * dt; f.z += f.vz * dt; const fr = Math.exp(-7 * dt); f.vx *= fr; f.vz *= fr;
    const turn = (rate) => (f.a += clamp(angDiff(Math.atan2(p.x - f.x, p.z - f.z), f.a), -rate * dt, rate * dt));
    if (f.state === 'born') { const k = clamp(1 - f.t / (f.def.boss ? 1 : 0.5), 0.01, 1); f.m.root.scale.setScalar(k * (1 + Math.sin(k * Math.PI) * 0.2)); f.a = Math.atan2(p.x - f.x, p.z - f.z); if (f.t <= 0) { f.m.root.scale.setScalar(1); f.state = 'chase'; } }
    else if (f.state === 'chase') {
      turn(f.def.boss ? 2.8 : 6); f.cd -= dt;
      const ranged = f.kind === 'spitter', want = ranged ? (d > f.def.range ? 1 : d < f.def.range * 0.5 ? -0.8 : 0) : d - f.r > f.def.range * 0.6 ? 1 : 0, side = ranged ? f.side * 0.5 : 0;
      if (want || side) { f.moving = true; f.x += (Math.sin(f.a) * want + Math.cos(f.a) * side) * f.def.speed * dt; f.z += (Math.cos(f.a) * want - Math.sin(f.a) * side) * f.def.speed * dt; }
      if (f.cd <= 0 && p.state !== 'down') { if (f.def.boss) this.#bossMove(f); else if (d < f.def.range * 1.2 && this.foes.filter((o) => o.state === 'wind').length < 2) this.#foeMove(f); } // never more than two attackers at once
    } else if (f.state === 'wind') { f.wind = 1 - Math.max(0, f.t) / f.t0; if (f.t <= 0) { f.wind = 0; f.state = 'act'; f.t = f.actTime || 0.25; f.act(); } }
    else if (f.state === 'act') { if (f.rush) { f.x += Math.sin(f.a) * f.rush * dt; f.z += Math.cos(f.a) * f.rush * dt; if (!f.didHit && d < f.r + 0.7) { f.didHit = true; this.hurt(f.def.damage, f); } } if (f.t <= 0) { f.rush = 0; f.state = 'recover'; f.t = f.def.boss ? (f.phase > 1 ? 0.45 : 0.85) : 0.7; } }
    else if (f.state === 'recover' && f.t <= 0) { f.state = 'chase'; f.cd = f.def.cd * rnd(0.7, 1.2) * (f.phase > 1 ? 0.5 : 1); }
    for (const o of this.foes) if (o !== f && !o.dead) { const q = dist(o, f), r = (o.r + f.r) * 0.85; if (q < r && q > 0.01 && !f.def.boss) { f.x += ((f.x - o.x) / q) * (r - q) * 0.5; f.z += ((f.z - o.z) / q) * (r - q) * 0.5; } }
    if (f.def.boss && f.hp < f.max * 0.5 && f.phase === 1 && f.state !== 'act') { f.phase = 2; this.ui.banner(this.ui.text.phase); sfx('warn'); this.rig.shake(0.7); this.stage.punch(1, '#6a3dff', 0.6); }
    this.world.confine(f, f.r * 0.6, this.arena);
    if (f.def.boss) { const q = dist(p, f), r = f.r * 0.8 + 0.35; if (q < r && q > 0.001) { p.x = f.x + ((p.x - f.x) / q) * r; p.z = f.z + ((p.z - f.z) / q) * r; } }
    f.m.root.position.set(f.x, 0, f.z); f.m.root.rotation.y = f.a; f.m.mat.userData.u.flash.value = f.flash * (f.def.boss ? 0.22 : 0.7); f.m.anim(this.t + f.seed, f);
  }
  #foeMove(f) {
    const a = f.a, D = f.def.damage;
    if (f.kind === 'husk') { this.vfx.telegraph('line', f.x, f.z, { angle: a, len: 4.2, width: 1.3, dur: 0.6, owner: f }); this.#begin(f, 0.6, () => { f.rush = 15; sfx('swing'); }); }
    if (f.kind === 'spitter') this.#begin(f, 0.7, () => { this.shoot(f.x, f.z, Math.atan2(this.p.x - f.x, this.p.z - f.z), 7.5, { damage: D }); sfx('shoot'); });
    if (f.kind === 'brute') { this.#slam(f, f.x + Math.sin(a) * 2, f.z + Math.cos(a) * 2, 2.9, 1); this.#begin(f, 1, () => {}); }
  }
  #slam(f, x, z, r, dur, mult = 1) { this.vfx.telegraph('circle', x, z, { r, dur, owner: f }, (w) => { this.vfx.impact(x, z, r, SHADE); this.rig.shake(0.35); sfx('boom'); if (w.inside(this.p)) this.hurt(f.def.damage * mult, { x, z }); }); }
  #bossMove(f) {
    const p = this.p, two = f.phase > 1, list = two ? ['slam', 'fan', 'lines', 'ring', 'call'] : ['slam', 'lines', 'fan'], move = list[f.n++ % list.length];
    this.vfx.spawn('rune', f.x, 0.08, f.z, { size: 3.2, dur: 0.9, a: SHADE[0], b: SHADE[1] }); f.actTime = 0.4;
    if (move === 'slam') { for (let i = 0; i < (two ? 3 : 2); i++) this.after(i * 0.55, () => this.#slam(f, p.x, p.z, 3.1, 0.95), f); this.#begin(f, 0.95, () => {}); f.actTime = two ? 1.2 : 0.7; }
    if (move === 'lines') { const n = two ? 5 : 3; for (let i = 0; i < n; i++) { const a = f.a + (i - (n - 1) / 2) * 0.42; this.vfx.telegraph('line', f.x, f.z, { angle: a, len: 13, width: 1.7, dur: 1, owner: f }, (w) => { for (let k = 1; k < 5; k++) this.vfx.spawn('pillar', f.x + Math.sin(a) * k * 2.7, 0, f.z + Math.cos(a) * k * 2.7, { size: 0.8, height: 2.6, dur: 0.5, a: SHADE[0], b: SHADE[1] }); if (w.inside(p, 0.2)) this.hurt(f.def.damage, f); }); } this.#begin(f, 1, () => { sfx('cast'); this.rig.shake(0.4); }); }
    if (move === 'fan') { this.#begin(f, 0.8, () => { for (let k = 0; k < (two ? 3 : 2); k++) this.after(k * 0.4, () => { const b = Math.atan2(p.x - f.x, p.z - f.z); for (let i = -3; i <= 3; i++) this.shoot(f.x, f.z, b + i * 0.2 + (k % 2) * 0.1, 7.5, { damage: f.def.damage * 0.7 }); sfx('shoot'); }, f); }); f.actTime = 1.3; }
    if (move === 'ring') this.#begin(f, 0.9, () => { for (let i = 0; i < 18; i++) this.shoot(f.x, f.z, (i / 18) * TAU, 6, { damage: f.def.damage * 0.7 }); sfx('boom'); });
    if (move === 'call') this.#begin(f, 0.8, () => { if (this.foes.length < 3) for (const s of [-1, 1]) this.spawn('husk', f.x + s * 3, f.z + 2); });
  }

  /* ---------- projectiles ---------- */
  shoot(x, z, a, speed, { ally = false, power = 1, damage = 0, r = 0.26, life = 3, colours = SHADE } = {}) {
    const m = build([[G.sphere(r, 12, 10), colours[1], [0, 0, 0], [0, 0, 0], 1, 1], [G.cone(r * 0.8, r * 3, 10), colours[0], [0, 0, -r * 1.6], [-1.57, 0, 0], 1, 1]], { outline: false, shadow: false });
    m.position.set(x, 1, z); m.rotation.y = a; this.stage.scene.add(m); this.shots.push({ m, x, z, vx: Math.sin(a) * speed, vz: Math.cos(a) * speed, ally, power, damage, r, life, colours });
  }
  #dropShot(s) { free(s.m); }
  #shots(dt) {
    for (const s of this.shots) {
      s.life -= dt; s.x += s.vx * dt; s.z += s.vz * dt; s.m.position.set(s.x, 1, s.z); if (Math.random() < 0.3) this.vfx.burst(s.x, 1, s.z, 1, s.colours, 0.4, { gravity: 0, size: 0.14 });
      if (s.ally) { const f = this.foes.find((q) => !q.dead && dist(q, s) < q.r + s.r + 0.2); if (f) { s.life = 0; this.vfx.impact(s.x, s.z, 2.6, FIRE); this.rig.shake(0.4); sfx('boom'); for (const o of [...this.foes]) if (dist(o, s) < 2.6 + o.r) this.hit(o, s.power, 9, true); } }
      else if (dist(this.p, s) < s.r + 0.34) { if (this.p.inv <= 0) s.life = 0; this.hurt(s.damage, s); }
      if (s.life <= 0) this.#dropShot(s);
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  /* ---------- progress ---------- */
  #fights(dt) {
    const s = this.save.step, n = LEVEL.nodes[s];
    for (const q of [...this.queue]) if ((q.t -= dt) <= 0) { q.dead = true; const f = this.spawn(q.kind, q.x, q.z); if (f.def.boss) this.boss = f; }
    this.queue = this.queue.filter((q) => !q.dead);
    if (!this.arena) {
      if (s >= 1 && s <= 3 && dist(this.p, n) < n.r - 1.8) { this.arena = n; this.waves = n.boss ? [[n.boss]] : n.waves.map((w) => [...w]); mood.tension = n.boss ? 2 : 1; this.wall.visible = true; this.wall.position.set(n.x, 0.12, n.z); this.wall.scale.set(n.r - 0.3, 1, n.r - 0.3); if (n.boss) { this.ui.banner(this.ui.text.boss); sfx('warn'); } this.#wave(); }
      return;
    }
    if (!this.foes.length && !this.queue.length && this.p.state !== 'down') { this.rest = (this.rest || 0) + dt; if (this.rest > 0.7) { this.rest = 0; this.waves.length ? this.#wave() : this.#clear(); } } else this.rest = 0;
  }
  #wave() { const n = this.arena, w = this.waves.shift(); w.forEach((kind, i) => { const a = (i / w.length) * TAU + rnd(0.8), r = w.length === 1 ? 5 : n.r * 0.6; this.queue.push({ t: 0.2 + i * 0.2, kind, x: n.x + Math.sin(a) * r * (w.length === 1 ? 0 : 1), z: n.z + (w.length === 1 ? -r : Math.cos(a) * r) }); }); }
  #clear() {
    const n = this.arena; this.arena = null; this.wall.visible = false; mood.tension = 0; this.save.step++; this.flames[this.save.step - 2].visible = true;
    this.vfx.spawn('beam', n.x, 0, n.z, { size: 1.6, height: 11, dur: 1.4, a: FIRE[0], b: '#fff4c8' }); this.vfx.impact(n.x, n.z, 3.5, FIRE, { light: true }); this.p.hp = Math.min(this.save.maxHp, this.p.hp + this.save.maxHp * 0.3); this.save.hp = this.p.hp; sfx('win'); this.ui.persist();
    if (this.save.step > 3) this.after(1.6, () => { this.mode = 'win'; this.ui.win(); });
    else { this.ui.banner(this.ui.text.lit); this.after(1, () => { this.mode = 'choice'; this.input.reset(); this.ui.upgrades(); }); }
  }
  upgrade(i) { const s = this.save; if (i === 0) { s.maxHp += 35; this.p.hp = s.maxHp; } if (i === 1) s.power *= 1.3; if (i === 2) s.haste *= 0.65; s.upgrades.push(i); s.hp = this.p.hp; this.mode = 'play'; this.ui.persist(); }

  #pose(dt) {
    const p = this.p, r = this.hero, act = { attack: 'attack', dash: 'dash', cast: 'cast', down: 'down' }[p.state] || '';
    r.root.position.set(p.x, 0, p.z); r.root.rotation.y = p.a; r.root.visible = !this.rig.r.eyes && !(p.inv > 0 && p.inv < 0.85 && p.flash <= 0 && p.state === 'move' && this.mode === 'play' && Math.sin(this.t * 50) > 0.3);
    animate(r, this.t, Math.max(dt, 1e-4), { move: this.mode === 'play' ? Math.hypot(p.vx || 0, p.vz || 0) / 6 : 0, act, p: p.state === 'attack' ? p.t / p.dur : 0, combo: p.combo });
    r.mat.userData.u.flash.value = p.flash || 0; animate(this.npc, this.t + 2, Math.max(dt, 1e-4), { move: 0 });
    this.flames.forEach((m, i) => (m.scale.y = 1.5 + Math.sin(this.t * 9 + i) * 0.14)); this.lamp.position.set(p.x, 3, p.z + 0.6);
    this.rig.step(Math.max(dt, 1e-4), this.mode === 'title' ? { x: p.x, z: p.z } : p, this.boss);
  }
}
