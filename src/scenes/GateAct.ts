import Phaser from 'phaser';
import { sfx } from '../sound';
import { RES, ZOOM } from '../ui';
import { stomp, walkTo } from './walk';

export type GateStep = 'block' | 'arrive' | 'strike' | 'leave';
/** 內房門口、紅帽與損將軍的腳底位置 */
const DOOR = { x: 280, y: 224 }, GHOST = { x: 252, y: 215 }, GENERAL = { x: 204, y: 215 };
const FX = 8003, CLOSE_UP = 1.4;

/** 舊宅破門：紅帽擋門 → 損將軍走進來 → 撞散影子、門打開 → 鏡頭回到玩家身上 */
export class GateAct {
  private door: Phaser.GameObjects.Container;
  private bar: Phaser.GameObjects.Graphics;
  private ghost: Phaser.GameObjects.Image;
  private general: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Ellipse;
  private light: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    const { add } = scene, leaf = add.graphics();
    if (!scene.textures.exists('fx_px')) scene.make.graphics({}, false).fillStyle(0xffffff).fillRect(0, 0, 3, 3).generateTexture('fx_px', 3, 3);
    // 厚重的木門，把內房的缺口整個堵住
    leaf.fillStyle(0x1c1826).fillRect(-12, -60, 24, 61).fillStyle(0x6a3f2a).fillRect(-10, -58, 20, 57).fillStyle(0x84523a).fillRect(-10, -58, 5, 57).fillRect(-3, -58, 5, 57).fillRect(4, -58, 5, 57);
    leaf.fillStyle(0x3c2018).fillRect(-10, -50, 20, 3).fillRect(-10, -10, 20, 3);
    this.bar = add.graphics().fillStyle(0x1c1826).fillRect(-15, -34, 30, 9).fillStyle(0xb0763e).fillRect(-14, -33, 28, 7).fillStyle(0xd8a05a).fillRect(-14, -33, 28, 2);
    this.door = add.container(DOOR.x, DOOR.y, [leaf, this.bar]).setDepth(DOOR.y - 12);
    this.light = add.graphics().setDepth(FX - 1).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD).fillStyle(0xffd890, 0.3).fillPoints([[284, 170], [284, 222], [196, 244], [196, 180]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true).fillStyle(0xffe8b0, 0.6).fillRect(271, 168, 18, 56);
    this.shadow = add.ellipse(GENERAL.x, GENERAL.y, 28, 9, 0x000000, 0.45).setDepth(GENERAL.y - 1).setVisible(false);
    this.ghost = add.image(GHOST.x, GHOST.y, 'ghost_redcap', 0).setOrigin(0.5, 1).setDepth(GHOST.y);
    this.general = add.image(GENERAL.x, GENERAL.y, 'general_green', 0).setOrigin(0.5, 1).setDepth(FX).setVisible(false);
  }

  async play(step: GateStep, player: { x: number; y: number }): Promise<void> {
    const camera = this.scene.cameras.main;
    if (step === 'block') {
      camera.stopFollow();
      camera.pan(244, 196, 1000, 'Sine.easeInOut');
      camera.zoomTo(ZOOM * RES * CLOSE_UP, 1000, 'Sine.easeInOut');
      await this.wait(1150);
      // 往前一步，張開手擋住
      sfx('encounter');
      await this.tween({ targets: this.ghost, x: GHOST.x - 5, scaleX: 1.15, duration: 160, yoyo: true, repeat: 1 });
      await this.wait(250);
    } else if (step === 'arrive') {
      // 從暗處大步走過來，重重一站
      this.general.setPosition(GENERAL.x - 72, GENERAL.y).setDepth(GENERAL.y + 1).setVisible(true).setAlpha(0);
      this.shadow.setPosition(this.general.x, GENERAL.y - 1).setScale(1).setVisible(true).setAlpha(0);
      this.scene.tweens.add({ targets: [this.general, this.shadow], alpha: 1, duration: 350 });
      await walkTo(this.scene, this.general, this.shadow, GENERAL, 55, () => { sfx('hit', 0.14); this.spray(this.general.x, GENERAL.y - 2, [0xc9b48f, 0x8a7560], 4, 30); });
      await stomp(this.scene, [this.general]);
      sfx('hit', 0.6);
      camera.shake(300, 0.0012); // 鏡頭放大後，震動也會跟著放大
      this.spray(GENERAL.x, GENERAL.y - 2, [0xc9b48f, 0x8a7560], 26, 95);
      const ring = this.scene.add.ellipse(GENERAL.x, GENERAL.y, 24, 9).setStrokeStyle(2, 0xffd75a).setDepth(GENERAL.y - 1);
      this.scene.tweens.add({ targets: ring, scale: 4, alpha: 0, duration: 500, onComplete: () => ring.destroy() });
      this.scene.tweens.add({ targets: this.ghost, x: GHOST.x + 4, duration: 60, yoyo: true, repeat: 5 });
      await this.wait(800);
    } else if (step === 'strike') await this.strike(camera);
    else {
      sfx('thread');
      this.spray(this.general.x, this.general.y - 16, [0x5ae08a, 0xffe08a], 26, 45, -60);
      this.scene.tweens.add({ targets: [this.general, this.shadow, this.light], alpha: 0, duration: 500 });
      camera.pan(player.x, player.y, 800, 'Sine.easeInOut');
      camera.zoomTo(ZOOM * RES, 800, 'Sine.easeInOut');
      await this.wait(850);
      for (const o of [this.door, this.ghost, this.general, this.shadow, this.light]) o.destroy();
    }
  }

  private async strike(camera: Phaser.Cameras.Scene2D.Camera): Promise<void> {
    const { scene, general, ghost } = this;
    const move = (x: number, duration: number, ease = 'Linear') => {
      scene.tweens.add({ targets: this.shadow, x, duration, ease });
      return this.tween({ targets: general, x, duration, ease });
    };
    // 後退蓄力，腳下揚起塵土
    await move(GENERAL.x - 16, 420, 'Sine.easeOut');
    this.spray(GENERAL.x - 20, GENERAL.y - 2, [0xc9b48f, 0x8a7560], 12, 50);
    await this.wait(140);
    // 整個人撞上去，身後留下殘影
    sfx('summon');
    for (let i = 0; i < 4; i++) scene.time.delayedCall(i * 28, () => {
      const trail = scene.add.image(general.x, general.y, 'general_green', 0).setOrigin(0.5, 1).setDepth(general.depth - 1).setAlpha(0.5).setTint(0xffd890);
      scene.tweens.add({ targets: trail, alpha: 0, duration: 300, onComplete: () => trail.destroy() });
    });
    await move(GHOST.x - 14, 130, 'Quad.easeIn');
    sfx('hit');
    camera.shake(350, 0.0018);
    const flash = scene.add.star(GHOST.x + 4, GHOST.y - 14, 8, 5, 22, 0xffffff).setDepth(FX + 1);
    scene.tweens.add({ targets: flash, scale: 1.8, alpha: 0, angle: 40, duration: 320, onComplete: () => flash.destroy() });
    ghost.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    await this.wait(130); // 定格一下，讓人看清楚撞上了
    // 影子散開，門閂斷成兩截，門往內彈開
    this.spray(GHOST.x, GHOST.y - 14, [0xc22e35, 0x9a8fc0, 0x2a2438], 70, 130);
    scene.tweens.add({ targets: ghost, scaleX: 1.9, alpha: 0, x: GHOST.x + 16, duration: 260 });
    sfx('door');
    this.spray(DOOR.x - 6, DOOR.y - 30, [0xb0763e, 0x6a3f2a], 24, 110);
    this.bar.setVisible(false);
    scene.tweens.add({ targets: this.door, scaleX: 0.16, x: DOOR.x + 8, duration: 260, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: this.light, alpha: 1, duration: 500 });
    await this.wait(380);
    await move(GENERAL.x + 20, 320, 'Sine.easeOut');
    await this.wait(500);
  }

  private spray(x: number, y: number, tint: number[], count: number, speed: number, gravityY = 120): void {
    const dust = this.scene.add.particles(x, y, 'fx_px', { lifespan: { min: 350, max: 800 }, speed: { min: speed * 0.3, max: speed }, scale: { start: 1, end: 0.2 }, tint, gravityY, emitting: false }).setDepth(FX);
    dust.explode(count);
    this.scene.time.delayedCall(900, () => dust.destroy());
  }

  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise((done) => this.scene.tweens.add({ ...config, onComplete: () => done() }));
  }

  private wait(ms: number): Promise<void> { return new Promise((done) => this.scene.time.delayedCall(ms, done)); }
}
