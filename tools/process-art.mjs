// 對話／對戰立繪去背：只從圖片外緣往內填色，保護人物身上的白色。原圖不會被修改。
// 用法：npm run art
import sharp from 'sharp';
import { Pix } from './pixel-canvas.mjs';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public/assets');
const PORTRAIT_HEIGHT = 560; // 對話與對戰立繪

// holes：被人物圍住的背景（手臂與身體之間等），以原圖座標指定填色起點
const ART = [
  ['boy', 'characters/taiwan-boy-front-v2.png'],
  ['master', 'characters/taiwan-kungfu-master-front.png'],
  ['general_red', 'characters/sun-general-face-final.png'],
  ['general_blue', 'characters/zeng-general-tiger-token-wood-shackles-v5.png'],
  ['general_green', 'characters/green-general-talismans-final.png'],
  ['tiger', 'characters/tiger-general-wood-final.png'],
  ['lantern_child', 'characters/yin-lu-tong-zi-final.png'],
  ['judge', 'characters/yin-yang-si-guan-v4.png'],
  ['granny', 'characters/granny.jpeg'],
  ['keeper', 'characters/keeper.jpeg'],
  ['kid_a', 'characters/kid_a.jpeg'],
  ['kid_b', 'characters/kid_b.jpeg'],
  ['boy_sad', 'characters/boy_sad.jpeg'],
  ['kid_a_scared', 'characters/kid_a_scared.jpeg'],
  ['kid_b_scared', 'characters/kid_b_scared.jpeg'],
  ['boatman', 'characters/boatman.jpeg'],
  ['auntie', 'characters/auntie.jpeg'],
  ['vendor', 'characters/vendor.jpeg'],
  ['watchman', 'characters/watchman.jpeg'],
  ['neighbor', 'characters/neighbor.jpeg'],
  ['teller', 'characters/teller.jpeg'],
  ['teaman', 'characters/teaman.jpeg'],
  ['ghost_food', 'enemies/mosina-ghost-food-lure-v1.png'],
  ['ghost_hair', 'enemies/mosina-ghost-long-hair-v1.png'],
  ['ghost_redcap', 'enemies/mosina-ghost-red-cap-v1.png'],
  ['ghost_shroud', 'enemies/mosina-ghost-shrouded-v1.png'],
  ['boss_chen', 'boss/chen-shou-niang-boss-v2.png'],
  ['boss_lintou', 'boss/lintou_umbrella.jpeg'],
  ['boss_chair', 'boss/chair_fierce.jpeg'],
  ['boss_chair_scared', 'boss/chair_sad.jpeg'],
  ['chair_girl', 'boss/chair_calm_clean.png'],
  ['chair_calm', 'boss/chair_calm_clean.png'],
  ['lintou_calm', 'boss/lintou_calm.jpeg'],
  ['chen_calm', 'boss/chen_calm.jpeg'],
];
// 道具圖：介面用平滑的大圖，地圖上用縮小的像素版。數字是像素版的最大邊長
const ITEMS = [
  ['charms', 'charm-peace', 22], ['amulet', 'charm-amulet', 24],
  ['cakes', 'red-tortoise-rice-cake', 18], ['zongzi', 'zongzi', 18], ['teas', 'clay-teapot', 18], ['blocks', 'divination-moon-blocks', 18], ['lamps', 'temple-lantern', 20],
  ['sticks', 'fortune-stick-container', 24], ['stool', 'red-plastic-stool', 24], ['chair', 'bamboo-chair', 26], ['steamer', 'bamboo-steamer', 24], ['censer', 'temple-incense-burner', 26], ['lion', 'stone-guardian-lion', 28], ['bag', 'taiwan-striped-shopping-bag', 24],
];
const HOLES = {
  boy_sad: [[1025, 1123], [1002, 1411], [886, 1173], [842, 1174], [935, 1186]],
  bag: [[492, 186], [539, 199], [658, 191]],
  stool: [[696, 778]],
  chair: [[627, 872], [876, 866]],
  boy: [[652, 591], [538, 710]],
  general_blue: [[448, 338], [434, 521], [498, 579], [430, 662], [354, 671], [419, 748]],
  general_green: [[643, 242], [910, 275], [447, 461], [612, 553], [1115, 589]],
  general_red: [[621, 240], [923, 260], [1034, 334], [609, 533], [480, 564], [987, 612], [1144, 659], [1256, 809]],
  tiger: [[444, 462]],
  lantern_child: [[425, 332]],
  judge: [[830, 277]],
  boss_lintou: [[1605, 702], [1582, 698], [1540, 774], [1553, 783], [1614, 769]],
  lintou_calm: [[789, 247], [426, 284], [763, 274], [789, 359], [402, 348], [739, 368], [775, 398], [348, 464], [812, 481], [470, 483], [807, 502]],
  chen_calm: [[780, 250], [748, 287], [428, 351], [760, 381], [415, 412], [383, 448], [767, 481], [614, 780]],
  keeper: [[433, 344], [423, 351], [409, 358], [440, 380]],
  boatman: [[734, 584]],
  auntie: [[712, 518]],
  vendor: [[418, 409], [452, 512], [421, 541], [451, 544], [494, 564], [435, 556], [734, 577]],
  watchman: [[384, 504], [796, 530]],
  neighbor: [[472, 621], [443, 709], [494, 709]],
};
// 鬼怪與 BOSS 身上沒有純白，圍住的近白區塊一律視為背景
const AUTO_HOLES = /^((ghost|boss)_|(chair_girl|chair_calm|charms|amulet|stool|chair|teas|lamps|censer|lion)$)/;

