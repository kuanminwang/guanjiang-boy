// 地圖圖磚（16×16）與場景物件。用法：npm run art
import { mkdir } from 'node:fs/promises';
import { Pix } from './pixel-canvas.mjs';

const OUT = 'public/assets/map';
await mkdir(OUT, { recursive: true });
const K = '#1c1826';
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// 圖磚順序：0 草 1 草變化 2 小花 3 石板 4 石板變化 5 中央石道 6 高草 7 石板邊緣（下）
// 8 泥土路 9 木地板 10 室內牆 11 灶間地面 12 黑暗 13 沙 14 濕沙 15 海 16 浪邊
const t = new Pix(272, 16);
const G = { a: '#4c9468', b: '#5ba676', d: '#3d7d59' };
const tuft = (x, y) => { t.set(x, y, G.d); t.set(x + 1, y + 1, G.d); t.set(x + 2, y, G.d); t.set(x + 1, y - 1, G.b); };
for (const i of [0, 1, 2]) t.rect(i * 16, 0, 16, 16, G.a);
tuft(3, 4); tuft(10, 11);
tuft(18, 11); tuft(25, 4); tuft(28, 12); tuft(20, 3);
tuft(35, 12);
for (const [x, y, c] of [[36, 4, '#f3e9d2'], [43, 9, '#f0a0a8']]) { t.rect(x, y - 1, 1, 3, c).rect(x - 1, y, 3, 1, c); t.set(x, y, '#f7c948'); t.set(x, y + 2, G.d); }
const slab = (ox, base, hi, lo, cut) => {
  t.rect(ox, 0, 16, 16, base).rect(ox, 7, 16, 1, lo).rect(ox, 15, 16, 1, lo).rect(ox + cut, 0, 1, 7, lo).rect(ox + ((cut + 8) % 16), 8, 1, 7, lo);
  t.rect(ox, 0, 16, 1, hi).rect(ox, 8, 16, 1, hi); t.set(ox + cut, 0, lo); t.set(ox + ((cut + 8) % 16), 8, lo);
};
slab(48, '#b8ab98', '#cabfab', '#94877b', 7);
slab(64, '#b8ab98', '#cabfab', '#94877b', 7);
for (let i = 0; i < 9; i++) t.set(64 + 1 + Math.floor(rnd() * 14), 2 + Math.floor(rnd() * 12), '#a59885');
slab(80, '#c98a72', '#dba58a', '#a4665a', 3);
t.rect(96, 0, 16, 16, G.d);
for (let y = 0; y < 16; y += 8) for (let x = 0; x < 16; x += 8) {
  t.rows(['...b....', '.b.b..b.', '.ba.bab.', '.aabaab.', 'aaabaaba', '.aaaaaa.', '..aaaa..'], { a: '#5fae72', b: '#86cc8a' }, 96 + x, y);
}
slab(112, '#b8ab98', '#cabfab', '#94877b', 7);
t.rect(112, 12, 16, 1, '#d8cdb8').rect(112, 13, 16, 3, '#7d7168');
t.rect(128, 0, 16, 16, '#b08a62');
for (let i = 0; i < 12; i++) t.set(128 + Math.floor(rnd() * 16), Math.floor(rnd() * 16), i % 3 ? '#9a7450' : '#c6a078');
t.rect(144, 0, 16, 16, '#a8764a');
for (let y = 0; y < 16; y += 4) { t.rect(144, y + 3, 16, 1, '#7d5236'); t.rect(144, y, 16, 1, '#bb8856'); t.rect(144 + ((y * 3 + 5) % 16), y, 1, 3, '#7d5236'); }
t.rect(160, 0, 16, 16, '#d9cbaa').rect(160, 0, 16, 1, '#c3b28e');
for (let i = 0; i < 6; i++) t.set(160 + Math.floor(rnd() * 16), Math.floor(rnd() * 16), '#c3b28e');
t.rect(176, 0, 16, 16, '#8a7468').rect(176, 7, 16, 1, '#6d594f').rect(176, 15, 16, 1, '#6d594f').rect(183, 0, 1, 7, '#6d594f').rect(188, 8, 1, 7, '#6d594f').rect(179, 8, 1, 7, '#6d594f');
t.rect(192, 0, 16, 16, '#14111c');
t.rect(208, 0, 16, 16, '#dcc692').rect(224, 0, 16, 16, '#b89e74').rect(240, 0, 16, 16, '#2f6f9c').rect(256, 0, 16, 16, '#b89e74').rect(256, 7, 16, 9, '#2f6f9c').rect(256, 5, 16, 2, '#dff0f0');
for (let i = 0; i < 9; i++) { t.set(208 + Math.floor(rnd() * 16), Math.floor(rnd() * 16), i % 2 ? '#c4ab76' : '#eedcae'); t.set(224 + Math.floor(rnd() * 16), Math.floor(rnd() * 16), '#a08860'); }
for (const [x, y, w] of [[2, 3, 5], [10, 8, 4], [4, 13, 4]]) t.rect(240 + x, y, w, 1, '#5d9cc2');
t.rect(259, 12, 5, 1, '#5d9cc2').rect(260, 4, 4, 1, '#dff0f0').rect(268, 7, 4, 1, '#dff0f0');
await t.save(`${OUT}/tiles.png`);

