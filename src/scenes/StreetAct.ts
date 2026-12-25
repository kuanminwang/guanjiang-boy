import Phaser from 'phaser';
import alley from '../data/maps/alley.json';
import { sfx } from '../sound';
import { RES, ZOOM } from '../ui';

/** 掛燈籠的門口，依亮起的順序；舊宅最後亮。官府的門口沒有人掛燈 */
const DOORS = [{ x: 110, y: 300 }, { x: 530, y: 300 }, { x: 315, y: 130 }, { x: 160, y: 130 }];
/** 路邊的燈柱 */
const POSTS = alley.props.filter((p) => p.kind === 'lantern');
/** 隊伍沿著街走的路線：從舊宅門前走向街的東邊 */
const ROAD = { y: 188, from: 168, walk: 250 }, GAP = 30;
const FX = 8003, WIDE = 0.7;

export interface Walkers { boy: Phaser.Physics.Arcade.Sprite; boySheet: string; watchman?: Phaser.GameObjects.Sprite; neighbor?: Phaser.GameObjects.Sprite; teaman?: Phaser.GameObjects.Sprite; teller?: Phaser.GameObjects.Sprite }

/** 第三夜結尾：傍晚，家家戶戶為守娘掛上燈籠，小男孩捧著牌位，整條街的人陪她去節孝祠 */
export class StreetAct {
  constructor(private readonly scene: Phaser.Scene) {}

  async play(cast: Walkers): Promise<void> {
    const { scene } = this, camera = scene.cameras.main, { width, height } = camera.getBounds();
    // 按著不想等的人可以加快
    const hurry = () => { scene.tweens.timeScale = 4; scene.time.timeScale = 4; };
    for (const k of ['E', 'SPACE', 'ENTER', 'X']) scene.input.keyboard!.on(`keydown-${k}`, hurry);
    scene.input.on('pointerdown', hurry);

    const black = scene.add.rectangle(0, 0, width, height, 0x0b0d18).setOrigin(0).setDepth(9000).setAlpha(0);
    await this.tween({ targets: black, alpha: 1, duration: 500 });
    // 天色轉為傍晚
    scene.add.rectangle(0, 0, width, height, 0x8c7cb4).setOrigin(0).setDepth(8000).setBlendMode(Phaser.BlendModes.MULTIPLY);
    const line = [cast.watchman, cast.boy, cast.neighbor, cast.teaman, cast.teller].filter((s) => !!s);
    line.forEach((s, i) => s.setPosition(ROAD.from - (i - 1) * GAP, ROAD.y).setDepth(ROAD.y + i * 0.1));
    cast.boy.anims.stop();
    cast.boy.setTexture(cast.boySheet, 6).setFlipX(true);
    const tablet = scene.add.image(0, 0, 'tablet').setOrigin(0.5, 1).setScale(0.36).setDepth(ROAD.y + 1);
    const carry = () => { tablet.setPosition(cast.boy.x + 7, cast.boy.y - 4); };
    carry();
    camera.stopFollow();
    camera.setZoom(ZOOM * RES * WIDE);
    camera.centerOn(300, 210);
    await this.tween({ targets: black, alpha: 0, duration: 700 });
    await this.wait(500);

    // 先亮起路邊的燈柱，再一戶一戶亮門口
    for (const p of POSTS) {
      const light = scene.add.graphics().setPosition(p.x, p.y - 26).setDepth(FX - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      for (const [r, a] of [[26, 0.1], [16, 0.16], [8, 0.25]]) light.fillStyle(0xff8a3c, a).fillCircle(0, 0, r);
      scene.tweens.add({ targets: light, alpha: 1, duration: 600 });
    }
    for (const [i, door] of DOORS.entries()) {
      const last = i === DOORS.length - 1;
      if (last) await this.wait(500);
      this.hang(door.x, door.y, last);
      sfx('thread', last ? 0.8 : 0.4);
      await this.wait(last ? 1500 : 620);
    }

    // 捧著牌位，一步一步往前走
    const duration = 6200;
    cast.boy.anims.play(`${cast.boySheet}-side`);
    line.forEach((s, i) => { if (s !== cast.boy) scene.tweens.add({ targets: s, y: ROAD.y - 2, duration: 190, delay: i * 70, yoyo: true, repeat: Math.floor(duration / 380) - 1, ease: 'Sine.easeOut' }); });
    camera.pan(420, 210, duration, 'Sine.easeInOut');
    await this.tween({ targets: line, x: `+=${ROAD.walk}`, duration, onUpdate: carry });
    cast.boy.anims.stop();
    cast.boy.setFrame(6);
    line.forEach((s) => s.setY(ROAD.y));
    carry();
    await this.wait(500);

    for (const k of ['E', 'SPACE', 'ENTER', 'X']) scene.input.keyboard!.off(`keydown-${k}`, hurry);
    scene.input.off('pointerdown', hurry);
    scene.tweens.timeScale = 1;
    scene.time.timeScale = 1;
  }

  /** 門的兩側各掛一盞燈籠，亮起時照亮門前 */
  private hang(x: number, y: number, big: boolean): void {
    const { scene } = this;
    for (const side of [-1, 1]) {
      const g = scene.add.graphics().setPosition(x + side * 17, y - 30).setDepth(FX);
      g.fillStyle(0x4a2c24).fillRect(-0.5, -7, 1, 3).fillStyle(0xf0bd4a).fillRect(-2, -5, 4, 1).fillRect(-2, 4, 4, 1).fillStyle(0xe2453c).fillRect(-4, -3, 8, 6).fillRect(-3, -4, 6, 8).fillStyle(0xff8a5a).fillRect(-1, -3, 2, 6).fillStyle(0xf0bd4a).fillRect(-0.5, 5, 1, 3);
      g.setAlpha(0);
      const light = scene.add.graphics().setPosition(x + side * 17, y - 30).setDepth(FX - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      for (const [r, a] of [[30, 0.1], [20, 0.14], [11, 0.25]]) light.fillStyle(0xff8a3c, a).fillCircle(0, 0, big ? r * 1.35 : r);
      scene.tweens.add({ targets: g, alpha: 1, duration: 200 });
      scene.tweens.add({ targets: light, alpha: 1, duration: 550, ease: 'Sine.easeOut', onComplete: () => scene.tweens.add({ targets: light, alpha: 0.75, duration: 900 + side * 130, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }) });
    }
    const floor = scene.add.graphics().setDepth(FX - 2).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    for (const [w, a] of [[110, 0.1], [76, 0.12], [44, 0.14]]) floor.fillStyle(0xffa04a, a).fillEllipse(x, y + 8, big ? w * 1.35 : w, big ? w * 0.5 : w * 0.36);
    scene.tweens.add({ targets: floor, alpha: 1, duration: 700 });
  }

  private wait(ms: number): Promise<void> { return new Promise((done) => this.scene.time.delayedCall(ms, done)); }
  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> { return new Promise((done) => this.scene.tweens.add({ ...config, onComplete: () => done() })); }
}