const MIN_LUM = 120; // 地面陰影最暗到這裡
const MAX_SAT = 34; // 背景與陰影幾乎無彩度
const MIN_HOLE = 60; // 自動挖洞的最小面積（像素）
const MAX_STEP = 9; // 相鄰像素差太大代表碰到輪廓線

async function processOne([id, file, small]) {
  const { data, info } = await sharp(path.join(root, 'assets', file))
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const lum = new Uint8Array(w * h);
  const sat = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    lum[i] = (r * 299 + g * 587 + b * 114) / 1000;
    sat[i] = Math.max(r, g, b) - Math.min(r, g, b);
  }
  const bg = new Uint8Array(w * h);
  const stack = [];
  const push = (i) => { if (!bg[i]) { bg[i] = 1; stack.push(i); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  for (const [x, y] of HOLES[id] ?? []) push(y * w + x);
  const flood = (minLum) => {
    while (stack.length) {
      const i = stack.pop();
      const x = i % w;
      const visit = (j) => {
        if (!bg[j] && lum[j] >= minLum && sat[j] <= MAX_SAT && Math.abs(lum[j] - lum[i]) <= MAX_STEP) push(j);
      };
      if (x > 0) visit(i - 1);
      if (x < w - 1) visit(i + 1);
      if (i >= w) visit(i - w);
      if (i < w * (h - 1)) visit(i + w);
    }
  };
  flood(MIN_LUM);
  if (AUTO_HOLES.test(id)) {
    const checked = new Uint8Array(w * h);
    const white = (j) => !bg[j] && !checked[j] && lum[j] >= 246 && sat[j] <= 8;
    for (let s = 0; s < w * h; s++) {
      if (!white(s)) continue;
      const comp = [s]; checked[s] = 1;
      for (let k = 0; k < comp.length; k++) {
        const i = comp[k];
        for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < w * h && white(j)) { checked[j] = 1; comp.push(j); }
      }
      if (comp.length >= MIN_HOLE) comp.forEach(push); // 太小的是眼睛反光
    }
    flood(225); // 不往陰影擴散，以免漏進灰白的皮膚
  }
  // 邊緣像素混有白底：依亮度給半透明並把顏色壓暗，避免白邊
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (bg[i]) { data[i * 4 + 3] = 0; continue; }
    let near = false;
    for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && bg[ny * w + nx]) { near = true; break; }
    }
    if (near && sat[i] <= 60 && lum[i] > 70) {
      const a = Math.max(0, Math.min(1, (255 - lum[i]) / 185));
      data[i * 4 + 3] = Math.round(a * 255);
      for (let c = 0; c < 3; c++) {
        data[i * 4 + c] = a > 0.02 ? Math.max(0, Math.min(255, (data[i * 4 + c] - 255 * (1 - a)) / a)) : 0;
      }
    }
  }
  // 只留夠大的區塊，去掉零星雜點，並計算裁切範圍
  const seen = new Uint8Array(w * h);
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || data[s * 4 + 3] === 0) continue;
    const comp = [s]; seen[s] = 1;
    for (let k = 0; k < comp.length; k++) {
      const i = comp[k], x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j >= 0 && j < w * h && !seen[j] && data[j * 4 + 3] > 0) { seen[j] = 1; comp.push(j); }
      }
    }
    if (comp.length < 400) { for (const i of comp) data[i * 4 + 3] = 0; continue; }
    for (const i of comp) {
      const x = i % w, y = (i / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  const cut = await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).png().toBuffer();
  if (small) {
    await sharp(cut).resize({ width: 256, height: 256, fit: 'inside' }).webp({ quality: 82, effort: 6, smartSubsample: true }).toFile(path.join(out, 'items', `${id}.webp`));
    const { data: d, info: n } = await sharp(cut).resize({ width: small, height: small, fit: 'inside' }).raw().toBuffer({ resolveWithObject: true });
    const p = new Pix(n.width + 2, n.height + 2), snap = (v) => Math.min(255, Math.round(v / 24) * 24);
    for (let y = 0; y < n.height; y++) for (let x = 0; x < n.width; x++) {
      const i = (y * n.width + x) * 4;
      if (d[i + 3] > 120) p.set(x + 1, y + 1, `#${[0, 1, 2].map((c) => snap(d[i + c]).toString(16).padStart(2, '0')).join('')}`);
    }
    await p.outline('#1c1826').save(path.join(out, 'map', `item_${id}.png`));
    return id;
  }
  // 首領收尾動畫有特寫，另存較大的版本
  if (/^boss_|_calm$/.test(id)) await sharp(cut).resize({ height: 1000 }).webp({ quality: 80, effort: 6, smartSubsample: true }).toFile(path.join(out, 'cine', `${id}.webp`));
  await sharp(cut).resize({ height: PORTRAIT_HEIGHT }).webp({ quality: 80, effort: 6, smartSubsample: true }).toFile(path.join(out, 'portraits', `${id}.webp`));
  return id;
}

