import Phaser from 'phaser';
import skills from './data/skills.json';
import type { EnemyId, SkillId } from './systems/battle';

type G = Phaser.GameObjects.Graphics;
type P = [number, number];
/** 全遊戲介面共用的配色與雕花框，取自玩家提供的設計圖 */
const C = { edge: 0x1d0f0d, gold: 0xc39a61, goldHi: 0xecd0a0, goldLo: 0x8d6638, fill: 0x2f1b1f, fillLo: 0x26151a, faint: 0x7a4038 };

const poly = (g: G, pts: P[]) => g.fillPoints(pts.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true, true);
const path = (g: G, pts: P[]) => { g.beginPath().moveTo(...pts[0]); pts.slice(1).forEach((p) => g.lineTo(...p)); g.strokePath(); };

/** 雕花角：鏤空的金色三角。原點在外框的角，sx、sy 決定往哪邊長 */
function corner(g: G, x: number, y: number, sx: number, sy: number, k: number): void {
  const at = (pts: number[]): P[] => { const out: P[] = []; for (let i = 0; i < pts.length; i += 2) out.push([x + pts[i] * sx * k, y + pts[i + 1] * sy * k]); return out; };
  const shape = [2, 2, 40, 2, 34, 8, 27, 8, 25, 12, 19, 12, 17, 16, 12, 17, 11, 21, 8, 22, 2, 28];
  g.fillStyle(C.edge); poly(g, at(shape.map((v) => v + 1.4)));
  g.fillStyle(C.gold); poly(g, at(shape));
  // 回紋鏤空
  g.lineStyle(1.5 * k, C.edge);
  path(g, at([6, 13, 6, 6, 13, 6, 13, 10, 9.5, 10]));
  path(g, at([17, 9, 17, 5.5, 23, 5.5, 23, 9]));
  path(g, at([26.5, 5.5, 32, 5.5]));
  path(g, at([6, 16.5, 10, 16.5, 10, 13.5, 14, 13.5]));
  path(g, at([5.5, 19.5, 5.5, 23]));
  g.lineStyle(1 * k, C.goldHi);
  path(g, at([39, 2.8, 3, 2.8, 3, 27]));
}

/** 圓角金框牌匾，四角雕花 */
export function drawPlaque(g: G, x: number, y: number, w: number, h: number, k = 1, fill = C.fill, fillLo = fill === C.fill ? C.fillLo : fill): G {
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x - 1, y + 2, w + 2, h + 1, 8);
  g.fillStyle(C.edge).fillRoundedRect(x - 1, y - 1, w + 2, h + 2, 7);
  g.fillStyle(C.goldLo).fillRoundedRect(x, y, w, h, 6);
  g.fillStyle(C.goldHi).fillRoundedRect(x, y, w, h - 1.5, 6);
  g.fillStyle(C.gold).fillRoundedRect(x + 0.8, y + 1.6, w - 1.6, h - 3.2, 5);
  g.fillStyle(C.edge).fillRoundedRect(x + 3.6, y + 3.6, w - 7.2, h - 7.2, 4);
  g.fillGradientStyle(fill, fill, fillLo, fillLo).fillRect(x + 5, y + 5, w - 10, h - 10);
  for (const sx of [1, -1]) for (const sy of [1, -1]) corner(g, sx > 0 ? x : x + w, sy > 0 ? y : y + h, sx, sy, k);
  return g;
}

/** 對話框、選單等大面板；雕花大小跟著面板高度 */
export const drawFrame = (g: G, x: number, y: number, w: number, h: number): G => drawPlaque(g, x, y, w, h, h >= 300 ? 1.7 : h >= 170 ? 1.25 : 0.9);
/** 名牌、小標籤與面板裡的小框 */
export const drawLabel = (g: G, x: number, y: number, w: number, h: number, fill = C.fill): G => drawPlaque(g, x, y, w, h, h >= 200 ? 0.9 : 0.65, fill);
export const PLATE_RED = 0x8a2a28;
export const GOLD = C.gold;

