// ART DIRECTION LIVES HERE. One entry per visual style; the rest of the engine reads from it.
// To create a new look, copy an entry and tune it. Never scatter colours and light values around game code.
import * as T from 'three';
import { GLSL_NOISE } from './util.js';

export const time = { value: 0 };

export const STYLES = {
  // Ink outline, banded light. Comic / anime look.
  toon: { base: 'toon', bands: [95, 150, 215, 255], outline: 0.032, ink: '#0d1026', rim: 0.38, flat: false,
    sun: 2.4, hemi: 1.5, bloom: [0.38, 0.5, 1.02], sat: 1.14, contrast: 0.28, vignette: 0.28, tint: [0.86, 0.9, 1.2] },
  // Faceted geometry, no outline, soft light.
  lowpoly: { base: 'standard', rough: 0.95, outline: 0, rim: 0, flat: true,
    sun: 3.4, hemi: 1.8, bloom: [0.22, 0.5, 1.05], sat: 1.1, contrast: 0.18, vignette: 0.2, tint: [0.92, 0.94, 1.12] },
  // Rounded, matte, warm. Looks like modelling clay.
  clay: { base: 'standard', rough: 0.72, outline: 0, rim: 0.2, flat: false, smooth: true, chalk: 0.2, grain: 0.14,
    sun: 2.5, hemi: 1.9, bloom: [0.15, 0.6, 1.05], sat: 1.0, contrast: 0.12, vignette: 0.22, tint: [1.0, 0.95, 1.02] },
  // Rendered at a small height and enlarged without smoothing.
  pixel: { base: 'toon', bands: [80, 140, 200, 255], outline: 0.045, ink: '#14101f', rim: 0.2, flat: true, pixelHeight: 240, levels: 22,
    sun: 2.5, hemi: 1.6, bloom: [0.2, 0.3, 1.05], sat: 1.22, contrast: 0.3, vignette: 0.2, tint: [0.86, 0.9, 1.18] },
  // Dark surfaces, emissive edges, strong bloom.
  neon: { base: 'standard', rough: 0.4, outline: 0.026, ink: '#2be4ff', rim: 0.9, rimColor: '#ff3fb4', flat: false, darken: 0.42, glow: 1.5, grid: '#2be4ff',
    sun: 1.1, hemi: 0.9, bloom: [0.7, 0.6, 0.85], sat: 1.25, contrast: 0.32, vignette: 0.45, tint: [0.8, 0.85, 1.35] },
  // Physically based light with an environment map. Needs richer models to look good.
  realistic: { base: 'standard', rough: 0.62, outline: 0, rim: 0, flat: false, env: 0.28, aces: true, grain: 0.22, deep: 0.62,
    sun: 2.9, hemi: 0.45, bloom: [0.2, 0.7, 1.0], sat: 1.12, contrast: 0.34, vignette: 0.32, tint: [1, 1, 1] },
};

export let style = STYLES.toon;
export let styleName = 'toon';
const cache = new Map();
export function setStyle(name) {
  if (!STYLES[name]) throw new Error(`Unknown style "${name}". Known: ${Object.keys(STYLES).join(', ')}`);
  style = STYLES[name];
  styleName = name;
  cache.clear();
}

function gradient(bands) {
  const t = new T.DataTexture(new Uint8Array(bands), bands.length, 1, T.RedFormat);
  t.minFilter = t.magFilter = T.NearestFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * Surface material driven by vertex colours. kind: '' | 'land' | 'sway'.
 * Each call returns a new material so one enemy can flash without its siblings.
 * Per-material uniforms: userData.u.flash (0..1) and userData.u.tint (Color).
 */
export function surface(kind = '') {
  const s = style;
  const m = s.base === 'toon'
    ? new T.MeshToonMaterial({ vertexColors: true, gradientMap: (surface.grad ??= {})[styleName] ??= gradient(s.bands) })
    : new T.MeshStandardMaterial({ vertexColors: true, roughness: s.rough, metalness: 0.02, flatShading: s.flat });
  const u = (m.userData.u = { flash: { value: 0 }, tint: { value: new T.Color(1, 1, 1) } });
  const rim = new T.Color(s.rimColor || '#fff4ff');
  const f = (n) => n.toFixed(4);
  m.customProgramCacheKey = () => `forge-${styleName}-${kind}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uFlash: u.flash, uTint: u.tint, uTime: time });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glow;varying float vGlow;varying vec3 vWp;uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vGlow=glow;vec4 wq=vec4(transformed,1.);
#ifdef USE_INSTANCING
wq=instanceMatrix*wq;
#endif
${kind === 'sway' ? 'transformed.xz+=vec2(sin(uTime*1.7+wq.x*.6+wq.z*.4),cos(uTime*1.3+wq.x*.5))*.09*max(0.,position.y);' : ''}
vWp=(modelMatrix*wq).xyz;`);
    // Clay has no hard edges: shade with the smoothed normal instead of the face normal.
    if (s.smooth && !kind) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 sn;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(sn+normal*.15);');
    const land = `float br=vn(vWp.xz*1.7)*.5+vn(vWp.xz*5.)*.3+vn(vWp.xz*13.)*.2;diffuseColor.rgb*=.86+br*.28;`;
    const grain = `diffuseColor.rgb*=1.-${f(s.grain || 0)}*vn(vWp.xz*9.+vWp.y*7.);`;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;varying vec3 vWp;uniform float uFlash,uTime;uniform vec3 uTint;\n' + GLSL_NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${kind === 'land' ? land : s.grain ? grain : ''}diffuseColor.rgb*=${f((s.darken || 1) * (s.deep || 1))};${s.chalk ? `diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.86,.8),${f(s.chalk)});` : ''}`)
      .replace('#include <opaque_fragment>', `
float rimv=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
${kind === 'land' || !s.rim ? '' : `outgoingLight+=mix(diffuseColor.rgb,vec3(1.),${s.rimColor ? '.7' : '0.'})*vec3(${f(rim.r)},${f(rim.g)},${f(rim.b)})*smoothstep(.6,.74,rimv)*${f(s.rim)};`}
float lum=dot(outgoingLight,vec3(.3,.6,.1));
outgoingLight=mix(outgoingLight*vec3(${s.tint.map(f).join(',')}),outgoingLight,smoothstep(.02,.42,lum));
outgoingLight=mix(outgoingLight*uTint,vColor.rgb*${f(1.6 * (s.glow || 1))}*(1.+.12*sin(uTime*3.+vWp.x+vWp.y*2.)),vGlow);
${kind === 'land' && s.grid ? `vec2 gq=abs(fract(vWp.xz*.5)-.5)/max(fwidth(vWp.xz*.5),vec2(1e-4));outgoingLight+=vec3(${new T.Color(s.grid).toArray().map(f).join(',')})*(1.-min(min(gq.x,gq.y)*.7,1.))*.55;` : ''}
outgoingLight=mix(outgoingLight,vec3(1.5),uFlash);
#include <opaque_fragment>`);
  };
  return m;
}
export const shared = (kind = '') => {
  if (!cache.has(kind)) cache.set(kind, surface(kind));
  return cache.get(kind);
};
/** Inverted hull. Uses the smooth normal attribute "sn" so hard edges do not split. */
export function outlineMaterial() {
  if (!style.outline) return null;
  if (!cache.has('ink')) {
    const m = new T.MeshBasicMaterial({ color: style.ink, side: T.BackSide });
    const w = style.outline.toFixed(4);
    m.customProgramCacheKey = () => 'forge-ink' + w;
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 sn;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed+=sn*${w};`);
    };
    cache.set('ink', m);
  }
  return cache.get('ink');
}
