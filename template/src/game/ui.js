// INTERFACE. The only file allowed to touch the DOM.
import { TEXT } from './content.js';
import { CONFIG } from './config.js';
import { applyVolume, sfx, volume } from '../engine/audio.js';
import { Dialogue, portrait } from '../engine/dialogue.js';
import { hero, keeper } from './actors.js';

const $ = (id) => document.getElementById(id);
export class Ui {
  constructor(stage, saves, options) {
    this.stage = stage; this.saves = saves; this.options = options; this.last = {};
    const lang = (new URLSearchParams(location.search).get('lang') || navigator.language || 'vi').startsWith('vi') ? 'vi' : 'en';
    this.text = TEXT[lang]; document.documentElement.lang = lang;
    this.dialogue = new Dialogue($('talk'), { keeper: { name: this.text.cast.keeper, portrait: portrait(stage, keeper()) }, hero: { name: this.text.cast.hero, portrait: portrait(stage, hero()) } });
    $('title').querySelector('h1').textContent = CONFIG.title;
    $('menu').onclick = () => this.pause(); $('talkHint').onclick = () => this.game.input.press('interact');
  }
  title() {
    this.game.mode = 'title'; $('title').hidden = false; $('hud').hidden = true; $('panel').hidden = true;
    const s = this.saves.read(), list = [];
    if (s && s.step > 0 && s.step < 4) list.push([this.text.resume, () => this.begin(s)]);
    list.push([this.text.start, () => this.begin(null)]);
    $('titleMenu').replaceChildren(...list.map(([l, f], i) => this.#btn(l, f, !i)));
  }
  begin(s) { $('title').hidden = true; $('panel').hidden = true; $('hud').hidden = false; this.game.start(s); this.persist(); }
  persist() { this.saves.write(this.game.save); }
  #btn(label, fn, primary) { const b = document.createElement('button'); b.className = 'btn' + (primary ? ' p' : ''); b.textContent = label; b.onclick = () => { sfx('ok'); fn(); }; return b; }
  #sheet(title, body, ...nodes) { const p = $('panel'), s = document.createElement('div'); s.className = 'sheet'; const h = document.createElement('h2'); h.textContent = title; s.append(h); if (body) { const t = document.createElement('p'); t.textContent = body; s.append(t); } s.append(...nodes); p.replaceChildren(s); p.hidden = false; s.querySelector('button')?.focus({ preventScroll: true }); return s; }
  #row(label, ...nodes) { const r = document.createElement('div'); r.className = 'row'; if (label) { const s = document.createElement('span'); s.textContent = label; r.append(s); } r.append(...nodes); return r; }
  talk() {
    const g = this.game, t = this.text, go = () => { g.save.step = 1; g.mode = 'play'; this.persist(); };
    g.mode = 'talk'; g.input.reset();
    const lines = t.intro.map((l) => [...l]);
    lines.at(-1)[2] = [[t.accept, go], [t.ask, () => this.dialogue.say(t.answer, go)]];
    this.dialogue.say(lines);
  }
  upgrades() {
    const box = document.createElement('div'); box.className = 'cards';
    this.text.upgrades.forEach(([n, d], i) => { const b = document.createElement('button'), h = document.createElement('b'), s = document.createElement('span'); h.textContent = n; s.textContent = d; b.append(h, s); b.dataset.pick = i; b.onclick = () => { sfx('win'); $('panel').hidden = true; this.game.upgrade(i); }; box.append(b); });
    this.#sheet(this.text.pick, '', box);
  }
  pause() {
    const g = this.game, t = this.text, o = this.options;
    if (g.mode === 'pause') { $('panel').hidden = true; g.mode = 'play'; return; }
    if (g.mode !== 'play') return;
    g.mode = 'pause'; g.input.reset();
    const slider = (k) => { const i = document.createElement('input'); Object.assign(i, { type: 'range', min: 0, max: 1, step: 0.05, value: volume[k] }); i.setAttribute('aria-label', t[k]); i.oninput = () => { volume[k] = +i.value; applyVolume(); }; return i; };
    const pickOne = (list, cur, set) => list.map((l, i) => this.#btn(l, () => { set(i); this.saveOptions(); g.mode = 'play'; this.pause(); }, i === cur));
    this.#sheet(t.pause, this.stage.touch ? '' : t.keys, this.#row(t.music, slider('music')), this.#row(t.effects, slider('effects')),
      this.#row(t.graphics, ...pickOne(t.quality, this.stage.quality, (i) => { this.stage.auto = false; o.quality = i; this.stage.setQuality(i); })),
      this.#row(t.difficulty, ...pickOne(t.levels, o.difficulty, (i) => (o.difficulty = i))),
      this.#row(t.shake, ...pickOne([t.off, t.on], o.shake, (i) => { o.shake = i; g.rig.shakeScale = i; })),
      this.#row('', this.#btn(t.back, () => this.pause(), true), this.#btn(t.quit, () => { this.persist(); this.title(); }), this.#btn(t.full, () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())));
  }
  saveOptions() { try { localStorage.setItem(CONFIG.saveKey + '-options', JSON.stringify({ ...this.options, volume })); } catch { /* storage blocked */ } }
  dead() { this.#sheet(this.text.dead, this.text.deadHint, this.#row('', this.#btn(this.text.retry, () => this.begin(this.game.save), true), this.#btn(this.text.quit, () => this.title()))); }
  win() { this.saves.clear(); this.#sheet(this.text.win, this.text.winHint, this.#row('', this.#btn(this.text.again, () => this.begin(null), true), this.#btn(this.text.quit, () => this.title()))); }
  banner(s) { const b = $('banner'); b.textContent = s; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }
  #set(k, v, fn) { if (this.last[k] !== v) { this.last[k] = v; fn(v); } } // write to the DOM only on change
  step(dt) {
    this.dialogue.step(dt); this.#set('talking', this.dialogue.open, (v) => { $('actions').hidden = v; });
    const g = this.game; if (g.mode === 'title') return;
    const p = g.p, s = g.save, o = g.goal(), b = g.boss;
    this.#set('hp', Math.round((p.hp / s.maxHp) * 200), (v) => ($('hp').style.transform = `scaleX(${Math.max(0, v / 200)})`));
    this.#set('hpt', `${Math.ceil(p.hp)} / ${s.maxHp}`, (v) => ($('hpText').textContent = v));
    this.#set('goal', this.text.goals[Math.min(s.step, 4)], (v) => ($('goal').textContent = v));
    this.#set('boss', !!b, (v) => { $('boss').hidden = !v; $('boss').querySelector('b').textContent = this.text.boss; });
    if (b) this.#set('bhp', Math.round((b.hp / b.max) * 300), (v) => ($('bossHp').style.transform = `scaleX(${Math.max(0, v / 300)})`));
    this.#set('combo', p.hits > 2 ? '×' + p.hits : '', (v) => ($('combo').textContent = v));
    this.#set('hint', g.nearNpc && s.step === 0 && g.mode === 'play', (v) => { $('talkHint').hidden = !v; $('talkHint').textContent = this.text.talk + (this.stage.touch ? '' : ' (E)'); });
    const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz), q = g.rig.basis();
    this.#set('dist', d > 9 && !g.arena && s.step < 4 ? Math.round(d) + ' m' : '', (v) => { $('compass').hidden = !v; $('compass').querySelector('span').textContent = v; });
    this.#set('needle', Math.round((Math.atan2(dx * q.rx + dz * q.rz, dx * q.fx + dz * q.fz) * 180) / Math.PI / 4) * 4, (v) => ($('compass').firstElementChild.style.transform = `rotate(${v}deg)`));
    for (const [a, v, max] of [['skill1', p.cd1, 5], ['skill2', p.cd2, 8], ['dash', p.dashCd, 0.7]]) this.#set('cd' + a, Math.round((v / (max * (a === 'dash' ? 1 : s.haste))) * 50) * 2, (n) => document.querySelector(`[data-a=${a}]`).style.setProperty('--cd', n + '%'));
  }
}
