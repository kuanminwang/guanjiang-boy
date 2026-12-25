import Phaser from 'phaser';

interface Spot { x: number; y: number }
/** 腿的範圍（左、右）與抬腳高度；判官穿長袍，只看得到鞋子 */
const LEGS = [7, 18], LEG_W = 7, STEP_MS = 130;
/** 臉的範圍：官將只畫了正面，走路時把五官往前進方向移，看起來就是側著臉 */
const FACE = { x: 12, w: 8, turn: 2 }, FACE_ROWS: Record<string, [number, number]> = { lantern_child: [16, 3], judge: [12, 4] };

/** 官將的像素圖只有站姿；用它拼出走路的畫面：前三格朝左（站、抬左腳、抬右腳），中間三格朝右，最後三格朝正面 */
function walkSheet(scene: Phaser.Scene, id: string): string {
  const key = `${id}_walk`;
  if (scene.textures.exists(key)) return key;
  const image = scene.textures.get(id).getSourceImage() as HTMLImageElement, sheet = scene.textures.createCanvas(key, 288, 32)!, { context: c } = sheet;
  const robe = id === 'judge', top = robe ? 28 : 26, lift = robe ? 1 : 2, [fy, fh] = FACE_ROWS[id] ?? [11, 5];
  c.imageSmoothingEnabled = false;
  for (let i = 0; i < 9; i++) {
    const x = i * 32, f = i % 3, left = i < 3;
    c.drawImage(image, 0, 0, 32, 32, x, 0, 32, 32);
    if (f) {
      const leg = LEGS[f - 1];
      c.clearRect(x + leg, top, LEG_W, 32 - top);
      c.drawImage(image, leg, top + lift, LEG_W, 32 - top - lift, x + leg, top, LEG_W, 32 - top - lift);
      // 身體跟著往上一點，走起來才有重量
      c.clearRect(x, 0, 32, top - 1);
      c.drawImage(image, 0, 0, 32, top, x, -1, 32, top);
    }
    if (i < 6) {
      const y = fy - (f ? 1 : 0), w = FACE.w - FACE.turn;
      // 判官半黑半白，空出來的地方留著原本的顏色；其他人補上膚色
      if (!robe) c.drawImage(image, FACE.x, fy + (id === 'lantern_child' ? 1 : 4), 1, 1, x + FACE.x, y, FACE.w, fh);
      c.drawImage(image, FACE.x + (left ? FACE.turn : 0), fy, w, fh, x + FACE.x + (left ? 0 : FACE.turn), y, w, fh);
    }
    sheet.add(i, 0, x, 0, 32, 32);
  }
  sheet.refresh();
  sheet.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return key;
}

/** 一步一步走到 to；onStep 在每次腳踩下時呼叫 */
export function walkTo(scene: Phaser.Scene, man: Phaser.GameObjects.Image, shadow: Phaser.GameObjects.Ellipse, to: Spot, speed = 55, onStep?: () => void): Promise<void> {
  const id = man.texture.key, from = { x: man.x, y: man.y }, duration = (Phaser.Math.Distance.Between(from.x, from.y, to.x, to.y) / speed) * 1000;
  // 圖若已經左右翻轉，要用另一邊的畫面
  const row = to.x > from.x !== man.flipX ? 3 : 0;
  let last = -1;
  man.setTexture(walkSheet(scene, id), row);
  return new Promise((done) => scene.tweens.addCounter({ from: 0, to: 1, duration, onUpdate: (t) => {
    const k = t.getValue() ?? 1, beat = Math.floor((k * duration) / STEP_MS);
    man.setPosition(Phaser.Math.Linear(from.x, to.x, k), Phaser.Math.Linear(from.y, to.y, k));
    shadow.setPosition(man.x, man.y - 1);
    if (beat === last) return;
    last = beat;
    man.setFrame(row + [1, 0, 2, 0][beat % 4]);
    if (beat % 2) onStep?.();
  }, onComplete: () => { man.setPosition(to.x, to.y).setTexture(id, 0); shadow.setPosition(to.x, to.y - 1); done(); } }));
}

/** 原地抬腳、重重踩下 */
export async function stomp(scene: Phaser.Scene, men: Phaser.GameObjects.Image[]): Promise<void> {
  const ids = men.map((m) => m.texture.key);
  men.forEach((m, i) => m.setTexture(walkSheet(scene, ids[i]), i % 2 ? 7 : 8));
  await new Promise<void>((done) => scene.time.delayedCall(300, done));
  men.forEach((m, i) => m.setTexture(ids[i], 0));
}
