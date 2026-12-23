// SOUND. Everything is synthesised, so there are no files to load. Starts on the first user gesture.
let ctx, music, effects, noiseBuffer, next = 0, beat = 0, motif = [0, 2, 3, 1, 4, 2, 1, 0];
export const volume = { music: 0.6, effects: 0.8 };
export const mood = { root: 220, scale: [0, 2, 5, 7, 9], beat: 0.27, tension: 0 }; // tension: 0 calm, 1 fight, 2 boss
export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  ctx = new C();
  const out = ctx.createDynamicsCompressor(); // stops loud layers from clipping
  out.connect(ctx.destination);
  music = ctx.createGain(); effects = ctx.createGain(); music.connect(out); effects.connect(out); applyVolume();
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  next = ctx.currentTime + 0.1;
  setInterval(sequence, 60);
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
}
export function applyVolume() { if (ctx) { music.gain.value = volume.music * 0.42; effects.gain.value = volume.effects * 0.6; } }
function tone(f, t, d, type, g, to, out = effects, attack = 0.004) {
  const o = ctx.createOscillator(), v = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + attack); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(v).connect(out); o.start(t); o.stop(t + d + 0.02);
}
function hiss(t, d, g, f, q = 1, type = 'bandpass', to, out = effects) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain();
  s.buffer = noiseBuffer; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t);
  if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(b).connect(v).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + d);
}
const SFX = {
  swing: (t) => hiss(t, 0.16, 0.5, 700, 1.2, 'bandpass', 2200),
  hit: (t) => { hiss(t, 0.09, 0.8, 1800, 0.8); tone(170, t, 0.12, 'triangle', 0.7, 60); },
  crit: (t) => { SFX.hit(t); tone(900, t, 0.22, 'square', 0.12, 1500); },
  dash: (t) => hiss(t, 0.22, 0.45, 2400, 0.7, 'bandpass', 500),
  perfect: (t) => { tone(660, t, 0.5, 'sine', 0.4, 1320); tone(990, t + 0.05, 0.6, 'triangle', 0.25); },
  hurt: (t) => { tone(220, t, 0.25, 'sawtooth', 0.4, 70); hiss(t, 0.15, 0.5, 500); },
  kill: (t) => { hiss(t, 0.35, 0.55, 900, 0.6, 'lowpass', 90); tone(320, t, 0.3, 'triangle', 0.4, 80); },
  boom: (t) => { hiss(t, 0.7, 1.1, 500, 0.5, 'lowpass', 50); tone(95, t, 0.6, 'sine', 1.1, 30); },
  shoot: (t) => tone(520, t, 0.16, 'triangle', 0.25, 220),
  cast: (t) => { hiss(t, 0.5, 0.6, 900, 0.7, 'bandpass', 250); tone(300, t, 0.4, 'sine', 0.3, 700); },
  ui: (t) => tone(740, t, 0.07, 'triangle', 0.25),
  ok: (t) => { tone(520, t, 0.1, 'triangle', 0.3); tone(780, t + 0.07, 0.16, 'triangle', 0.3); },
  win: (t) => [392, 494, 587, 784, 988].forEach((f, i) => tone(f, t + i * 0.09, 0.55, 'triangle', 0.33)),
  warn: (t) => tone(196, t, 0.9, 'sine', 0.4, 180),
};
const last = {};
export function sfx(name) {
  if (!SFX[name]) throw new Error('Unknown sound: ' + name);
  if (ctx?.state !== 'running') return;
  const t = ctx.currentTime;
  if (last[name] && t - last[name] < 0.035) return; // ten hits in one frame should be one sound
  last[name] = t; SFX[name](t);
}
function sequence() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime - 0.5) next = ctx.currentTime;
  while (next < ctx.currentTime + 0.2) {
    const b = mood.tension ? Math.min(mood.beat, 0.2) : mood.beat, n = mood.scale.length, t = next, s = beat % 32;
    const f = (d) => mood.root * 2 ** ((mood.scale[((d % n) + n) % n] + 12 * Math.floor(d / n)) / 12);
    if (beat % 64 === 0) motif = motif.map((m) => (Math.random() < 0.4 ? (Math.random() * 6) | 0 : m)); // mutate, keep the shape
    if (s % 16 === 0) for (const k of [0, 2]) { const r = [0, 3, 1, 2][(beat >> 4) % 4]; tone(f(r + k) / 2, t, b * 17, 'sine', 0.2, 0, music, b * 4); tone((f(r + k) / 2) * 1.004, t, b * 17, 'triangle', 0.07, 0, music, b * 5); }
    if ((s % 2 === 0 && Math.random() < 0.62) || s % 8 === 0) { const g = f(motif[(s >> 1) % 8] + (s > 15 ? 2 : 0)); tone(g, t, 1.1, 'triangle', 0.24, 0, music); tone(g * 2, t, 0.35, 'sine', 0.07, 0, music); }
    if (mood.tension) {
      if ([0, 3, 6, 8, 11, 14].includes(s % 16)) { tone(s % 8 === 0 ? 85 : 120, t, 0.28, 'sine', s % 8 === 0 ? 0.95 : 0.5, 42, music); hiss(t, 0.06, 0.25, 350, 1, 'lowpass', 0, music); }
      if (s % 4 === 2) hiss(t, 0.05, 0.16, 5000, 1, 'highpass', 0, music);
      if (s % 4 === 0) tone(f(motif[(s >> 2) % 8] % 3) / 4, t, b * 3, 'sawtooth', mood.tension > 1 ? 0.2 : 0.13, 0, music);
    }
    beat++; next += b;
  }
}
