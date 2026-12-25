import Phaser from 'phaser';
import { sfx } from '../sound';
import type { SkillId } from '../systems/battle';
import { RES, ZOOM } from '../ui';
import { walkTo } from './walk';

interface Spot { x: number; y: number }
const FX = 8003, CLOSE_UP = 1.3, WAIT_RANGE = 62;
/** walk：從暗處一步步走出來；leap：從遠處飛撲過來。color 為腳下光圈與化成的光 */
const STYLE: Record<SkillId, { way: 'walk' | 'leap'; color: number; air: number[] }> = {
  general_blue: { way: 'walk', color: 0x7fc4ff, air: [0xbfe4ff, 0x7fb4f0, 0xffffff] },
  lantern_child: { way: 'walk', color: 0xffd070, air: [0xffe9a8, 0xffb040] },
  judge: { way: 'walk', color: 0xb9a0ff, air: [0x3a3050, 0x7a68b0, 0xe8e0ff] },
  general_red: { way: 'walk', color: 0xff8a50, air: [0xffc060, 0xff6a3a] },
  general_green: { way: 'walk', color: 0x6ae09a, air: [0x5ae08a, 0xffe08a] },
  tiger: { way: 'leap', color: 0xffb040, air: [0xe0c890, 0xb09468] },
};

/** 官將第一次現身：走出來或撲過來，站在主角身邊說話，最後化成光回應召請 */
export class ArriveAct {
  readonly man: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  /** 還沒跳完的路；主角走得快時，下一段要等這一段落地 */
  private moving: Promise<void> = Promise.resolve();
  private leaving = false;

  constructor(private readonly scene: Phaser.Scene, private readonly id: SkillId, at: Spot) {
    if (!scene.textures.exists('fx_px')) scene.make.graphics({}, false).fillStyle(0xffffff).fillRect(0, 0, 3, 3).generateTexture('fx_px', 3, 3);
    this.shadow = scene.add.ellipse(at.x, at.y - 1, 22, 7, 0x000000, 0.4).setDepth(at.y - 1);
    this.man = scene.add.image(at.x, at.y, id, 0).setOrigin(0.5, 1).setDepth(at.y);
  }

