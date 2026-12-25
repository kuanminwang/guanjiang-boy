// 把 assets/screens/ 的開場與標題原圖轉成遊戲用圖；原圖不會被更動
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { withSeal } from './seal.mjs';

const OUT = 'public/assets/screens';
await mkdir(OUT, { recursive: true });
const W = 1920, H = 1080, SCALE = W / 1280;
/** 標題離上緣太近，所以整張往下移 down（以 1280×720 計），上方補夜空；erase 是要用天空蓋掉的區塊 */
async function save(img, name, down, erase) {
  const px = await img.resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  const at = (x, y, k) => px[(y * W + Math.max(0, Math.min(W - 1, x))) * 3 + k];
  const smooth = (x, y, k, r) => { let s = 0; for (let i = -r; i <= r; i++) s += at(x + i, y, k); return s / (2 * r + 1); };
  if (erase) {
    const [x0, y0, x1, y1] = erase.map((n) => Math.round(n * SCALE));
    for (let x = x0; x < x1; x++) for (let k = 0; k < 3; k++) {
      const a = smooth(x, y0 - 1, k, 12), b = smooth(x, y1, k, 12);
      for (let y = y0; y < y1; y++) px[(y * W + x) * 3 + k] = a + ((b - a) * (y - y0)) / (y1 - y0) + (Math.random() - 0.5) * 2;
    }
  }
  const n = Math.round(down * SCALE), out = Buffer.alloc(W * H * 3);
  px.copy(out, n * W * 3, 0, (H - n) * W * 3);
  for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) {
    const sky = smooth(x, 0, k, 90), edge = smooth(x, 0, k, 2);
    for (let y = 0; y < n; y++) { const d = n - y; out[(y * W + x) * 3 + k] = (sky + (edge - sky) * Math.exp(-d / 9)) * (1 - 0.15 * (d / n)) + (Math.random() - 0.5) * 2; }
  }
  await sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 82, effort: 6, smartSubsample: true }).toFile(`${OUT}/${name}.webp`);
}

// 開場頁：上下各裁一點，其餘微幅拉寬成 16:9，文字才不會被切到。下移後，按鈕底下的「按任意鍵也可以」剛好移出畫面
await save((await withSeal('assets/screens/welcome.jpeg', [1417, 202, 1471, 256])).extract({ left: 0, top: 20, width: 2624, height: 1504 }), 'welcome', 31);

// 標題頁：清掉畫框裡寫死的選項，改由遊戲顯示。每一列取左右兩側的底色漸變填滿
const { data, info: { width: w, channels: c } } = await (await withSeal('assets/screens/title.jpeg', [1534, 284, 1608, 358])).raw().toBuffer({ resolveWithObject: true });
const BOX = { x0: 848, x1: 1821, y0: 890, y1: 1285 }, EDGE = 16;
const src = Buffer.from(data);
const mean = (cx, cy, k) => { let s = 0, n = 0; for (let y = Math.max(BOX.y0, cy - 5); y <= Math.min(BOX.y1, cy + 5); y++) for (let x = cx - EDGE; x < cx; x++, n++) s += src[(y * w + x) * c + k]; return s / n; };
for (let y = BOX.y0; y <= BOX.y1; y++) for (let k = 0; k < 3; k++) {
  const a = mean(BOX.x0, y, k), b = mean(BOX.x1 + EDGE, y, k);
  for (let x = BOX.x0; x <= BOX.x1; x++) data[(y * w + x) * c + k] = a + ((b - a) * (x - BOX.x0)) / (BOX.x1 - BOX.x0) + (Math.random() - 0.5) * 2;
}
await save(sharp(data, { raw: { width: w, height: 1520, channels: c } }).extract({ left: 0, top: 4, width: 2688, height: 1512 }), 'title', 45, [1082, 18, 1256, 62]);
console.log('開場與標題畫面完成');