// 榕樹
const tree = new Pix(40, 48);
tree.rect(17, 34, 7, 12, '#7a5238').rect(17, 34, 2, 12, '#5a3a2c').rect(15, 43, 11, 3, '#5a3a2c').rect(22, 36, 1, 8, '#99704c');
for (const [cx, cy, r] of [[20, 14, 13], [11, 22, 10], [29, 22, 10], [20, 27, 11]]) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    if (x * x + y * y > r * r) continue;
    const light = (-x - y * 1.4) / r + (((x + y) & 1) ? 0.12 : -0.12);
    tree.set(cx + x, cy + y, light > 0.75 ? '#5fae72' : light > -0.35 ? '#3d8a5c' : '#28654c');
  }
}
tree.outline('#173a34'); await tree.save(`${OUT}/tree.png`);

// 紅磚矮牆
const wall = new Pix(16, 24);
wall.rect(0, 0, 16, 24, '#b0503e');
for (let y = 8; y < 24; y += 4) { wall.rect(0, y + 3, 16, 1, '#7d3436'); wall.rect(((y / 4) % 2) * 6 + 3, y, 1, 3, '#7d3436'); wall.rect(0, y, 16, 1, '#c56a4e'); }
wall.rect(0, 0, 16, 7, '#3c8a78').rect(0, 0, 16, 1, '#6fc0a4').rect(0, 6, 16, 1, '#1f5450');
for (let x = 2; x < 16; x += 4) wall.rect(x, 1, 1, 5, '#2a6a60');
await wall.save(`${OUT}/wall.png`);

// 香爐
const b = new Pix(32, 36);
for (const [x, h] of [[12, 9], [16, 12], [20, 8]]) { b.rect(x, 12 - h + 1, 1, h, '#a83c38'); b.set(x, 12 - h, '#ffd75a'); }
b.rect(3, 12, 26, 3, '#f0bd4a').rect(3, 14, 26, 1, '#a8702c').rect(5, 15, 22, 11, '#d09a3a').rect(6, 26, 20, 2, '#a8702c');
b.rect(7, 16, 2, 9, '#f3d27a').rect(24, 15, 3, 11, '#a8702c').rect(12, 18, 8, 5, '#a83c38').rect(13, 19, 6, 3, '#f0bd4a');
b.rect(1, 9, 3, 6, '#d09a3a').rect(28, 9, 3, 6, '#d09a3a').rect(7, 28, 4, 6, '#a8702c').rect(21, 28, 4, 6, '#a8702c');
b.outline(K); await b.save(`${OUT}/burner.png`);

// 燈籠柱
const l = new Pix(16, 40);
l.rect(7, 4, 2, 34, '#6b4232').rect(5, 36, 6, 2, '#4a2c24').rect(4, 3, 8, 2, '#6b4232');
l.rect(3, 8, 10, 10, '#e2453c').rect(2, 10, 12, 6, '#e2453c').rect(6, 8, 4, 10, '#ffb35c').rect(7, 10, 2, 6, '#ffe9a8').rect(5, 6, 6, 2, '#f0bd4a').rect(5, 18, 6, 2, '#f0bd4a').rect(7, 20, 2, 3, '#f0bd4a');
l.outline(K); await l.save(`${OUT}/lantern.png`);