for (const d of ['portraits', 'cine', 'items', 'map']) await mkdir(path.join(out, d), { recursive: true });
// 只重做指定的圖：node tools/process-art.mjs boy_sad
const only = process.argv.slice(2);
if (only.length) {
  await Promise.all([...ITEMS.map(([id, f, n]) => [id, `items/${f}.png`, n]), ...ART].filter(([id]) => only.includes(id)).map(processOne));
  process.exit(0);
}
console.log('道具完成：', (await Promise.all(ITEMS.map(([id, f, n]) => processOne([id, `items/${f}.png`, n])))).join(', '));
console.log('立繪完成：', (await Promise.all(ART.map((a) => processOne(a)))).join(', '));

// 訓練紙人沒有原圖，直接以向量繪製立繪
const paper = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="560" viewBox="0 0 420 560">
<g stroke="#2a2230" stroke-width="7" stroke-linejoin="round">
<path fill="#f6f0e0" d="M160 218 L22 236 L14 306 L142 304 L132 392 L88 540 L186 540 L210 430 L234 540 L332 540 L288 392 L278 304 L406 306 L398 236 L260 218 Q318 188 312 112 Q302 18 210 18 Q118 18 108 112 Q102 188 160 218 Z"/>
<path fill="none" stroke="#cfc4ab" stroke-width="4" d="M210 226 V420 M142 304 H278 M30 270 H140 M280 270 H390"/></g>
<g fill="#2a2230"><ellipse cx="170" cy="118" rx="11" ry="17"/><ellipse cx="250" cy="118" rx="11" ry="17"/></g>
<g fill="#d8453f"><circle cx="146" cy="154" r="15"/><circle cx="274" cy="154" r="15"/><path d="M188 168 Q210 188 232 168 Q210 178 188 168Z" stroke="#d8453f" stroke-width="5"/>
<rect x="180" y="238" width="60" height="118" rx="4"/></g><path d="M210 252 V342 M194 274 H226 M194 300 H226 M198 326 H222" stroke="#f6d469" stroke-width="7" fill="none"/></svg>`;
await sharp(Buffer.from(paper)).resize({ height: PORTRAIT_HEIGHT }).webp({ quality: 82, effort: 6, smartSubsample: true }).toFile(path.join(out, 'portraits', 'paper.webp'));

// 陳守娘留下的油燈：照她手上捧的那一盞畫
const lamp = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="340" viewBox="0 0 300 340">
<defs><linearGradient id="b" x1="0" x2="1"><stop offset="0" stop-color="#a5683a"/><stop offset=".45" stop-color="#7d4a28"/><stop offset="1" stop-color="#4e2c1a"/></linearGradient>
<radialGradient id="f" cx=".5" cy=".72" r=".7"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffd75a"/><stop offset="1" stop-color="#f28a2c"/></radialGradient></defs>
<path fill="url(#f)" stroke="#e0772a" stroke-width="4" d="M152 22 C146 70 108 98 110 146 C112 178 132 192 150 192 C170 192 190 176 190 146 C190 112 160 88 152 22 Z"/>
<path fill="#fffdf0" d="M151 112 C146 132 134 142 136 160 C138 174 144 180 150 180 C158 180 165 172 165 160 C165 144 154 132 151 112 Z"/>
<g stroke="#2a1a16" stroke-width="7" stroke-linejoin="round"><path fill="url(#b)" d="M30 206 C34 268 78 304 150 304 C222 304 266 268 270 206 Z"/><path fill="#6b3d22" d="M104 302 H196 L206 326 H94 Z"/>
<ellipse cx="150" cy="206" rx="120" ry="27" fill="#b87a44"/><ellipse cx="150" cy="208" rx="98" ry="18" fill="#e8a33c"/></g>
<path d="M150 178 V210" stroke="#2a1a16" stroke-width="8" stroke-linecap="round"/><path d="M58 236 C70 262 92 278 118 286" stroke="#d99a62" stroke-width="7" fill="none" stroke-linecap="round" opacity=".8"/></svg>`;
await sharp(Buffer.from(lamp)).webp({ quality: 82, effort: 6, smartSubsample: true }).toFile(path.join(out, 'cine', 'oil_lamp.webp'));
