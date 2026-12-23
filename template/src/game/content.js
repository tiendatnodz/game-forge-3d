// CONTENT IS DATA. Levels, enemies, upgrades, dialogue and balance live here, not in the logic.
import { G } from '../engine/model.js';

export const THEME = {
  sky: '#f0a98c', zenith: '#3b3f86', fog: [30, 84], sun: '#ffd2a0', ambient: ['#b9bdf5', '#a86a6a'], stars: 0.6,
  ground: ['#7f9a6b', '#a3a765', '#c9a877', '#5c5470'], water: ['#1d4a6e', '#2f8a94', '#fff0d8'],
  tall: ['pine', 'pine', 'rock', 'post'], low: ['rock', 'bush'], small: ['pebble', 'bush', 'flower'], grass: ['#6f9a5a', '#93b35f', '#c6b35a'], grassCount: 1700,
};
export const LEVEL = {
  nodes: [{ x: 0, z: 0, r: 8 }, { x: 5, z: -23, r: 10, waves: [['husk', 'husk'], ['husk', 'spitter', 'husk']] }, { x: -11, z: -45, r: 10.5, waves: [['spitter', 'spitter', 'husk'], ['brute', 'husk', 'husk']] }, { x: 3, z: -73, r: 14, boss: 'snuffer' }],
  links: [[0, 1], [1, 2], [2, 3]],
  fixed: [{ prop: 'hut', x: -5.4, z: -4.6, r: 1.9, a: 0.5 }, { prop: 'lantern', x: 3.6, z: -4.4, r: 0.4 }, { prop: 'lantern', x: 5, z: -23, r: 0.6, s: 1.5, shrine: 1 }, { prop: 'lantern', x: -11, z: -45, r: 0.6, s: 1.5, shrine: 2 }, { prop: 'lantern', x: 3, z: -73, r: 0.7, s: 1.9, shrine: 3 }],
};
export const PROPS = {
  pine: () => [[G.cyl(0.12, 0.2, 1.1, 8), '#6b4636', [0, 0.5, 0]], [G.cone(1.05, 1.5, 9), '#3f6f58', [0, 1.5, 0]], [G.cone(0.82, 1.3, 9), '#4f8562', [0.04, 2.25, 0]], [G.cone(0.52, 1.1, 9), '#6a9c68', [0, 3, 0.03]]],
  rock: () => [[G.rock(0.7), '#8a8299', [0, 0.35, 0], [0.4, 0.3, 0], [1.2, 0.9, 1]], [G.rock(0.4), '#a59cb0', [0.6, 0.2, 0.3], [0.2, 1, 0]]],
  post: () => [[G.cyl(0.09, 0.12, 1.7, 8), '#6b4636', [0, 0.8, 0], [0, 0, 0.08]], [G.box(0.7, 0.24, 0.07), '#c9a06a', [0.12, 1.4, 0.05], [0, 0.2, -0.06]]],
  bush: () => [[G.rock(0.34, 1), '#5c8a56', [0, 0.22, 0]], [G.rock(0.26, 1), '#77a05c', [0.28, 0.16, 0.1]], [G.sphere(0.05), '#ff9a6a', [0.1, 0.48, 0.15]]],
  pebble: () => [[G.rock(0.15), '#9a92a6', [0, 0.05, 0]], [G.rock(0.1), '#b7afbd', [0.2, 0.04, 0.1]]],
  flower: () => [[G.cyl(0.015, 0.02, 0.3, 5), '#5c8a56', [0, 0.15, 0]], [G.sphere(0.07, 8, 6), '#ffe08a', [0, 0.32, 0]], ...[0, 1, 2, 3, 4].map((i) => [G.sphere(0.06, 8, 6), '#f7a3b8', [Math.cos(i * 1.256) * 0.09, 0.31, Math.sin(i * 1.256) * 0.09], [0, 0, 0], [1, 0.4, 1]])],
  hut: () => [[G.box(2.8, 1.7, 2.4), '#d9b48a', [0, 0.95, 0]], [G.cone(2.5, 1.5, 4), '#a8483a', [0, 2.5, 0], [0, 0.785, 0]], [G.box(0.7, 1.15, 0.12), '#5a3a30', [0, 0.65, 1.22]], [G.box(0.5, 0.5, 0.1), '#ffd98a', [0.92, 1.1, 1.22], [0, 0, 0], 1, 1], [G.box(0.3, 1, 0.3), '#7d7488', [0.8, 3, -0.3]]],
  lantern: () => [[G.cyl(0.16, 0.28, 0.24, 10), '#5b5570', [0, 0.12, 0]], [G.cyl(0.055, 0.07, 1.7, 8), '#4a4560', [0, 0.95, 0]], [G.lathe([[0.1, 0], [0.24, 0.08], [0.27, 0.3], [0.2, 0.5], [0.08, 0.56]], 10), '#e2bf62', [0, 1.75, 0]], [G.cone(0.3, 0.24, 10), '#4a4560', [0, 2.42, 0]]],
};
// hp, speed, damage, radius, attack range, cooldown
export const ENEMIES = {
  husk: { hp: 34, speed: 3.2, damage: 9, r: 0.6, range: 3.4, cd: 1.5 },
  spitter: { hp: 28, speed: 2.7, damage: 8, r: 0.55, range: 8.5, cd: 1.9 },
  brute: { hp: 110, speed: 2.1, damage: 17, r: 0.95, range: 3, cd: 2.1 },
  snuffer: { hp: 620, speed: 2.7, damage: 14, r: 1.6, range: 5, cd: 1.1, boss: true },
};
export const PLAYER = { hp: 100, speed: 6.3, damage: 11, combo: [1, 1.1, 1.8], dash: 0.27, dashCd: 0.7, skill1Cd: 5, skill2Cd: 8 };
export const DIFFICULTY = [{ hp: 0.75, damage: 0.6 }, { hp: 1, damage: 1 }, { hp: 1.3, damage: 1.7 }];
export const FIRE = ['#ff5a1a', '#ffd98a'], SHADE = ['#6a3dff', '#ff9ae0'];