// 廟：燕尾脊、橘瓦、紅柱、門神
const W = 192, T = new Pix(W, 128);
T.rect(16, 66, 160, 54, '#8e2f34').rect(16, 66, 160, 5, '#5c1f2c');
for (let x = 20; x < 172; x += 8) T.rect(x, 74, 1, 40, '#7a2830');
for (const x of [30, 138]) { T.rect(x, 80, 24, 24, '#f0bd4a').rect(x + 2, 82, 20, 20, '#2a6a60'); for (let i = 0; i < 5; i++) T.rect(x + 4 + i * 4, 82, 2, 20, '#6fc0a4'); }
T.rect(72, 74, 48, 46, '#f0bd4a').rect(74, 76, 44, 44, '#3a1822');
for (const x of [75, 97]) { // 門神意象：只用色塊，不指涉特定神像
  T.rect(x, 77, 20, 43, '#b5302f').rect(x + 5, 82, 10, 7, '#f2bd8e').rect(x + 4, 79, 12, 4, '#f0bd4a').rect(x + 6, 85, 2, 1, K).rect(x + 12, 85, 2, 1, K);
  T.rect(x + 3, 89, 14, 16, x === 75 ? '#2f6fd0' : '#2f9468').rect(x + 8, 89, 4, 20, '#f0bd4a').rect(x + 3, 105, 14, 6, '#f6f1e4');
}
for (const x of [18, 60, 124, 166]) T.rect(x, 68, 8, 52, '#d8493c').rect(x, 68, 2, 52, '#ee7a5c').rect(x + 6, 68, 2, 52, '#9c2f34').rect(x - 1, 116, 10, 4, '#b8ab98').rect(x, 72, 8, 2, '#f0bd4a');
T.rect(10, 120, 172, 4, '#cabfab').rect(6, 124, 180, 4, '#94877b').rect(74, 120, 44, 8, '#dccfb9').rect(74, 123, 44, 1, '#94877b').rect(74, 127, 44, 1, '#94877b');
for (let x = 2; x < W - 2; x++) { // 屋瓦：兩端上翹
  const u = Math.abs(x - 95.5) / 94, lift = Math.round(10 * u ** 4);
  const top = Math.round(24 + 0 * u) + (u > 0.72 ? Math.round((u - 0.72) * 110) : 0) - lift, bottom = 66 - lift;
  for (let y = top; y < bottom; y++) T.set(x, y, x % 6 === 0 ? '#a8432e' : x % 6 === 1 ? '#f2935a' : (y - top) % 7 === 6 ? '#c75a38' : '#e0713f');
  T.set(x, bottom, x % 6 < 3 ? '#f0bd4a' : '#3aa679'); T.set(x, bottom + 1, x % 6 < 3 ? '#a8702c' : '#2a6a60'); T.set(x, bottom + 2, K);
}
for (let x = 14; x < W - 14; x++) { // 正脊與燕尾
  const u = Math.abs(x - 95.5) / 81, y = Math.round(20 - 13 * u ** 5);
  T.rect(x, y, 1, 7, x % 8 < 2 ? '#3aa679' : '#2f6fd0').set(x, y, '#f7d45a'); T.set(x, y + 6, '#f0bd4a');
}
T.rect(92, 8, 8, 9, '#f0bd4a').rect(94, 4, 4, 5, '#e2453c').rect(95, 1, 2, 3, '#ffd75a').rect(90, 15, 12, 3, '#d8493c');
for (const [x, d] of [[62, 1], [118, -1]]) T.rect(x, 13, 12, 4, '#3aa679').rect(d > 0 ? x + 10 : x - 2, 9, 4, 5, '#6fc0a4').rect(d > 0 ? x - 2 : x + 11, 10, 3, 4, '#3aa679');
T.rect(78, 60, 36, 12, '#f0bd4a').rect(80, 62, 32, 8, '#26315c').rect(85, 64, 4, 4, '#f7d45a').rect(94, 64, 4, 4, '#f7d45a').rect(103, 64, 4, 4, '#f7d45a');
for (const x of [44, 144]) T.rect(x, 70, 6, 8, '#e2453c').rect(x + 2, 70, 2, 8, '#ffb35c').rect(x + 1, 69, 4, 1, '#f0bd4a').rect(x + 1, 78, 4, 1, '#f0bd4a');
T.outline(K); await T.save(`${OUT}/temple.png`);
console.log('地圖物件完成');

// 序章道具：發亮腳印、三件線索
const prop = async (id, rows, pal, outline = true) => {
  const p = new Pix(18, 18).rows(rows, pal, id.startsWith('item_') ? Math.floor((18 - rows[0].length) / 2) : 1, 17 - rows.length);
  if (outline) p.outline(K);
  await p.save(`${OUT}/${id}.png`);
};
await prop('oil', ['.yy...........', 'yYYy..........', '.yy...........', '.......yy.....', '......yYYy....', '......yYyy....', '.......yy.....', '............y.', '..........yyYy', '...........yy.'], { y: '#d9942e', Y: '#fff2b8' }, false);
await prop('prints', ['.........bb...', '........bBBb..', '........bBBb..', '.........bb...', '...bb....bb...', '..bBBb........', '..bBBb........', '...bb.........', '...bb.........'], { b: '#4a6fa0', B: '#8fb8e0' }, false);
await prop('note', ['.wwwwwwwwww...', '.wkkkkwkkww...', '.wwwwwwwwww...', '.wkkwkkkkww...', '.wwwwwwwwww...', '.wkkkkkwwww...', '.wwwwwwwwDD...', '.wwwwwwwwD....'], { w: '#f3e9d2', k: '#5a4a52', D: '#c3b48f' });

