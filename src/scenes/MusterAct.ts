import Phaser from 'phaser';
import { sfx } from '../sound';
import type { SkillId } from '../systems/battle';
import { RES, ZOOM } from '../ui';
import { stomp, walkTo } from './walk';

/** 官將相對首領的站位：圍成半圈，前面的缺口留給小男孩 */
export const SPOTS: Record<number, [number, number][]> = {
  3: [[-42, 18], [42, 18], [-34, 48]],
  6: [[-36, 10], [36, 10], [-56, 34], [56, 34], [-34, 58], [34, 58]],
};
export const BOY_SPOT: [number, number] = [0, 48];
const CLOSE_UP = 1.3, FX = 8003;

/** 打贏首領後回到地圖：官將走近（虎爺飛撲） → 一起踏地 → 震散最後的煞氣，然後留在原地說話 */
export class MusterAct {
  constructor(private readonly scene: Phaser.Scene) {
    if (!scene.textures.exists('fx_px')) scene.make.graphics({}, false).fillStyle(0xffffff).fillRect(0, 0, 3, 3).generateTexture('fx_px', 3, 3);
  }

  async play(ids: readonly SkillId[], her: Phaser.GameObjects.Sprite, boy: { x: number; y: number }): Promise<void> {
    const { scene } = this, { add, tweens, cameras: { main: camera } } = scene, { x, y } = her;
    // 她身上還纏著煞氣
    const smoke = add.particles(x, y - 6, 'fx_px', {
      x: { min: -11, max: 11 }, y: { min: -14, max: 4 }, lifespan: 900, speedY: { min: -34, max: -14 }, speedX: { min: -8, max: 8 },
      scale: { start: 1.7, end: 0.4 }, alpha: { start: 0.75, end: 0 }, tint: [0x1a1020, 0x4a2a5e, 0x7a3f9a], frequency: 34, advance: 900,
    }).setDepth(y + 1);
    camera.stopFollow();
    camera.pan(x, y + 22, 700, 'Sine.easeInOut');
    camera.zoomTo(ZOOM * RES * CLOSE_UP, 700, 'Sine.easeInOut');
    await this.wait(850);

    // 官將從兩旁走近，只有虎爺是飛撲進來
    const men: Phaser.GameObjects.Image[] = [], walking: Promise<void>[] = [];
    for (const [i, id] of ids.entries()) {
      const [dx, dy] = SPOTS[ids.length][i], px = x + dx, py = y + dy, side = Math.sign(dx), leap = id === 'tiger';
      const shadow = add.ellipse(px + side * 64, py - 1, 22, 7, 0x000000, 0.4).setDepth(py - 1).setAlpha(0);
      const man = add.image(px + side * 64, py, id, 0).setOrigin(0.5, 1).setDepth(leap ? FX : py).setAlpha(0);
      men.push(man);
      tweens.add({ targets: [man, shadow], alpha: 1, duration: 300 });
      walking.push(leap ? this.leap(man, shadow, px, py) : walkTo(scene, man, shadow, { x: px, y: py }, 58, () => sfx('hit', 0.06)));
      await this.wait(ids.length > 3 ? 160 : 260);
    }
    await Promise.all(walking);
    await this.wait(300);

    // 一起抬腳、踏地，金光往她收攏
    await stomp(scene, men);
    sfx('hit', 0.6);
    camera.shake(260, 0.0014);
    for (const m of men) this.spray(m.x, m.y - 2, [0xffd75a, 0xc9b48f], 10, 70);
    const circle = add.ellipse(x, y + 14, 150, 92).setStrokeStyle(3, 0xffd75a).setDepth(y - 2);
    const beams = add.graphics().setDepth(y - 2);
    for (const m of men) beams.lineStyle(2, 0xffe9a8, 0.9).lineBetween(m.x, m.y - 2, x, y - 2);
    tweens.add({ targets: circle, scale: 0.12, y, duration: 520, ease: 'Cubic.easeIn' });
    tweens.add({ targets: her, x: x + 1, duration: 40, yoyo: true, repeat: 6 });
    await this.wait(520);

    // 煞氣炸開散去，她跪了下來
    circle.destroy();
    smoke.stop();
    this.spray(x, y - 12, [0x4a2a5e, 0x7a3f9a, 0xffe08a], 46, 120, -20);
    // 只用往外擴散的光圈，不用實心白光，免得把她整個蓋住
    this.ring(x, y - 2, 4);
    this.ring(x, y - 2, 6.5);
    tweens.add({ targets: beams, alpha: 0, duration: 400, onComplete: () => beams.destroy() });
    sfx('thread');
    her.setX(x);
    // 煞氣散了，椅姑不再是兇的樣子
    if (her.texture.key === 'boss_chair') her.setTexture('chair_calm');
    tweens.add({ targets: her, scaleY: 0.86, duration: 260, ease: 'Quad.easeOut' });
    await this.wait(1000);
    smoke.destroy();
    camera.pan(boy.x, boy.y - 12, 600, 'Sine.easeInOut');
    camera.zoomTo(ZOOM * RES, 600, 'Sine.easeInOut');
    await this.wait(650);
  }

  /** 虎爺：縱身一躍，落地揚沙 */
  private async leap(man: Phaser.GameObjects.Image, shadow: Phaser.GameObjects.Ellipse, px: number, py: number): Promise<void> {
    const from = man.x;
    await this.wait(420);
    await new Promise<void>((done) => this.scene.tweens.addCounter({ from: 0, to: 1, duration: 420, onUpdate: (t) => {
      const k = t.getValue() ?? 1;
      man.setPosition(Phaser.Math.Linear(from, px, k), py - Math.sin(Math.PI * k) * 46);
      shadow.setX(man.x);
    }, onComplete: () => { man.setPosition(px, py).setDepth(py); shadow.setX(px); done(); } }));
    sfx('hit', 0.35);
    this.scene.cameras.main.shake(110, 0.0008);
    this.spray(px, py - 2, [0xc9b48f, 0x8a7560], 14, 65);
    this.ring(px, py - 1, 2.2);
  }

  private ring(x: number, y: number, scale: number): void {
    const ring = this.scene.add.ellipse(x, y, 20, 7).setStrokeStyle(1.5, 0xffd75a).setDepth(y - 1);
    this.scene.tweens.add({ targets: ring, scale, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
  }

  private spray(x: number, y: number, tint: number[], count: number, speed: number, gravityY = 160): void {
    const p = this.scene.add.particles(x, y, 'fx_px', { lifespan: { min: 300, max: 700 }, speed: { min: speed * 0.3, max: speed }, angle: { min: 180, max: 360 }, gravityY, scale: { start: 1, end: 0.3 }, alpha: { start: 1, end: 0 }, tint, emitting: false }).setDepth(FX);
    p.explode(count);
    this.scene.time.delayedCall(900, () => p.destroy());
  }

  private wait(ms: number): Promise<void> { return new Promise((done) => this.scene.time.delayedCall(ms, done)); }
}