/** 頭像的方框，角落有小回紋 */
export function drawAvatarFrame(g: G, x: number, y: number, s: number): G {
  g.lineStyle(2.4, C.gold).strokeRect(x, y, s, s).lineStyle(1, C.edge).strokeRect(x + 2, y + 2, s - 4, s - 4).strokeRect(x - 2, y - 2, s + 4, s + 4);
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    const ox = sx > 0 ? x : x + s, oy = sy > 0 ? y : y + s, at = (a: number, b: number): P => [ox + a * sx, oy + b * sy];
    g.fillStyle(C.edge); poly(g, [at(0, 0), at(15, 0), at(15, 5.5), at(10.5, 5.5), at(10.5, 10.5), at(5.5, 10.5), at(5.5, 15), at(0, 15)]);
    g.fillStyle(C.gold); poly(g, [at(0, 0), at(14, 0), at(14, 4), at(9, 4), at(9, 9), at(4, 9), at(4, 14), at(0, 14)]);
    g.lineStyle(1.1, C.edge); path(g, [at(2.5, 7), at(2.5, 2.5), at(7, 2.5), at(7, 6), at(5, 6)]);
  }
  return g;
}

/** 兩端尖角的血條，可只填滿一部分 */
function hexagon(g: G, x: number, y: number, w: number, h: number, ratio = 1): void {
  const bevel = h * 0.55, end = w * Phaser.Math.Clamp(ratio, 0, 1), mid = y + h / 2;
  if (end <= 0) return;
  const half = (t: number) => (Math.min(1, t / bevel, (w - t) / bevel) * h) / 2;
  const stops = [...[0, bevel, w - bevel].filter((t) => t < end), end];
  poly(g, [...stops.map((t): P => [x + t, mid - half(t)]), ...stops.reverse().map((t): P => [x + t, mid + half(t)])]);
}
export function drawBar(g: G, x: number, y: number, w: number, h: number, ratio: number, color: number, light: number): G {
  g.fillStyle(C.edge); hexagon(g, x - 1.5, y - 1.5, w + 3, h + 3);
  g.fillStyle(C.gold); hexagon(g, x, y, w, h);
  g.fillStyle(0x190d10); hexagon(g, x + 3, y + 2.2, w - 6, h - 4.4);
  g.fillStyle(color); hexagon(g, x + 5, y + 3.6, w - 10, h - 7.2, ratio);
  g.fillStyle(light, 0.55); hexagon(g, x + 8, y + 5, w - 16, (h - 7.2) * 0.38, ratio);
  return g;
}

/** 等級的金色小牌 */
export function drawBadge(g: G, x: number, y: number, w: number, h: number): G {
  const c = 7, oct = (d: number): P[] => [[x + c + d, y + d], [x + w - c - d, y + d], [x + w - d, y + c + d], [x + w - d, y + h - c - d], [x + w - c - d, y + h - d], [x + c + d, y + h - d], [x + d, y + h - c - d], [x + d, y + c + d]];
  g.fillStyle(C.edge); poly(g, oct(-1.5));
  g.fillStyle(0xe9c878); poly(g, oct(0));
  g.fillStyle(0x8a6527); poly(g, oct(1.8));
  g.fillStyle(0xd6b05c); poly(g, oct(2.8));
  g.fillStyle(0xf2d68e, 0.6).fillRect(x + 9, y + 4, w - 18, 5);
  return g.fillStyle(0x6b4a1c).fillCircle(x + 8.5, y + h / 2, 1.8).fillCircle(x + w - 8.5, y + h / 2, 1.8);
}

/** 牌匾底紋：淡淡的祥雲 */
export function drawCloud(g: G, x: number, y: number): G {
  g.lineStyle(1.5, C.faint, 0.6);
  const arc = (cx: number, cy: number, r: number, a: number, b: number) => g.beginPath().arc(x + cx, y + cy, r, Phaser.Math.DegToRad(a), Phaser.Math.DegToRad(b)).strokePath();
  arc(62, 12, 11, 150, 420); arc(63, 13, 6, 0, 290); arc(44, 18, 9, 170, 330); arc(80, 20, 8, 250, 450); arc(28, 19, 8, 190, 340);
  path(g, [[x, y + 15], [x + 12, y + 20], [x + 21, y + 18]]);
  path(g, [[x, y + 15], [x + 16, y + 25], [x + 40, y + 25], [x + 56, y + 29], [x + 82, y + 28]]);
  return g;
}