// ── 第一夜：村落與舊學堂 ──
/** 紅磚屋：w×h，roof 為屋頂高度 */
const building = (w, h, roof, { tile = '#8a4a3c', tileHi = '#b56a4e', tileLo = '#6b3530', wall = '#b8604a', wallLo = '#8e4438', door = 22 } = {}) => {
  const p = new Pix(w, h), m = 6;
  p.rect(m, roof - 2, w - m * 2, h - roof - 2, wall);
  for (let y = roof + 3; y < h - 5; y += 4) { p.rect(m, y, w - m * 2, 1, wallLo); for (let x = m + (Math.floor(y / 2) % 6); x < w - m; x += 9) p.rect(x, y - 3, 1, 3, wallLo); }
  p.rect(m, roof - 2, w - m * 2, 3, '#5c2a2c').rect(m - 2, h - 5, w - m * 2 + 4, 4, '#a89a88').rect(m - 2, h - 2, w - m * 2 + 4, 1, '#7d7168');
  for (let x = 1; x < w - 1; x++) {
    const u = Math.abs(x - (w - 1) / 2) / (w / 2), top = Math.round(6 - 5 * u ** 4 + (u > 0.86 ? (u - 0.86) * 60 : 0)), bottom = roof - Math.round(3 * u ** 4);
    for (let y = top; y < bottom; y++) p.set(x, y, y < top + 3 ? '#4a2a2c' : x % 5 === 0 ? tileLo : x % 5 === 1 ? tileHi : tile);
    p.set(x, bottom, x % 5 < 2 ? tileHi : tileLo);
  }
  const dx = Math.round((w - door) / 2), dh = Math.min(30, h - roof - 8);
  p.rect(dx - 2, h - 7 - dh, door + 4, dh + 3, '#d9b36a').rect(dx, h - 5 - dh, door, dh, '#3a2420').rect(dx + 1, h - 4 - dh, door / 2 - 2, dh - 1, '#6b4232').rect(dx + door / 2 + 1, h - 4 - dh, door / 2 - 2, dh - 1, '#6b4232');
  return p;
};
const window4 = (p, x, y, w = 16, h = 13, lit = true) => { p.rect(x, y, w, h, '#5c3a2c').rect(x + 1, y + 1, w - 2, h - 2, lit ? '#f7cf78' : '#2c3154'); for (let i = 3; i < w - 1; i += 4) p.rect(x + i, y + 1, 1, h - 2, '#5c3a2c'); };
{
  const p = building(104, 80, 38);
  window4(p, 16, 50); window4(p, 72, 50);
  for (const x of [38, 63]) p.rect(x, 44, 3, 22, '#d8453f');
  await p.outline(K).save(`${OUT}/house.png`);
}
{
  const p = building(92, 78, 38, { tile: '#d06a3c', tileHi: '#ee9058', tileLo: '#a34a30', door: 26 });
  p.rect(34, 34, 24, 8, '#f0bd4a').rect(36, 36, 20, 4, '#26315c').rect(40, 37, 2, 2, '#f7d45a').rect(45, 37, 2, 2, '#f7d45a').rect(50, 37, 2, 2, '#f7d45a');
  p.rect(36, 50, 20, 22, '#7a2830').rect(40, 58, 12, 12, '#f0bd4a').rect(43, 54, 6, 8, '#d8453f').rect(45, 52, 2, 2, '#ffe9a8');
  for (const x of [14, 70]) p.rect(x, 44, 7, 9, '#e2453c').rect(x + 2, 44, 3, 9, '#ffb35c').rect(x + 1, 43, 5, 1, '#f0bd4a').rect(x + 1, 53, 5, 1, '#f0bd4a');
  await p.outline(K).save(`${OUT}/shrine.png`);
}
{
  const p = building(168, 100, 48, { tile: '#4c5468', tileHi: '#6d7890', tileLo: '#363c50', wall: '#a08a78', wallLo: '#7d6a5e', door: 28 });
  for (const x of [16, 40, 110, 134]) window4(p, x, 62, 18, 16, false);
  p.rect(62, 46, 44, 11, '#4a2c24').rect(64, 48, 40, 7, '#d9cbaa').rect(70, 50, 4, 3, '#4a2c24').rect(82, 50, 4, 3, '#4a2c24').rect(94, 50, 4, 3, '#4a2c24');
  for (const [x, y] of [[20, 14], [21, 15], [118, 24], [119, 25], [60, 34]]) p.rect(x, y, 4, 2, '#23202c');
  await p.outline(K).save(`${OUT}/schoolhouse.png`);
}
{
  const p = new Pix(100, 34).rect(2, 2, 96, 28, '#7a5238').rect(5, 5, 90, 22, '#2f5a4c').rect(5, 5, 90, 2, '#244a40').rect(12, 28, 20, 2, '#f3efe2').rect(70, 28, 12, 2, '#d8453f');
  for (const [x, w] of [[14, 10], [28, 14], [48, 18], [72, 12]]) p.rect(x, 14, w, 1, '#6d9484');
  await p.outline(K).save(`${OUT}/board.png`);
}
{
  const p = new Pix(36, 28).rect(2, 4, 32, 8, '#b9803e').rect(2, 4, 32, 1, '#d69a4a').rect(2, 11, 32, 3, '#7a4a24').rect(4, 14, 3, 12, '#7a4a24').rect(29, 14, 3, 12, '#7a4a24').rect(10, 5, 9, 5, '#f3e9d2').rect(12, 7, 5, 1, '#5a4a52');
  await p.outline(K).save(`${OUT}/desk.png`);
}
{
  const p = new Pix(52, 40).rect(2, 12, 48, 26, '#a8604a').rect(2, 12, 48, 4, '#c9b8a4').rect(8, 8, 16, 6, '#3a3844').rect(30, 8, 14, 6, '#3a3844').rect(6, 8, 20, 2, '#7a5238');
  for (let y = 20; y < 38; y += 5) p.rect(2, y, 48, 1, '#7d4438');
  p.rect(10, 24, 12, 12, '#1c1826').rect(12, 31, 8, 5, '#d8453f').rect(14, 29, 4, 6, '#ffb35c').rect(33, 24, 10, 12, '#1c1826');
  await p.outline(K).save(`${OUT}/stove.png`);
}
{
  const p = new Pix(14, 24).rect(5, 12, 4, 9, '#7a5238').rect(3, 20, 8, 2, '#5a3a2c').rect(4, 5, 6, 7, '#ffcf70').rect(6, 3, 2, 6, '#fff2b8').rect(3, 11, 8, 2, '#d9a84a');
  await p.outline(K).save(`${OUT}/lamp.png`);
}
await prop('lyrics', ['..wwwwwwwwww..', '..wkkkwkkkww..', '..wwwwwwwwww..', '..wkkkkkkkww..', '..wwwwwwwwww..', '..wkkwrrwrrw..', '..wwwrrwrrww..', '..wwwwwwwwww..'], { w: '#fff6dc', k: '#5a4a52', r: '#e2453c' });
await prop('register', ['..bbbbbbbbb...', '.bwwwwwwwwb...', '.bwkwkwkwwb...', '.bwkwkwkwwb...', '.bwkwkwwwwb...', '.bwwwwwwwwb...', '.bbbbbbbbbb...'], { b: '#2f4a8a', w: '#f3e9d2', k: '#5a4a52' });
await prop('mat', ['yyyyyyyyyyyyyy', 'yYyYyYyYyYyYyk', 'yyyyyyyyyyyykk', 'yYyYyYyYyYyYyk', 'yyyyyyyyyyyyyk', 'yYyYyYyYyYyYkk'], { y: '#c9a860', Y: '#a8863f', k: '#5a4030' });

