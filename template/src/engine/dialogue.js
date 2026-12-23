// DIALOGUE. Typewriter text, choices, and portraits photographed from the real 3D models.
import * as T from 'three';
import { sfx } from './audio.js';
import { free } from './model.js';

/** Render a rig's head to a canvas once, at start-up. No drawn art, and it always matches the model. */
export function portrait(stage, rig, size = 220) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 20), key = new T.DirectionalLight(0xffffff, 2.4);
  key.position.set(-2, 3, 4); scene.add(new T.HemisphereLight(0xffffff, 0x8888aa, 1.8), key, rig.root);
  scene.environment = stage.scene.environment;
  rig.root.rotation.y = 0.3; cam.position.set(0, 1.62, 2.9); cam.lookAt(0, 1.52, 0);
  const rt = new T.WebGLRenderTarget(size, size, { samples: 4, colorSpace: T.SRGBColorSpace }), r = stage.renderer, buf = new Uint8Array(size * size * 4);
  const alpha = r.getClearAlpha(); r.setClearAlpha(0); r.setRenderTarget(rt); r.clear(); r.render(scene, cam);
  r.readRenderTargetPixels(rt, 0, 0, size, size, buf); r.setRenderTarget(null); r.setClearAlpha(alpha);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'), img = x.createImageData(size, size);
  for (let y = 0; y < size; y++) img.data.set(buf.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
  x.putImageData(img, 0, 0); rt.dispose(); free(rig.root);
  return c;
}
export class Dialogue {
  constructor(el, cast) {
    this.el = el; this.cast = cast; this.open = false;
    this.q = (s) => el.querySelector(s);
    el.addEventListener('click', (e) => { if (!e.target.closest('button')) this.next(); });
  }
  /** lines: [who, text, choices?] where choices = [[label, fn], ...]. */
  say(lines, done) { this.lines = lines; this.i = -1; this.done = done; this.open = true; this.el.hidden = false; this.next(); }
  next() {
    if (!this.open) return;
    const cur = this.lines[this.i];
    if (cur && this.n < cur[1].length) { this.n = cur[1].length; this.q('p').textContent = cur[1]; return; } // first tap finishes the line
    if (cur?.[2]) return; // a choice must be picked
    if (++this.i >= this.lines.length) return this.close(this.done);
    const [who, , choices] = this.lines[this.i], c = this.cast[who];
    this.n = 0; this.q('p').textContent = ''; this.q('b').textContent = c.name;
    this.q('.face').replaceChildren(...(c.portrait ? [c.portrait] : []));
    this.q('.choices').replaceChildren(...(choices || []).map(([label, fn]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { sfx('ok'); this.close(fn); }; return b; }));
    this.q('.more').hidden = !!choices; sfx('ui');
  }
  close(fn) { this.open = false; this.el.hidden = true; fn?.(); }
  step(dt) {
    if (!this.open) return;
    const text = this.lines[this.i][1];
    if (this.n < text.length) { this.n = Math.min(text.length, this.n + dt * 46); this.q('p').textContent = text.slice(0, this.n | 0); }
  }
}