/** 平安符小圖，原點在中心 */
export function drawCharm(g: G): G {
  g.lineStyle(1.6, 0xd8493a).lineBetween(0, -14, 0, -19);
  g.fillStyle(C.edge); poly(g, [[-7.5, -10], [-3.5, -15], [3.5, -15], [7.5, -10], [7.5, 14], [-7.5, 14]]);
  g.fillStyle(0xf0b63e); poly(g, [[-6, -9.5], [-3, -13.5], [3, -13.5], [6, -9.5], [6, 12.5], [-6, 12.5]]);
  g.fillStyle(0xffd97a).fillRect(-6, -9, 1.6, 21);
  g.lineStyle(1.4, 0xb8322a).strokeRect(-3.4, -7, 6.8, 17).lineBetween(0, -5, 0, 8).lineBetween(-2, -2.5, 2, -2.5).lineBetween(-2, 1.5, 2, 1.5).lineBetween(-2, 5.5, 2, 5.5);
  return g;
}

/** 目標前面發亮的金色菱形 */
export function drawGem(g: G, x: number, y: number): G {
  const diamond = (r: number): P[] => [[x, y - r], [x + r, y], [x, y + r], [x - r, y]];
  for (const [r, a] of [[18, 0.1], [15.5, 0.16]]) { g.fillStyle(0xff9a2e, a); poly(g, diamond(r)); }
  for (const [r, c] of [[12.5, C.edge], [11.5, 0xe9c06a], [9, 0x5a3210], [7.6, 0xf5b91e], [5, 0xffe066]]) { g.fillStyle(c); poly(g, diamond(r)); }
  return g;
}

/** 鍵帽 */
export function drawKey(g: G, x: number, y: number, w: number, h: number): G {
  g.fillStyle(C.edge).fillRoundedRect(x - 1, y - 1, w + 2, h + 2, 5);
  g.fillStyle(C.gold).fillRoundedRect(x, y, w, h, 4.5);
  g.fillStyle(C.edge).fillRoundedRect(x + 1.8, y + 1.8, w - 3.6, h - 3.6, 3.2);
  return g.fillStyle(0x40302a).fillRoundedRect(x + 2.8, y + 2.8, w - 5.6, h - 5.6, 2.6);
}

/** 各立繪上臉部的正方形範圍 */
const FACES: Record<EnemyId | SkillId | 'boy', { x: number; y: number; size: number }> = {
  boy: { x: 38, y: 0, size: 283 },
  paper: { x: 85, y: 6, size: 250 },
  ghost_food: { x: 50, y: 10, size: 300 },
  ghost_hair: { x: 158, y: 60, size: 270 },
  ghost_redcap: { x: 22, y: 0, size: 286 },
  ghost_shroud: { x: 100, y: 48, size: 265 },
  boss_chair: { x: 58, y: 0, size: 280 },
  boss_lintou: { x: 200, y: 85, size: 220 },
  boss_chen: { x: 155, y: 0, size: 275 },
  lantern_child: { x: 220, y: 95, size: 195 },
  general_blue: { x: 195, y: 80, size: 180 },
  judge: { x: 200, y: 35, size: 170 },
  tiger: { x: 228, y: 50, size: 175 },
  general_red: { x: 160, y: 80, size: 185 },
  general_green: { x: 210, y: 90, size: 180 },
};
/** 方形頭像：我方紅底，對手藍紫底；shade 時只剩剪影 */
export function addAvatar(scene: Phaser.Scene, id: EnemyId | SkillId | 'boy', x: number, y: number, size: number, shade = false): Phaser.GameObjects.GameObject[] {
  const { x: fx, y: fy, size: fs } = FACES[id], k = size / fs, [top, low] = shade ? [0x4a3a3e, 0x33272b] : id === 'boy' || id in skills ? [0xa8332c, 0x741d20] : [0x5a5f9c, 0x2c2e58];
  return [
    scene.add.graphics().fillGradientStyle(top, top, low, low).fillRect(x, y, size, size),
    scene.add.image(x - fx * k, y - fy * k, `portrait_${id}`).setOrigin(0).setScale(k).setCrop(fx, fy, fs, fs).setTint(shade ? 0x140c0e : 0xffffff),
    drawAvatarFrame(scene.add.graphics(), x, y, size),
  ];
}