  async arrive(boy: Spot): Promise<void> {
    const { scene, man, shadow } = this, { cameras: { main: camera } } = scene, spot = { x: man.x, y: man.y }, side = Math.sign(spot.x - boy.x) || 1, style = STYLE[this.id];
    man.setVisible(false);
    shadow.setVisible(false);
    camera.stopFollow();
    camera.pan((boy.x + spot.x) / 2, spot.y - 18, 600, 'Sine.easeInOut');
    camera.zoomTo(ZOOM * RES * CLOSE_UP, 600, 'Sine.easeInOut');
    await this.wait(500);
    if (style.way === 'walk') {
      // 四周先暗下來，一陣風帶著光點吹過，人影才從暗處走近
      const dark = scene.add.rectangle(camera.midPoint.x, camera.midPoint.y, 700, 500, 0x05060f).setAlpha(0).setDepth(FX - 2);
      scene.tweens.add({ targets: dark, alpha: 0.5, duration: 400 });
      const wind = scene.add.particles(0, 0, 'fx_px', {
        x: spot.x + side * 90, y: { min: spot.y - 52, max: spot.y + 6 }, speedX: { min: -side * 260, max: -side * 150 }, speedY: { min: -8, max: 8 },
        lifespan: 1100, scaleX: { min: 2, max: 4 }, scaleY: 0.35, alpha: { start: 0.8, end: 0 }, tint: style.air, frequency: 22,
      }).setDepth(FX);
      await this.wait(450);
      man.setPosition(spot.x + side * 60, spot.y).setVisible(true).setAlpha(0).setTint(0x0a0c18).setTintMode(Phaser.TintModes.FILL).setDepth(FX - 1);
      shadow.setPosition(man.x, spot.y - 1).setVisible(true);
      scene.tweens.add({ targets: man, alpha: 1, duration: 350 });
      man.setFlipX(side < 0);
      // 前半段還在暗處，走近了才看得清楚
      const step = () => { sfx('hit', 0.1); this.spray(man.x, spot.y - 2, [0xc9b48f, 0x8a7560], 3, 26); };
      await walkTo(scene, man, shadow, { x: spot.x + side * 34, y: spot.y }, 48, step);
      man.clearTint().setTintMode(Phaser.TintModes.MULTIPLY).setTint(0x8890b8);
      scene.tweens.add({ targets: dark, alpha: 0, duration: 700, onComplete: () => dark.destroy() });
      await walkTo(scene, man, shadow, { x: spot.x + side * 16, y: spot.y }, 48, step);
      man.clearTint();
      await walkTo(scene, man, shadow, spot, 48, step);
      wind.stop();
      scene.time.delayedCall(1200, () => wind.destroy());
      man.setDepth(spot.y);
    } else {
      man.setPosition(spot.x + side * 150, spot.y - 30).setVisible(true).setDepth(FX);
      shadow.setPosition(man.x, spot.y - 1).setVisible(true);
      // 半空中留下殘影
      const trail = scene.time.addEvent({ delay: 45, loop: true, callback: () => {
        const t = scene.add.image(man.x, man.y, this.id, 0).setOrigin(0.5, man.originY).setFlipX(man.flipX).setAlpha(0.45).setTint(0xffc060).setDepth(FX - 1);
        scene.tweens.add({ targets: t, alpha: 0, duration: 260, onComplete: () => t.destroy() });
      } });
      await this.hop(spot.x, spot.y, 60, 480);
      trail.remove();
      man.setDepth(spot.y);
      sfx('hit', 0.6);
      this.spray(spot.x, spot.y - 2, style.air, 34, 110);
      // 落地後壓低身子，再站起來
      await this.tween({ targets: man, scaleY: 0.72, scaleX: 1.16, duration: 90, yoyo: true });
    }
    if (style.way === 'leap') camera.shake(200, 0.0009);
    this.ring(spot.x, spot.y - 1, 3.4);
    await this.wait(80);
    if (style.way === 'leap') this.ring(spot.x, spot.y - 1, 5);
    await this.wait(350);
  }

  /** 跳在前面帶路：分成幾小步，落在 to */
  lead(to: Spot, boy: Spot): void { this.moving = this.moving.then(() => this.hopTo(to, boy)); }

  private async hopTo(to: Spot, boy: Spot): Promise<void> {
    const { x, y } = this.man, steps = Math.max(1, Math.round(Phaser.Math.Distance.Between(x, y, to.x, to.y) / 30));
    this.idle(false);
    for (let i = 1; i <= steps; i++) {
      // 離主角太遠就停下來等，免得跑出畫面
      if (this.tooFar(boy)) {
        this.idle(true);
        while (this.tooFar(boy)) await this.wait(120);
        this.idle(false);
      }
      await this.hop(x + ((to.x - x) * i) / steps, y + ((to.y - y) * i) / steps, 12, 190);
      this.spray(this.man.x, this.man.y - 2, STYLE[this.id].air, 5, 40);
    }
    this.idle(true);
  }

  private tooFar(boy: Spot): boolean { return !this.leaving && Phaser.Math.Distance.Between(this.man.x, this.man.y, boy.x, boy.y) > WAIT_RANGE; }

  /** 等主角跟上時，原地輕輕跳著 */
  idle(on: boolean): void {
    this.scene.tweens.killTweensOf(this.man);
    this.man.setOrigin(0.5, 1).setScale(1);
    if (on) this.scene.tweens.add({ targets: this.man, originY: 1.14, duration: 170, yoyo: true, repeat: -1, repeatDelay: 420, ease: 'Quad.easeOut', onUpdate: () => this.man.updateDisplayOrigin() });
  }