// ── 第二夜：海邊聚落與林投樹 ──
/** 林投的一叢帶刺長葉，由中心向外彎垂 */
const crown = (p, cx, cy, r, n = 15) => {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (1.12 - (i / (n - 1)) * 1.24), len = r * (0.82 + ((i * 7) % 5) / 14);
    for (let k = 0; k <= len; k += 0.5) {
      const t2 = k / len, x = Math.round(cx + Math.cos(a) * k), y = Math.round(cy + Math.sin(a) * k + t2 * t2 * r * 0.62);
      p.rect(x, y, t2 < 0.6 ? 2 : 1, 1, i % 3 === 0 ? '#7ab05a' : i % 3 === 1 ? '#4f8f4e' : '#356e48');
    }
  }
};
{
  const p = new Pix(44, 40);
  for (const [x, y] of [[14, 26], [18, 24], [22, 23], [26, 25], [29, 27]]) p.rect(x, y, 2, 38 - y, '#8a6a4a').rect(x, y, 1, 38 - y, '#6a4c34');
  crown(p, 14, 22, 13); crown(p, 29, 22, 13); crown(p, 22, 16, 15);
  await p.outline('#173a34').save(`${OUT}/pandanus.png`);
}
{
  const p = new Pix(104, 104);
  p.rect(46, 44, 12, 48, '#8a6a4a').rect(46, 44, 4, 48, '#6a4c34').rect(54, 46, 2, 44, '#a88662');
  for (let i = 0; i < 9; i++) { const x = 30 + i * 5.4, y = 74 + Math.abs(i - 4) * 4; for (let k = 0; k + y < 102; k++) p.rect(Math.round(x + (52 - x) * (1 - k / (102 - y)) * 0.35), Math.round(y + k), 2, 1, i % 2 ? '#8a6a4a' : '#6a4c34'); }
  for (let k = 0; k < 22; k++) p.rect(46 - k, 54 - Math.round(k * 0.7), 5, 4, '#7a5a3e').rect(54 + k, 56 - Math.round(k * 0.8), 5, 4, '#7a5a3e');
  crown(p, 24, 38, 24, 19); crown(p, 78, 38, 24, 19); crown(p, 52, 28, 28, 23);
  await p.outline('#173a34').save(`${OUT}/oldtree.png`);
}
{
  const p = new Pix(100, 64), W = '#8a6a50', L = '#a88662', D = '#5a4030';
  p.rect(8, 26, 84, 34, W);
  for (let x = 8; x < 92; x += 7) p.rect(x, 26, 1, 34, D).rect(x + 1, 26, 1, 34, L);
  for (let y = 6; y < 28; y++) { const w = 74 + (y - 6) * 0.95; for (let x = Math.round(50 - w / 2); x < 50 + w / 2; x++) p.set(x, y, (x * 3 + y * 5) % 7 < 2 ? '#c9a860' : (x + y) % 5 === 0 ? '#8a6a3a' : '#a8863f'); }
  p.rect(38, 34, 24, 26, '#241c26').rect(12, 56, 76, 3, '#6d6472').rect(16, 36, 14, 3, '#c9a860').rect(20, 34, 2, 14, '#c9a860');
  await p.outline(K).save(`${OUT}/boathouse.png`);
}
{
  const p = new Pix(72, 32);
  for (let y = 10; y < 26; y++) { const c = (y - 10) * 0.9, x0 = Math.round(3 + c), x1 = Math.round(69 - c); p.rect(x0, y, x1 - x0, 1, y < 13 ? '#e2c48a' : y < 18 ? '#c2453c' : '#2f6f7a'); }
  p.rect(3, 6, 4, 6, '#e2c48a').rect(65, 6, 4, 6, '#e2c48a').rect(12, 11, 48, 2, '#5a4030').rect(12, 15, 3, 3, '#f6f1e4').rect(13, 16, 1, 1, K).rect(57, 15, 3, 3, '#f6f1e4').rect(58, 16, 1, 1, K);
  await p.outline(K).save(`${OUT}/boat.png`);
}
{
  const p = new Pix(52, 48);
  for (let x = 3; x < 49; x++) p.rect(x, 4, 1, 9 + (x % 8 < 4 ? 1 : 0), Math.floor(x / 4) % 2 ? '#f3e9d2' : '#c2453c');
  p.rect(5, 13, 2, 32, '#7a5238').rect(45, 13, 2, 32, '#7a5238').rect(4, 28, 44, 5, '#b9803e').rect(4, 33, 44, 10, '#8a5a2a').rect(6, 35, 40, 1, '#6a4424');
  for (let i = 0; i < 4; i++) { const x = 11 + i * 9; p.rect(x + 2, 13, 1, 6, '#d9c27a'); for (let k = 0; k < 6; k++) p.rect(x + 2 - Math.floor(k / 2), 19 + k, 1 + Math.floor(k / 2) * 2, 1, k % 3 ? '#5f8a4a' : '#7ab05a'); }
  await p.outline(K).save(`${OUT}/stall.png`);
}
{
  const p = new Pix(44, 28).rect(3, 4, 38, 8, '#a89fa8').rect(3, 4, 38, 2, '#c3bbc2').rect(3, 11, 38, 3, '#776e7e').rect(12, 14, 20, 11, '#8a8290').rect(12, 14, 4, 11, '#6d6472').rect(9, 23, 26, 3, '#776e7e');
  await p.outline(K).save(`${OUT}/stonetable.png`);
}
await prop('ledger', ['.bbbbbbbbbb...', '.byywwwwwwb...', '.byywkkkkwb...', '.byywwwwwwb...', '.byywkkkwwb...', '.byywwwwwwb...', '.byywkkkkwb...', '.bbbbbbbbbb...'], { b: '#6b4232', y: '#a83438', w: '#f3e9d2', k: '#5a4a52' });