export const TEXT = {
  vi: {
    start: 'Bắt đầu', resume: 'Chơi tiếp', talk: 'Nói chuyện', again: 'Chơi lại', retry: 'Thử lại', pause: 'Tạm dừng', back: 'Tiếp tục', quit: 'Về màn hình chính',
    music: 'Nhạc', effects: 'Âm thanh', graphics: 'Đồ hoạ', difficulty: 'Độ khó', levels: ['Dễ', 'Vừa', 'Khó'], quality: ['Nhẹ', 'Vừa', 'Đẹp'], shake: 'Rung màn hình', on: 'Bật', off: 'Tắt', full: 'Toàn màn hình',
    keys: 'WASD di chuyển, J hoặc chuột đánh, Space lướt, K lốc lửa, L cầu lửa, E tương tác, Esc tạm dừng', pick: 'Chọn một ngọn lửa mang theo', dead: 'Đèn đã tắt', deadHint: 'Vệt đỏ dưới đất báo trước đòn đánh. Lướt xuyên qua đúng lúc sẽ làm thời gian chậm lại.',
    win: 'Hòn đảo sáng trở lại', winHint: 'Cảm ơn bạn đã thắp đủ ba ngọn đèn.', boss: 'Kẻ Dập Lửa', phase: 'Kẻ Dập Lửa nổi giận', lit: 'Ngọn đèn đã sáng', perfect: 'Né chuẩn!',
    goals: ['Nói chuyện với Bà Giữ Đèn', 'Thắp ngọn đèn thứ nhất', 'Thắp ngọn đèn thứ hai', 'Đánh bại Kẻ Dập Lửa', 'Hoàn thành'], cast: { keeper: 'Bà Giữ Đèn', hero: 'Lam' },
    intro: [['keeper', 'Lam, ba ngọn đèn tắt cùng một đêm. Chuyện này chưa từng xảy ra.'], ['hero', 'Có gì đó đang đi dọc hòn đảo và thổi tắt chúng.'], ['keeper', 'Cầm lấy cây sào của ta. Con sẽ đi chứ?']], accept: 'Con đi ngay', ask: 'Nó là thứ gì vậy?', answer: [['keeper', 'Một người giữ đèn cũ. Ông ấy sợ lửa cháy hết, nên muốn dập trước.'], ['hero', 'Vậy con sẽ thắp lại cho ông ấy xem.']],
    upgrades: [['Tim lửa', '+35 máu tối đa, hồi đầy máu'], ['Lưỡi nung', '+30% sát thương'], ['Gió đêm', 'Kỹ năng hồi nhanh hơn 35%']],
  },
  en: {
    start: 'Start', resume: 'Continue', talk: 'Talk', again: 'Play again', retry: 'Try again', pause: 'Paused', back: 'Resume', quit: 'Main menu',
    music: 'Music', effects: 'Sound', graphics: 'Graphics', difficulty: 'Difficulty', levels: ['Easy', 'Normal', 'Hard'], quality: ['Light', 'Medium', 'High'], shake: 'Screen shake', on: 'On', off: 'Off', full: 'Full screen',
    keys: 'WASD to move, J or mouse to attack, Space to dash, K fire spin, L fireball, E to interact, Esc to pause', pick: 'Choose a flame to carry', dead: 'The lamp went out', deadHint: 'Red shapes on the ground show where an attack will land. Dash through at the last moment to slow time.',
    win: 'The island is lit again', winHint: 'Thank you for lighting all three lamps.', boss: 'The Snuffer', phase: 'The Snuffer is furious', lit: 'The lamp is lit', perfect: 'Perfect dodge!',
    goals: ['Talk to the Lamp Keeper', 'Light the first lamp', 'Light the second lamp', 'Defeat the Snuffer', 'Complete'], cast: { keeper: 'Lamp Keeper', hero: 'Lam' },
    intro: [['keeper', 'Lam, three lamps went out in one night. That has never happened.'], ['hero', 'Something is walking the island and blowing them out.'], ['keeper', 'Take my pole. Will you go?']], accept: 'I am going now', ask: 'What is it?', answer: [['keeper', 'A lamp keeper, once. He feared the fire would burn out, so he puts it out first.'], ['hero', 'Then I will light it again and let him see.']],
    upgrades: [['Ember heart', '+35 maximum health, full heal'], ['Tempered edge', '+30% damage'], ['Night wind', 'Skills recharge 35% faster']],
  },
};