  /** 化成光，飛到主角身上 */
  async leave(boy: Spot): Promise<void> {
    const { scene, man, shadow } = this, { color } = STYLE[this.id], chest = { x: boy.x, y: boy.y - 12 };
    this.leaving = true;
    await this.moving;
    this.idle(false);
    sfx('thread', 0.6);
    this.spray(man.x, man.y - 14, [color, 0xffffff], 22, 45, -60);
    scene.tweens.add({ targets: [man, shadow], alpha: 0, duration: 420 });
    for (let i = 0; i < 14; i++) {
      const dot = scene.add.rectangle(man.x + Phaser.Math.Between(-9, 9), man.y - Phaser.Math.Between(4, 26), 3, 3, i % 3 ? color : 0xffffff).setDepth(FX).setAlpha(0);
      scene.tweens.add({ targets: dot, alpha: 1, y: dot.y - 10, duration: 200, delay: i * 25, onComplete: () => scene.tweens.add({ targets: dot, ...chest, duration: 340, ease: 'Quad.easeIn', onComplete: () => dot.destroy() }) });
    }
    await this.wait(820);
    this.ring(boy.x, boy.y - 2, 3);
    this.spray(chest.x, chest.y, [color, 0xffffff], 14, 50, -40);
    await this.wait(300);
    this.destroy();
  }

  /** 鏡頭回到主角身上 */
  async release(boy: Spot): Promise<void> {
    const { main: camera } = this.scene.cameras;
    if (camera.zoom === ZOOM * RES) return;
    camera.pan(boy.x, boy.y - 12, 450, 'Sine.easeInOut');
    camera.zoomTo(ZOOM * RES, 450, 'Sine.easeInOut');
    await this.wait(480);
  }

  destroy(): void { this.scene.tweens.killTweensOf(this.man); this.man.destroy(); this.shadow.destroy(); }

  /** 跳一步：影子貼著地面，身體用原點抬高 */
  private hop(x: number, y: number, height: number, duration: number): Promise<void> {
    const { man, shadow } = this, from = { x: man.x, y: man.y };
    if (Math.abs(x - man.x) > 2) man.setFlipX(x > man.x);
    return new Promise((done) => this.scene.tweens.addCounter({ from: 0, to: 1, duration, onUpdate: (t) => {
      const k = t.getValue() ?? 1, gx = Phaser.Math.Linear(from.x, x, k), gy = Phaser.Math.Linear(from.y, y, k);
      man.setPosition(gx, gy).setOrigin(0.5, 1 + (Math.sin(Math.PI * k) * height) / man.height);
      if (man.depth < FX - 2) man.setDepth(gy);
      shadow.setPosition(gx, gy - 1).setDepth(gy - 1);
    }, onComplete: () => { man.setPosition(x, y).setOrigin(0.5, 1); shadow.setPosition(x, y - 1); done(); } }));
  }

  private ring(x: number, y: number, scale: number): void {
    const ring = this.scene.add.ellipse(x, y, 20, 7).setStrokeStyle(1.5, STYLE[this.id].color).setDepth(y - 1);
    this.scene.tweens.add({ targets: ring, scale, alpha: 0, duration: 420, onComplete: () => ring.destroy() });
  }

  private spray(x: number, y: number, tint: number[], count: number, speed: number, gravityY = 160): void {
    const p = this.scene.add.particles(x, y, 'fx_px', { lifespan: { min: 300, max: 700 }, speed: { min: speed * 0.3, max: speed }, angle: { min: 180, max: 360 }, gravityY, scale: { start: 1, end: 0.3 }, alpha: { start: 1, end: 0 }, tint, emitting: false }).setDepth(FX);
    p.explode(count);
    this.scene.time.delayedCall(900, () => p.destroy());
  }

  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> { return new Promise((done) => this.scene.tweens.add({ ...config, onComplete: () => done() })); }
  private wait(ms: number): Promise<void> { return new Promise((done) => this.scene.time.delayedCall(ms, done)); }
}
