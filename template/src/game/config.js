// The brief decides these values. URL parameters (?style=neon&camera=third) override them for comparison only.
const q = new URLSearchParams(location.search);
export const CONFIG = {
  title: 'The Lamplighter',
  saveKey: 'forge-demo',
  saveVersion: 2,
  style: q.get('style') || 'toon',   // toon | lowpoly | clay | pixel | neon | realistic
  camera: q.get('camera') || 'iso',  // iso | topdown | third | first | side
  forceLandscape: true,
  quality: q.has('q') ? +q.get('q') : null, // null = automatic
};
export const TEST = q.has('test'); // lets the simulation catch up when a software renderer is slow