// ── 第三夜：府城巷弄、舊宅與公堂 ──
{
  const p = building(150, 92, 44, { tile: '#4a4858', tileHi: '#68667a', tileLo: '#343244', wall: '#857a80', wallLo: '#665c66', door: 26 });
  window4(p, 18, 56, 20, 15, false); window4(p, 112, 56, 20, 15, true);
  p.rect(92, 60, 5, 8, '#ffcf70').rect(93, 58, 3, 2, '#d9a84a').rect(93, 68, 3, 1, '#d9a84a');
  for (const [x, y] of [[24, 16], [25, 17], [102, 26], [58, 30]]) p.rect(x, y, 4, 2, '#23202c');
  await p.outline(K).save(`${OUT}/manor.png`);
}
{
  const p = building(150, 92, 44, { tile: '#3f5a50', tileHi: '#5c7d6e', tileLo: '#2c4038', wall: '#a03c38', wallLo: '#7a2c2e', door: 32 });
  p.rect(50, 42, 50, 12, '#26315c').rect(52, 44, 46, 8, '#1c2446').rect(60, 46, 5, 4, '#f0bd4a').rect(72, 46, 5, 4, '#f0bd4a').rect(84, 46, 5, 4, '#f0bd4a');
  for (const x of [24, 116]) p.rect(x, 58, 10, 24, '#d9cbaa').rect(x + 2, 61, 6, 1, '#4a2c24').rect(x + 2, 65, 6, 1, '#4a2c24').rect(x + 2, 69, 4, 1, '#4a2c24');
  await p.outline(K).save(`${OUT}/yamen.png`);
}
{
  const p = new Pix(32, 30).rect(3, 13, 26, 14, '#8a8290').rect(3, 13, 26, 3, '#b3abb6').rect(7, 14, 18, 4, '#1c2446');
  for (let y = 18; y < 27; y += 4) for (let x = 3 + (y % 8 ? 0 : 4); x < 28; x += 8) p.rect(x, y, 1, 4, '#5f5868');
  p.rect(5, 2, 2, 12, '#7a5238').rect(25, 2, 2, 12, '#7a5238').rect(4, 2, 24, 2, '#a8703c').rect(15, 4, 1, 7, '#d9c27a').rect(13, 9, 5, 4, '#7a5238');
  await p.outline(K).save(`${OUT}/well.png`);
}
{
  const p = new Pix(46, 48).rect(3, 28, 40, 5, '#7a4a2c').rect(3, 28, 40, 1, '#a8703c').rect(5, 33, 36, 12, '#5c3426').rect(8, 36, 30, 1, '#7a4a2c')
    .rect(16, 4, 14, 22, '#4a2c24').rect(18, 7, 10, 16, '#6b4232').rect(18, 2, 10, 2, '#4a2c24').rect(14, 25, 18, 3, '#33201c')
    .rect(7, 21, 3, 7, '#c22e35').rect(8, 18, 1, 3, '#ffcf70').rect(36, 21, 3, 7, '#c22e35').rect(37, 18, 1, 3, '#ffcf70');
  await p.outline(K).save(`${OUT}/tabletstand.png`);
}
{
  const p = new Pix(46, 42).rect(4, 4, 3, 34, '#7a5238').rect(39, 4, 3, 34, '#7a5238').rect(3, 6, 40, 3, '#a8703c').rect(3, 26, 40, 4, '#a8703c').rect(6, 34, 34, 3, '#5c3a2c');
  for (let x = 9; x < 37; x += 2) p.rect(x, 9, 1, 17, '#e8dfc8');
  p.rect(9, 19, 28, 8, '#d8d3c4').rect(9, 21, 28, 1, '#7d9cc0').rect(9, 24, 28, 1, '#7d9cc0').rect(17, 16, 12, 2, '#7a5238');
  await p.outline(K).save(`${OUT}/loom.png`);
}
{
  const p = new Pix(60, 44).rect(3, 3, 3, 38, '#5c3426').rect(54, 3, 3, 38, '#5c3426').rect(3, 3, 54, 4, '#7a4a2c').rect(6, 7, 48, 12, '#4a2c30').rect(6, 19, 48, 14, '#a89fa8').rect(8, 20, 14, 6, '#d8d3dc').rect(24, 21, 30, 12, '#5a6a8a').rect(24, 21, 30, 2, '#7d8fb0').rect(3, 33, 54, 6, '#7a4a2c');
  await p.outline(K).save(`${OUT}/bed.png`);
}
{
  const p = new Pix(76, 44).rect(3, 14, 70, 7, '#8a4438').rect(3, 14, 70, 2, '#b8604a').rect(5, 21, 66, 20, '#6b2c30').rect(8, 24, 60, 14, '#8e3438');
  for (const x of [20, 36, 52]) p.rect(x, 27, 6, 8, '#d9a84a').rect(x + 2, 29, 2, 4, '#6b2c30');
  p.rect(24, 9, 22, 6, '#f3e9d2').rect(27, 11, 16, 1, '#5a4a52').rect(27, 13, 11, 1, '#5a4a52').rect(56, 6, 7, 8, '#33201c').rect(57, 4, 1, 5, '#a8703c').rect(60, 3, 1, 6, '#a8703c').rect(12, 11, 7, 3, '#2b2024');
  await p.outline(K).save(`${OUT}/bench.png`);
}
{
  const p = new Pix(22, 40).rect(10, 18, 3, 18, '#7a5238').rect(5, 35, 13, 3, '#5c3a2c').rect(3, 3, 17, 16, '#8e3438').rect(5, 5, 13, 12, '#c2453c').rect(8, 7, 7, 1, '#f3e9d2').rect(11, 7, 1, 8, '#f3e9d2').rect(8, 11, 7, 1, '#f3e9d2').rect(8, 14, 7, 1, '#f3e9d2');
  await p.outline(K).save(`${OUT}/placard.png`);
}
await prop('silver', ['..............', '...wwwwwwww...', '..wwwwwwwwww..', '.wwsSSSwsSSSw.', '.wsSSSSsSSSSw.', '.wwssswwssssw.', '.wwwwwwwwwwww.', '..wrrwwwwrrw..', '...wwwwwwww...'], { w: '#e8dcc0', s: '#a9afc4', S: '#eef1f8', r: '#c22e35' });
await prop('bolt', ['..............', 'yy..........yy', 'yybbbbbbbbbbyy', 'yybBBBBBBBBbyy', 'yybbbbbbbbbbyy', 'yy...kkk....yy', '.....k.k......', '.....kkk......'], { b: '#8a5532', B: '#b57a4a', y: '#a9afc4', k: '#d9a84a' });
await prop('petition', ['..wwwwwwwwww..', '..wkwkwkwkww..', '..wkwkwkwkww..', '..wkwkwkwkww..', '..wkwkwkwwww..', '..wwwkwkwwww..', '..wwwwwwrrww..', '..wwwwwwrrwd..', '..wwwwwwwwd...'], { w: '#f3e9d2', k: '#3a2a30', r: '#c22e35', d: '#c3b48f' });
await prop('offering', ['....f.......', '...fyf...r..', '....f...rrr.', '....g..rrrrr', '..wwwwwwwwww', '...wwwwwwww.', '..bbbbbbbbbb', '..b........b'], { f: '#e2453c', y: '#f7d45a', g: '#4f7f42', r: '#d2603a', w: '#f3e9d2', b: '#7a4a24' });
await prop('stones', ['......ss......', '.....sSSs.....', '..ss.sSSs.ss..', '.sSSssssssSSs.', '.sSSsSSsSSsSs.', '.ssssSSsSSsss.', 'wwwwwwwwwwwwww', '.wkkwkkwkkwkw.'], { s: '#7d7684', S: '#b3abb6', w: '#f3e9d2', k: '#5a4a52' });
{
  const p = new Pix(24, 32).rect(6, 3, 12, 22, '#4a2c24').rect(8, 6, 8, 16, '#6b4232').rect(8, 1, 8, 2, '#4a2c24').rect(4, 25, 16, 3, '#33201c').rect(2, 28, 20, 3, '#5c3a2c');
  for (const y of [7, 12, 17]) p.rect(10, y, 4, 1, '#ffd75a').rect(11, y, 1, 4, '#ffd75a').rect(10, y + 2, 4, 1, '#ffd75a').rect(13, y + 1, 1, 3, '#ffd75a');
  await p.outline(K).save(`${OUT}/tablet.png`);
}

// 奉茶：木架上一桶茶，貼著紅紙，旁邊放茶碗
{
  const p = new Pix(30, 34).rect(3, 20, 24, 3, '#a8703c').rect(3, 20, 24, 1, '#c98d52').rect(4, 23, 3, 9, '#7a5238').rect(23, 23, 3, 9, '#7a5238').rect(5, 28, 20, 2, '#5c3a2c');
  p.rect(6, 5, 13, 15, '#b57a4a').rect(6, 5, 3, 15, '#d09a62').rect(16, 5, 3, 15, '#8a5532').rect(5, 8, 15, 1, '#5c3a2c').rect(5, 17, 15, 1, '#5c3a2c').rect(5, 3, 15, 2, '#8a5532').rect(11, 1, 3, 2, '#5c3a2c');
  p.rect(10, 9, 5, 8, '#d23a34').rect(12, 10, 1, 6, '#ffd75a').rect(11, 11, 3, 1, '#ffd75a').rect(11, 14, 3, 1, '#ffd75a');
  p.rect(21, 16, 5, 4, '#f3e9d2').rect(22, 16, 3, 1, '#9a6a3a').rect(20, 16, 1, 2, '#d8cdb8');
  await p.outline(K).save(`${OUT}/teastand.png`);
}

