// 結局圖：用旁邊的石板補掉小男孩與不成字的印章，裁成 16:9。用法：node tools/make-ending.mjs
import sharp from 'sharp';
import { withSeal } from './seal.mjs';

const { data, info } = await sharp('assets/screens/ending.jpeg').removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, raw1 = { width: W, height: H, channels: 1 };
const a = Float32Array.from(data);
const svg = (s) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/><g fill="#fff" stroke="#fff" stroke-linejoin="round">${s}</g></svg>`);
const mask = async (s, blur) => { let p = sharp(svg(s)).removeAlpha().extractChannel(0); if (blur) p = p.blur(blur); return p.raw().toBuffer(); };

async function patch(shape, dxs, dys) {
  const hard = await mask(shape(2)), grow = await mask(shape(16)), soft = await mask(shape(7), 2.5);
  const all = [], ring = [];
  for (let i = 0; i < W * H; i++) if (grow[i] > 127) { all.push(i); if (hard[i] < 128) ring.push(i); }
  let best = [Infinity, 0];
  for (let dx = dxs[0]; dx <= dxs[1]; dx++) for (let dy = dys[0]; dy <= dys[1]; dy++) {
    const o = dy * W + dx;
    if (all.some((i) => { const x = (i % W) + dx, y = Math.floor(i / W) + dy; return x < 0 || x >= W || y < 0 || y >= H || grow[i + o] > 127; })) continue;
    let e = 0;
    for (const i of ring) for (let c = 0; c < 3; c++) e += Math.abs(a[i * 3 + c] - a[(i + o) * 3 + c]);
    if (e < best[0]) best = [e, o, dx, dy];
  }
  const o = best[1];
  console.log('位移', best[2], best[3], '誤差', (best[0] / ring.length / 3).toFixed(1));
  // 邊緣的亮度差往內平滑帶入，接縫才不明顯
  const src = all.map((i) => [0, 1, 2].map((c) => a[(i + o) * 3 + c]));
  const edge = ring.filter((_, k) => k % 5 === 0).map((i) => [i % W, Math.floor(i / W), ...[0, 1, 2].map((c) => a[i * 3 + c] - a[(i + o) * 3 + c])]);
  all.forEach((i, k) => {
    const x = i % W, y = Math.floor(i / W), d = [0, 0, 0]; let sum = 0;
    for (const [ex, ey, ...v] of edge) { const w = 1 / ((x - ex) ** 2 + (y - ey) ** 2 + 60) ** 1.5; sum += w; v.forEach((n, c) => { d[c] += n * w; }); }
    const m = soft[i] / 255;
    for (let c = 0; c < 3; c++) a[i * 3 + c] = a[i * 3 + c] * (1 - m) + (src[k][c] + d[c] / sum) * m;
  });
}
// 修補以半尺寸計算，再把補好的區塊貼回原尺寸，其餘部分保持清晰
const boy = (w) => `<path stroke-width="${w}" d="M934 502L950 486L962 478L985 478L1000 490L1004 560L1002 630L1015 655L1040 703L985 703L965 660L950 653L947 600L934 565Z"/>`;
const stamp = (w) => `<rect x="894" y="470" width="36" height="36" stroke-width="${w}"/>`;
await patch(boy, [45, 330], [-6, 0]);
await patch(stamp, [-10, 60], [20, 70]);
const big = { width: W * 2, height: H * 2 };
const alpha = await sharp(await mask((boy(20) + stamp(20)), 2), { raw: raw1 }).resize(big).extractChannel(0).raw().toBuffer();
const fixed = await sharp(Buffer.from(Uint8ClampedArray.from(a)), { raw: { width: W, height: H, channels: 3 } }).resize({ ...big, kernel: 'lanczos3' }).joinChannel(alpha, { raw: { ...big, channels: 1 } }).png().toBuffer();
const full = await (await withSeal('assets/screens/ending.jpeg', [1620, 300, 1699, 380])).composite([{ input: fixed }]).png().toBuffer();
const w = Math.round((big.height * 16) / 9);
await sharp(full).extract({ left: Math.round((big.width - w) / 2) - 16, top: 0, width: w, height: big.height }).resize(1920, 1080, { kernel: 'lanczos3' }).webp({ quality: 80, effort: 6, smartSubsample: true }).toFile('public/assets/screens/ending.webp');
