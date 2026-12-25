// 極簡像素畫布：所有地圖圖磚與小人都用程式逐點畫出，方便改色與重產
import sharp from 'sharp';

export class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = Buffer.alloc(w * h * 4); }
  set(x, y, hex) {
    if (!hex || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const n = parseInt(hex.slice(1), 16), i = (y * this.w + x) * 4;
    this.d[i] = n >> 16; this.d[i + 1] = (n >> 8) & 255; this.d[i + 2] = n & 255; this.d[i + 3] = 255;
  }
  filled(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 0; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  /** 用字元列畫圖，每個字元查調色盤；空白與 . 為透明 */
  rows(rows, pal, ox = 0, oy = 0) {
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.' || ch === ' ') return;
      if (!pal[ch]) throw new Error(`調色盤沒有「${ch}」：${row}`);
      this.set(ox + x, oy + y, pal[ch]);
    }));
    return this;
  }
  blit(src, ox, oy) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4;
      if (src.d[i + 3]) this.set(ox + x, oy + y, '#' + src.d.subarray(i, i + 3).toString('hex'));
    }
    return this;
  }
  /** 在外緣補一圈深色輪廓 */
  outline(c) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!this.filled(x, y) && (this.filled(x - 1, y) || this.filled(x + 1, y) || this.filled(x, y - 1) || this.filled(x, y + 1))) add.push([x, y]);
    }
    for (const [x, y] of add) this.set(x, y, c);
    return this;
  }
  save(file) { return sharp(this.d, { raw: { width: this.w, height: this.h, channels: 4 } }).png().toFile(file); }
}

/** 左半邊鏡射成完整圖列；長度不一致就報錯 */
export function mirror(half) {
  const n = half[0].length;
  return half.map((r) => {
    if (r.length !== n) throw new Error(`列寬 ${r.length} 應為 ${n}：「${r}」`);
    return r + [...r].reverse().join('');
  });
}
