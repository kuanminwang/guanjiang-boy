import { tr } from '../i18n';
import Phaser from 'phaser';
import { sfx } from '../sound';
import { fit, RES, TEXT, ZOOM } from '../ui';

export type ShrineStep = 'enter' | 'place' | 'worship';
/** 神桌正中央的空位、香爐、油燈；以及小男孩站的位置 */
const X = 208, SEAT = { x: X, y: 68 }, BURNER = { x: X, y: 93 }, LAMP = { x: X + 24, y: 91 }, STAND = 130;
/** 街坊從門口走進來後站的位置 */
const PLACES: [string, number, number][] = [['neighbor', 176, 146], ['teaman', 240, 146], ['watchman', 144, 152], ['teller', 272, 152]];
const FX = 8003;

/** 節孝祠：小男孩捧牌位進門 → 放上神桌 → 大家持香三拜，油燈自己亮起 */
export class ShrineAct {
  private tablet: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene, private readonly boy: Phaser.Physics.Arcade.Sprite, private readonly sheet: string) {
    this.drawAltar();
    // 背對鏡頭捧著牌位，只從頭頂露出一小截
    this.tablet = scene.add.image(boy.x, boy.y, 'tablet').setOrigin(0.5, 1).setScale(0.5).setDepth(boy.y - 1);
    boy.setTexture(sheet, 3).setFlipX(false);
    scene.cameras.main.stopFollow().setZoom(ZOOM * RES).centerOn(X, 150);
  }

  async play(step: ShrineStep): Promise<void> {
    const { scene, boy, tablet } = this, camera = scene.cameras.main;
    const hurry = () => { scene.tweens.timeScale = 4; scene.time.timeScale = 4; };
    for (const k of ['E', 'SPACE', 'ENTER', 'X']) scene.input.keyboard!.on(`keydown-${k}`, hurry);
    scene.input.on('pointerdown', hurry);

    if (step === 'enter') {
      const follow = () => { boy.setDepth(boy.y); tablet.setPosition(boy.x, boy.y - 20).setDepth(boy.y - 1); };
      follow();
      boy.anims.play(`${this.sheet}-up`);
      camera.pan(X, 94, 3000, 'Sine.easeInOut');
      await this.tween({ targets: boy, y: STAND, duration: 3200, onUpdate: follow });
      boy.anims.stop();
      boy.setFrame(3);
      await this.wait(300);
    } else if (step === 'place') {
      tablet.setDepth(FX);
      await this.tween({ targets: tablet, x: SEAT.x, y: SEAT.y - 6, duration: 1100, ease: 'Sine.easeInOut' });
      await this.tween({ targets: tablet, y: SEAT.y, duration: 220, ease: 'Quad.easeIn' });
      tablet.setDepth(60);
      sfx('thread', 0.8);
      const halo = this.glow(SEAT.x, SEAT.y - 8, [[34, 0.07], [26, 0.07], [19, 0.08], [12, 0.1]], 0xffd68a);
      await this.tween({ targets: halo, alpha: 1, duration: 900 });
      scene.tweens.add({ targets: halo, alpha: 0.65, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      await this.wait(500);
    } else await this.worship(camera);

    for (const k of ['E', 'SPACE', 'ENTER', 'X']) scene.input.keyboard!.off(`keydown-${k}`, hurry);
    scene.input.off('pointerdown', hurry);
    scene.tweens.timeScale = 1;
    scene.time.timeScale = 1;
  }

  private async worship(camera: Phaser.Cameras.Scene2D.Camera): Promise<void> {
    const { scene, boy } = this;
    camera.pan(X, 96, 1500, 'Sine.easeInOut');
    const people = PLACES.map(([id, x, y], i) => {
      const s = scene.add.image(X + (i % 2 ? 14 : -14), 300 + i * 10, `${id}_back`).setOrigin(0.5, 1).setDepth(y);
      scene.tweens.add({ targets: s, x, y, duration: 2300, delay: i * 180 });
      return s;
    });
    await this.wait(3000);

    // 每人手上一炷香，香頭一點紅光
    const crowd = [boy, ...people].map((who) => {
      const stick = scene.add.graphics().setPosition(who.x, who.y - 21).setDepth(FX);
      stick.fillStyle(0xd8a05a).fillRect(-0.5, -9, 1, 10).fillStyle(0xff5a3c).fillRect(-1, -11, 2, 2).fillStyle(0xffe0a0).fillRect(-0.5, -11, 1, 1);
      stick.setAlpha(0);
      scene.tweens.add({ targets: stick, alpha: 1, duration: 400 });
      return { who, stick };
    });
    sfx('confirm', 0.5);
    const smoke = (x: number, y: number, frequency: number) => scene.add.particles(x, y, 'shrine_smoke', { lifespan: 2600, frequency, speedY: { min: -20, max: -11 }, speedX: { min: -3, max: 3 }, scale: { start: 0.5, end: 1.7 }, alpha: { start: 0.32, end: 0 } }).setDepth(FX);
    const trails = crowd.map(({ stick }) => smoke(stick.x, stick.y - 12, 420));
    await this.wait(900);

    // 三拜：身體往前彎，香跟著低下去
    for (let i = 0; i < 3; i++) {
      for (const { who, stick } of crowd) {
        scene.tweens.add({ targets: who, scaleY: 0.8, duration: 480, hold: 260, yoyo: true, ease: 'Sine.easeInOut' });
        scene.tweens.add({ targets: stick, y: stick.y + 7, duration: 480, hold: 260, yoyo: true, ease: 'Sine.easeInOut' });
      }
      sfx('thread', 0.35);
      await this.wait(1420);
    }

    // 把香插進香爐
    trails.forEach((t) => t.stop());
    await Promise.all(crowd.map(({ stick }, i) => this.tween({ targets: stick, x: BURNER.x + (i - 2) * 3, y: BURNER.y - 7, duration: 900, delay: i * 90, ease: 'Sine.easeInOut' })));
    crowd.forEach(({ stick }) => stick.setScale(0.8));
    smoke(BURNER.x, BURNER.y - 17, 150);
    await this.wait(900);

    // 沒有人去點，油燈自己亮了
    const flame = scene.add.graphics().setPosition(LAMP.x, LAMP.y - 6).setDepth(FX).setScale(0);
    flame.fillStyle(0xf28a2c).fillEllipse(0, -3, 4, 8).fillStyle(0xffe27a).fillEllipse(0, -2, 2.4, 5);
    const light = this.glow(LAMP.x, LAMP.y - 8, [[44, 0.06], [34, 0.07], [24, 0.09], [12, 0.24]], 0xffa04a);
    sfx('clue', 0.5);
    scene.tweens.add({ targets: light, alpha: 1, duration: 700 });
    await this.tween({ targets: flame, scale: 1, duration: 600, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: flame, scaleY: 1.15, scaleX: 0.92, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: light, alpha: 0.75, duration: 840, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    await this.wait(1300);
  }

  /** 神龕、一排排牌位、供桌與匾額；正中央留一個空位 */
  private drawAltar(): void {
    const { add, make, textures } = this.scene;
    if (!textures.exists('shrine_smoke')) make.graphics({}, false).fillStyle(0xffffff, 0.35).fillCircle(4, 4, 4).fillStyle(0xffffff, 0.6).fillCircle(4, 4, 2).generateTexture('shrine_smoke', 8, 8);
    const g = add.graphics().setDepth(50), K = 0x1c1826;
    const box = (x: number, y: number, w: number, h: number, c: number) => g.fillStyle(K).fillRect(x - 1, y - 1, w + 2, h + 2).fillStyle(c).fillRect(x, y, w, h);
    box(X - 70, 22, 140, 62, 0x5a2620);
    g.fillStyle(0x3a1a1c).fillRect(X - 62, 28, 124, 52);
    for (const x of [X - 70, X + 64]) g.fillStyle(0x9c3a2c).fillRect(x, 22, 6, 62).fillStyle(0xd9a441).fillRect(x, 28, 6, 2).fillRect(x, 78, 6, 2);
    for (const [y, step] of [[46, 13], [68, 13]]) {
      g.fillStyle(0x7a4630).fillRect(X - 62, y, 124, 3).fillStyle(0xa8683e).fillRect(X - 62, y, 124, 1);
      for (let i = -4; i <= 4; i++) {
        if (Math.abs(i) < 2 && y === 68) continue; // 她的位置
        const x = X + i * step;
        if (y === 46 && Math.abs(i) < 1) continue;
        g.fillStyle(K).fillRect(x - 5, y - 16, 10, 16).fillStyle(0x4c2a22).fillRect(x - 4, y - 15, 8, 14).fillStyle(0xc99a4a).fillRect(x - 2, y - 13, 4, 9).fillStyle(0x5e3a24).fillRect(x - 0.5, y - 12, 1, 7);
      }
    }
    // 供桌與桌帷
    const t = add.graphics().setDepth(104);
    t.fillStyle(K).fillRect(X - 67, 87, 134, 21).fillStyle(0x8a4a30).fillRect(X - 66, 88, 132, 4).fillStyle(0xb8703e).fillRect(X - 66, 88, 132, 1).fillStyle(0xa8302e).fillRect(X - 62, 92, 124, 14).fillStyle(0xd9a441).fillRect(X - 62, 103, 124, 1);
    for (let i = -4; i <= 4; i++) t.fillStyle(0xd9a441).fillRect(X + i * 14 - 2, 96, 4, 4).fillStyle(0xa8302e).fillRect(X + i * 14 - 1, 97, 2, 2);
    // 香爐、油燈、供果
    t.fillStyle(K).fillRect(BURNER.x - 9, BURNER.y - 8, 18, 8).fillStyle(0xb98a3c).fillRect(BURNER.x - 8, BURNER.y - 7, 16, 6).fillStyle(0xe8c468).fillRect(BURNER.x - 8, BURNER.y - 7, 16, 1).fillStyle(0xcfc6b8).fillRect(BURNER.x - 6, BURNER.y - 8, 12, 1);
    t.fillStyle(K).fillRect(LAMP.x - 5, LAMP.y - 6, 10, 5).fillRect(LAMP.x - 3, LAMP.y - 2, 6, 2).fillStyle(0x9a6034).fillRect(LAMP.x - 4, LAMP.y - 5, 8, 3).fillStyle(0xe8a33c).fillRect(LAMP.x - 3, LAMP.y - 6, 6, 1);
    for (const [dx, c] of [[-46, 0xe8803c], [46, 0xe8803c]]) t.fillStyle(K).fillRect(X + dx - 7, 82, 14, 7).fillStyle(0xe9e2d2).fillRect(X + dx - 6, 86, 12, 2).fillStyle(c).fillRect(X + dx - 5, 82, 4, 4).fillRect(X + dx + 1, 82, 4, 4).fillRect(X + dx - 2, 79, 4, 4);
    // 匾額
    const p = add.graphics().setDepth(56);
    p.fillStyle(K).fillRect(X - 31, 7, 62, 20).fillStyle(0xd9a441).fillRect(X - 30, 8, 60, 18).fillStyle(0x2a2f5e).fillRect(X - 28, 10, 56, 14);
    fit(add.text(X, 17, tr('節　孝　祠'), { ...TEXT, fontSize: '44px', color: '#ffe3a0' }), 212).setOrigin(0.5).setScale(0.25).setDepth(57);
  }

  private glow(x: number, y: number, rings: number[][], color: number): Phaser.GameObjects.Graphics {
    const g = this.scene.add.graphics().setPosition(x, y).setDepth(FX - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    for (const [r, a] of rings) g.fillStyle(color, a).fillCircle(0, 0, r);
    return g;
  }
  private wait(ms: number): Promise<void> { return new Promise((done) => this.scene.time.delayedCall(ms, done)); }
  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> { return new Promise((done) => this.scene.tweens.add({ ...config, onComplete: () => done() })); }
}
