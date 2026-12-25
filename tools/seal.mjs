import sharp from 'sharp';
/** 圖上標題旁的印章不是真的字，蓋上「臺灣軼史」（右起直書）。原圖先放大兩倍，box 為放大後印章的位置 */
export async function withSeal(file, [x0, y0, x1, y1]) {
  const w = x1 - x0 + 6, h = y1 - y0 + 6, k = 4, f = `font-family="DFKai-SB, 標楷體, Noto Serif TC" font-weight="bold" font-size="45" text-anchor="middle" fill="#ffe9c8" stroke="#ffe9c8" stroke-width="1.2"`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * k}" height="${h * k}" viewBox="0 0 100 100" preserveAspectRatio="none"><rect x="1" y="1" width="98" height="98" rx="9" fill="#a8231f"/><rect x="5.5" y="5.5" width="89" height="89" rx="5" fill="none" stroke="#ffe9c8" stroke-width="2.4"/><text x="72" y="46" ${f}>臺</text><text x="72" y="88" ${f}>灣</text><text x="28" y="46" ${f}>軼</text><text x="28" y="88" ${f}>史</text></svg>`;
  const stamp = await sharp(Buffer.from(svg)).resize(w, h).png().toBuffer();
  const { width } = await sharp(file).metadata();
  const big = await sharp(file).resize({ width: width * 2, kernel: 'lanczos3' }).png().toBuffer();
  return sharp(await sharp(big).composite([{ input: stamp, left: x0 - 3, top: y0 - 3 }]).removeAlpha().png().toBuffer());
}
