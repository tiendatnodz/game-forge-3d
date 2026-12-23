import { G } from '../engine/model.js';
export const LOOK = { sky: '#152034', zenith: '#05070f', fog: [34, 80], sun: '#c8fff0', ambient: ['#5b86a8', '#1c2438'], stars: 1, ground: ['#26374a', '#2d4456', '#3b5a62', '#131a2a'], water: ['#050810', '#0c1a26', '#1d5a5e'], tall: ['mast', 'block'], low: ['block'], small: ['chip'] };
// Every sector adds one rule: 1 sweepers, 2 hunters that wake up on sight, 3 both and moving packets.
export const SECTORS = [
  { name: 'Antenna Field', brief: 'Collect 4 packets, then reach the gate.', nodes: [{ x: 0, z: 0, r: 9 }, { x: 15, z: -9, r: 8 }, { x: 2, z: -22, r: 9 }], links: [[0, 1], [1, 2], [0, 2]], gate: [2, -26], packets: [[-5, -3], [17, -12], [13, -5], [5, -19]], sweep: [[9, -5], [0, -13]], hunt: [] },
  { name: 'Server Yard', brief: 'Hunters only see what is in front of them.', nodes: [{ x: 0, z: 0, r: 7 }, { x: -13, z: -13, r: 9 }, { x: 11, z: -16, r: 9 }, { x: 0, z: -33, r: 9 }], links: [[0, 1], [0, 2], [1, 3], [2, 3]], gate: [0, -37], packets: [[-16, -16], [-9, -9], [14, -19], [8, -12], [3, -30]], sweep: [[-6, -24]], hunt: [[-13, -15], [11, -17]] },
  { name: 'Signal Core', brief: 'These packets run away. Corner them.', nodes: [{ x: 0, z: 0, r: 7 }, { x: 0, z: -21, r: 14 }, { x: 0, z: -44, r: 7 }], links: [[0, 1], [1, 2]], gate: [0, -47], packets: [[-8, -18], [8, -18], [-5, -28], [6, -28], [0, -22]], flee: true, sweep: [[0, -11], [0, -35]], hunt: [[-7, -24], [8, -24]] },
];
export const PROPS = {
  mast: () => [[G.cyl(0.07, 0.16, 4.6, 6), '#51718a', [0, 2.3, 0]], [G.torus(0.6, 0.05), '#51718a', [0, 3.6, 0], [1.2, 0, 0]], [G.sphere(0.13), '#ff7a3c', [0, 4.7, 0], [0, 0, 0], 1, 1]],
  block: () => [[G.box(1.5, 1.2, 1.1), '#33485e', [0, 0.6, 0]], [G.box(0.9, 0.1, 0.05), '#b8ff3c', [0, 0.85, 0.57], [0, 0, 0], 1, 1], [G.box(0.6, 0.5, 0.6), '#3f5a70', [0.2, 1.4, 0]]],
  chip: () => [[G.box(0.4, 0.08, 0.4), '#4a6a7a', [0, 0.04, 0]]],
};
export const RUNNER = [[G.lathe([[0.02, 0], [0.42, 0.1], [0.5, 0.34], [0.2, 0.5], [0, 0.52]], 6), '#f2fbe8', [0, 0.25, 0]], [G.cone(0.24, 0.9, 4), '#b8ff3c', [0, 0.46, 0.5], [1.57, 0.78, 0], 1, 1], [G.box(1.25, 0.08, 0.34), '#5f8a3a', [0, 0.42, -0.3], [0, 0, 0]], [G.sphere(0.13), '#ff7a3c', [0, 0.44, -0.52], [0, 0, 0], 1, 1]];
export const HUNTER = [[G.rock(0.62), '#6a2f3c', [0, 0.9, 0]], [G.box(0.7, 0.13, 0.2), '#ff4a35', [0, 0.95, 0.55], [0, 0, 0], 1, 1], ...[0, 1, 2].map((i) => [G.cone(0.13, 1, 4), '#8a4450', [Math.sin(i * 2.1 + 0.5) * 0.6, 0.6, Math.cos(i * 2.1 + 0.5) * 0.6], [2.6, i * 2.1, 0]])];
export const PACKET = [[G.rock(0.4), '#ffd23c', [0, 0, 0], [0, 0, 0], 1, 1], [G.torus(0.62, 0.04), '#fff3b0', [0, 0, 0], [1.2, 0, 0], 1, 1]];
