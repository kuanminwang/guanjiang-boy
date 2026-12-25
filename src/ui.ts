import Phaser from 'phaser';
import { drawKey, drawPlaque } from './frame';
import { lang } from './i18n';
import { isTouch } from './touch';
import { wrapLines } from './systems/wrap';

/** 內文用黑體，筆畫多的字才看得清楚 */
/** 各語言優先用的字型，找不到的字再用中文字型 */
export const FAMILY = ({ zh: 'Noto Sans TC', ja: 'Noto Sans JP', ko: 'Noto Sans KR', en: 'Noto Sans', de: 'Noto Sans', vi: 'Noto Sans' })[lang()];
export const FONT = `"${FAMILY}", "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
/** 介面座標一律以 1280×720 計算；實際畫布為 RES 倍，放大到全螢幕時文字才不會鋸齒 */
export const VIEW = { width: 1280, height: 720 };
export const RES = 2;
export const TEXT = { fontFamily: FONT, resolution: RES };
/** 地圖放大倍率：1 個美術像素 = 螢幕 4 像素 */
export const ZOOM = 4;

/** 套用中文換行規則 */
export function wrap<T extends Phaser.GameObjects.Text>(text: T, width: number): T {
  text.setWordWrapCallback((value: string, t: Phaser.GameObjects.Text) => {
    t.style.syncFont(t.canvas, t.context);
    return wrapLines(value, width, (s) => t.context.measureText(s).width);
  });
  return text;
}

const LIMITS = new WeakMap<Phaser.GameObjects.Text, { w: number; h: number }>();
/** 限制文字的大小：放不下時自動縮小字級，內容變短會再放大 */
export function fit<T extends Phaser.GameObjects.Text>(text: T, w: number, h = Infinity): T {
  const known = LIMITS.has(text);
  LIMITS.set(text, { w, h });
  if (!known) {
    const draw = text.updateText.bind(text), sizeNow = () => parseFloat(`${text.style.fontSize}`);
    let base = sizeNow(), last = base, busy = false;
    text.updateText = () => {
      if (busy) return draw();
      busy = true;
      const size = sizeNow();
      if (size !== last) base = size; // 外面改了字級
      last = base;
      if (size !== base) text.style.setFontSize(base); else draw();
      const { w: maxW, h: maxH } = LIMITS.get(text)!;
      while ((text.width > maxW + 1 || text.height > maxH + 1) && last > 11) text.style.setFontSize(--last);
      busy = false;
      return text;
    };
  }
  text.updateText();
  return text;
}
/** 幾段文字一起縮小，直到 bottom() 不超過底線 */
export function shrink(texts: Phaser.GameObjects.Text[], sizes: number[], place: () => number, limit: number): void {
  texts.forEach((t, i) => t.setFontSize(sizes[i]));
  for (let cut = 1; place() > limit && cut < 14; cut++) texts.forEach((t, i) => t.setFontSize(Math.max(11, sizes[i] - cut)));
}
/** 逐字顯示前先排好整句的字級與換行，免得說到一半跳行。回傳排好的整句 */
export function typeset(text: Phaser.GameObjects.Text, value: string, w: number, h: number, size: number): string {
  wrap(text, w);
  let s = size;
  do text.setFontSize(s).setText(value); while (text.height > h && (s -= 2) > 16);
  const lines = text.getWrappedText(value).join('\n');
  text.setWordWrapCallback(null as unknown as () => string).setText('');
  return lines;
}

/** 讓介面場景維持 1280×720 的座標 */
export function uiCamera(scene: Phaser.Scene): void {
  scene.cameras.main.setOrigin(0, 0).setZoom(RES);
}

/** 介面文字的顏色 */
export const INK = { text: '#f8dfae', gold: '#ffd75a', dim: '#cdb9a0', off: '#93868c' };

/** 操作說明由文字和鍵帽組成 */
export type Token = string | { key: string };
export const key = (k: string): Token => ({ key: k });
/** 從 x 往右排一行操作說明，回傳用到的物件與總寬度 */
export function keyLine(scene: Phaser.Scene, x: number, y: number, tokens: Token[]): { items: Phaser.GameObjects.GameObject[]; width: number } {
  const start = x, art = scene.add.graphics(), items: Phaser.GameObjects.GameObject[] = [art];
  for (const [i, t] of tokens.entries()) {
    if (typeof t === 'string') {
      const item = scene.add.text(x, y, t, { ...TEXT, fontSize: '22px', color: INK.text, stroke: '#1d0f0d', strokeThickness: 3 }).setOrigin(0, 0.5);
      items.push(item);
      x += item.width;
      // 說明和下一個按鍵之間要有空隙
      if (i < tokens.length - 1 && !/\s$/.test(t)) x += 18;
    } else {
      const item = scene.add.text(0, y, t.key, { ...TEXT, fontSize: '17px', color: INK.text }).setOrigin(0.5), w = Math.max(24, item.width + 14);
      drawKey(art, x + 1, y - 12, w, 24);
      items.push(item.setX(x + 1 + w / 2));
      x += w + 4;
    }
  }
  return { items, width: x - start };
}
const CODES: Record<string, string> = { '↑': 'UP', '↓': 'DOWN', '←': 'LEFT', '→': 'RIGHT' };
/** 點操作說明等於按下那個鍵 */
function tapKey(scene: Phaser.Scene, k: string, x: number, w: number): Phaser.GameObjects.Zone {
  return scene.add.zone(x, 0, w, 72).setOrigin(0, 0.5).setInteractive({ useHandCursor: true }).on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
    e.stopPropagation();
    scene.input.keyboard!.emit(`keydown-${CODES[k] ?? k.toUpperCase()}`, { repeat: false, preventDefault: () => {} });
  });
}
/** 面板底部置中的操作說明。用手指操作時只留下離開（或繼續）的大按鈕，其餘直接點畫面就行 */
export function addHint(scene: Phaser.Scene, cx: number, y: number, tokens: Token[]): Phaser.GameObjects.Container {
  // 每個按鍵連同後面的說明是一組
  const groups: { k: string; tokens: Token[] }[] = [];
  for (const t of tokens) if (typeof t !== 'string') groups.push({ k: t.key, tokens: [t] }); else groups.at(-1)?.tokens.push(t);
  if (isTouch()) {
    const main = groups.find((g) => g.k === 'X') ?? groups.find((g) => g.k === 'E') ?? groups[0];
    const text = scene.add.text(0, 0, main.tokens.slice(1).join('').replace(/^\s*(或|or |oder |hoặc |または|또는 )?/, '').trim(), { ...TEXT, fontSize: '27px', color: INK.gold }).setOrigin(0.5), w = Math.max(130, text.width + 56);
    return scene.add.container(cx, y, [drawPlaque(scene.add.graphics(), -w / 2, -25, w, 50, 0.7), text, tapKey(scene, main.k, -w / 2, w)]);
  }
  const { items, width } = keyLine(scene, 0, 0, tokens), zones: Phaser.GameObjects.Zone[] = [];
  let x = 0;
  for (const [i, g] of groups.entries()) { const line = keyLine(scene, 0, 0, i < groups.length - 1 ? [...g.tokens, ''] : g.tokens); line.items.forEach((o) => o.destroy()); zones.push(tapKey(scene, g.k, x, line.width)); x += line.width; }
  const k = Math.min(1, 1000 / width);
  return scene.add.container(cx - (width * k) / 2, y, [...items, ...zones]).setScale(k);
}

/** 選項的亮底：中間橘金、兩側淡出，上下各一條金線。原點在中心 */
export function addHighlight(scene: Phaser.Scene, w: number, h: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics(), half = w / 2;
  const band = (color: number, alpha: number, y: number, t: number) => {
    g.fillGradientStyle(color, color, color, color, 0, alpha, 0, alpha).fillRect(-half, y, half, t);
    g.fillGradientStyle(color, color, color, color, alpha, 0, alpha, 0).fillRect(0, y, half, t);
  };
  band(0xc8662a, 0.75, -h / 2, h); band(0xf0bd4a, 1, -h / 2 - 1, 2); band(0xf0bd4a, 1, h / 2 - 1, 2);
  return g;
}

/** 夜色廟埕：以 4 像素為單位繪製，和地圖一致 */
export function drawNight(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  [0x1b2148, 0x232a58, 0x2c3468, 0x3a3f78, 0x4d4a86].forEach((c, i) => g.fillStyle(c).fillRect(0, i * 72, VIEW.width, 72));
  const noise = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < 46; i++) g.fillStyle(0xf6f1e4, 0.35 + (i % 4) * 0.15).fillRect(Math.floor(noise(i) * 320) * 4, Math.floor(noise(i + 99) * 56) * 4, 4, 4);
  g.fillStyle(0xf7e7b0);
  for (let dy = -9; dy < 9; dy++) { const h = Math.round(Math.sqrt(81 - (dy + 0.5) ** 2)); g.fillRect(640 - h * 4, 100 + dy * 4, h * 8, 4); }
  g.fillStyle(0x181c3c);
  for (let x = 0; x < 320; x++) {
    const u = Math.abs(x - 160) / 84;
    const top = u < 1 ? 58 + Math.round(12 * u - 12 * u ** 6) : 80 + Math.round(5 * Math.sin(x * 0.19) + 3 * Math.sin(x * 0.47));
    g.fillRect(x * 4, top * 4, 4, (92 - top) * 4);
  }
  g.fillStyle(0x6d6878).fillRect(0, 364, VIEW.width, 356);
  for (let row = 0, y = 364; y < 520; row++) {
    const h = 16 + row * 8;
    g.fillStyle(row % 2 ? 0x777184 : 0x827b8c).fillRect(0, y, VIEW.width, h - 4);
    for (let x = (row % 2) * 60 - 20; x < VIEW.width; x += 120 + row * 20) g.fillStyle(0x5b566a).fillRect(x, y, 4, h - 4);
    y += h;
  }
  return g;
}

/** 道具圖：有原畫的用原畫，其餘用像素圖放大。(x, y) 為中心 */
export function itemArt(scene: Phaser.Scene, id: string, x: number, y: number, size: number): Phaser.GameObjects.Image {
  const drawn = scene.textures.exists(`art_${id}`), image = scene.add.image(x, y, drawn ? `art_${id}` : `item_${id}`);
  return image.setScale(size / Math.max(image.width, image.height)).setOrigin(0.5, drawn ? 0.5 : 0.67);
}

const MOSAIC = 70;
/** 畫面逐漸化成大格像素（out），或從像素中浮現（in） */
export function mosaic(scene: Phaser.Scene, way: 'in' | 'out', duration: number, delay = 0): void {
  const { external } = scene.cameras.main.filters, filter = external.addPixelate(way === 'in' ? MOSAIC : 0);
  scene.tweens.add({
    targets: filter, amount: way === 'in' ? 0 : MOSAIC, duration, delay, ease: way === 'in' ? 'Cubic.easeOut' : 'Cubic.easeIn',
    onComplete: () => { if (way === 'in') external.remove(filter); },
  });
}
