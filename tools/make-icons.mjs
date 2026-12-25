// 加入主畫面與分頁用的圖示：node tools/make-icons.mjs
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const OUT = 'public/icons', SIZE = 512, CROP = 400;
mkdirSync(OUT, { recursive: true });
// 頭與肩膀：以臉的中線置中，頭頂留一點空，下緣切齊圖示底部
const top = 38, scale = SIZE / CROP, h = CROP - top, left = 184 - CROP / 2;
const src = sharp('public/assets/portraits/boy.webp'), { width } = await src.metadata();
const x = Math.max(0, left), w = Math.min(width, left + CROP) - x;
const boy = await src.extract({ left: x, top: 0, width: w, height: h }).resize({ width: Math.round(w * scale) }).toBuffer();
const back = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><defs><radialGradient id="g" cy=".42" r=".75"><stop offset="0" stop-color="#d9502f"/><stop offset=".55" stop-color="#9c2a24"/><stop offset="1" stop-color="#4f1518"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="256" cy="230" r="208" fill="#f0bd4a" opacity=".9"/><circle cx="256" cy="230" r="194" fill="#7d2320"/></svg>`);
const icon = await sharp(back).composite([{ input: boy, left: Math.round((x - left) * scale), top: Math.round(top * scale) }]).png().toBuffer();
for (const s of [512, 192, 180, 48]) await sharp(icon).resize(s).png({ palette: true, quality: 90 }).toFile(`${OUT}/icon-${s}.png`);
console.log('圖示完成');
