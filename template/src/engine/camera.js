// CAMERA RIGS. Same game, different point of view. Movement input is converted with basis().
import * as T from 'three';
import { clamp, damp, rnd } from './util.js';

export const RIGS = {
  iso: { fov: 38, offset: [0, 12.5, 11.5], look: [0, 0.8, 0], follow: 6 },      // action RPG, high three-quarter view
  topdown: { fov: 34, offset: [0, 22, 0.01], look: [0, 0, 0], follow: 7 },      // twin-stick, tactics
  third: { fov: 58, dist: 6.2, height: 1.7, pitch: 0.34, follow: 12, orbit: true }, // behind the character
  first: { fov: 74, height: 1.45, orbit: true, eyes: true },                     // through the character's eyes
  side: { fov: 32, offset: [0, 3.2, 17], look: [0, 1.6, 0], follow: 8 },        // platformer, fighter
};
export class CameraRig {
  constructor(stage, mode) {
    if (!RIGS[mode]) throw new Error(`Unknown camera "${mode}"`);
    this.stage = stage; this.mode = mode; this.r = RIGS[mode];
    this.yaw = Math.PI; this.pitch = this.r.pitch || 0; this.trauma = 0; this.zoom = 1; this.shakeScale = 1;
    this.pos = new T.Vector3(); this.aim = new T.Vector3(); this.first = true;
    stage.camera.fov = this.r.fov; stage.camera.updateProjectionMatrix();
  }
  look(dx, dy) {
    if (!this.r.orbit) return;
    this.yaw -= dx * 0.0032;
    this.pitch = clamp(this.pitch + dy * 0.0026, this.r.eyes ? -1.2 : -0.15, this.r.eyes ? 1.2 : 1.1);
  }
  /** Ground-plane directions for "up" and "right" on the stick. */
  basis() {
    if (!this.r.orbit) return { fx: 0, fz: -1, rx: 1, rz: 0 };
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return { fx: s, fz: c, rx: -c, rz: s };
  }
  shake(v) { this.trauma = Math.min(1, this.trauma + v); }
  snap() { this.first = true; }
  step(dt, target, boss) {
    const cam = this.stage.camera, r = this.r;
    let px, py, pz, lx, ly, lz;
    if (r.eyes) {
      const cp = Math.cos(this.pitch);
      px = target.x; py = r.height + (target.y || 0); pz = target.z;
      lx = px + Math.sin(this.yaw) * cp; ly = py - Math.sin(this.pitch); lz = pz + Math.cos(this.yaw) * cp;
    } else if (r.orbit) {
      const cp = Math.cos(this.pitch) * r.dist * this.zoom;
      lx = target.x; ly = r.height; lz = target.z;
      px = lx - Math.sin(this.yaw) * cp; py = Math.max(0.5, ly + Math.sin(this.pitch) * r.dist * this.zoom); pz = lz - Math.cos(this.yaw) * cp;
    } else {
      const k = boss ? 0.45 : 0, z = this.zoom * (boss ? 1.12 + Math.max(0, Math.hypot(boss.x - target.x, boss.z - target.z) - 5) * 0.035 : 1); // keep both fighters in frame, pull back as they separate
      const cx = target.x + (boss ? (boss.x - target.x) * k : 0), cz = target.z + (boss ? (boss.z - target.z) * k : 0);
      px = cx + r.offset[0] * z; py = r.offset[1] * z; pz = cz + r.offset[2] * z;
      lx = cx + r.look[0]; ly = r.look[1]; lz = cz + r.look[2];
    }
    const rate = r.eyes ? 1e4 : r.follow;
    if (this.first) { this.pos.set(px, py, pz); this.aim.set(lx, ly, lz); this.first = false; }
    for (const [v, x, y, z] of [[this.pos, px, py, pz], [this.aim, lx, ly, lz]]) { v.x = damp(v.x, x, rate, dt); v.y = damp(v.y, y, rate, dt); v.z = damp(v.z, z, rate, dt); }
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const s = this.trauma * this.trauma * 0.5 * this.shakeScale;
    cam.position.set(this.pos.x + rnd(-s, s), this.pos.y + rnd(-s, s), this.pos.z + rnd(-s, s));
    cam.lookAt(this.aim);
  }
}
