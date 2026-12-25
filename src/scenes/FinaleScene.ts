import { tr } from '../i18n';
import Phaser from 'phaser';
import { isOn, sfx } from '../sound';
import { INK, TEXT, VIEW, addHint, key, uiCamera } from '../ui';

export type FinaleBoss = 'boss_chair' | 'boss_lintou' | 'boss_chen';
interface Data { boss?: FinaleBoss; done?: () => void }

const ACT: Record<FinaleBoss, { warm: [number, number]; farewell: string }> = {
  boss_chair: { warm: [0x4a2a3a, 0xc8783c], farewell: tr('椅子變輕了。她，回家了。') },
  boss_lintou: { warm: [0x24435e, 0xd89a6a], farewell: tr('欠她的公道，還給她了。她可以放下了。') },
  boss_chen: { warm: [0x3a2030, 0xe0a050], farewell: tr('門開了。她，自己走了出來。') },
};
/** 煞氣散去後的樣子 */
export const CALM = { boss_chair: 'chair_calm', boss_lintou: 'lintou_calm', boss_chen: 'chen_calm' } as const;
/** 各首領的淨化影片；載不到時改播程式動畫 */
const FILMS: Partial<Record<FinaleBoss, string>> = { boss_chair: 'chair', boss_lintou: 'lintou', boss_chen: 'chen' };
const CX = VIEW.width / 2, BAR = 78, ADD = Phaser.BlendModes.ADD;

/** 劇情後的淨化動畫：她慢慢變回平靜的樣子，再化成光點離開，留下一樣東西 */
export class FinaleScene extends Phaser.Scene {
  private act!: (typeof ACT)[FinaleBoss];
  private boss!: FinaleBoss;

  constructor() { super('finale'); }

  create(data: Data): void {
    const { boss = 'boss_chair', done } = data;
    this.sys.settings.data = {}; // Phaser 會沿用上次的參數，先清掉
    this.boss = boss;
    this.act = ACT[boss];
    uiCamera(this);
    this.makeTextures();
    let over = false;
    const end = () => { if (over) return; over = true; 
      // 等這一段真正關閉後才接下去，否則緊接著播的下一段會被一起關掉
      if (done) this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.once(Phaser.Core.Events.POST_STEP, done));
      this.scene.stop();
    };
    // 只收 X／Esc 與右上角按鈕，免得連按 E 時不小心跳過
    for (const k of ['X', 'ESC']) this.input.keyboard!.on(`keydown-${k}`, end);
    const hint = addHint(this, VIEW.width - 100, 38, [key('X'), tr(' 略過')]).setDepth(20).setAlpha(0.75);
    this.add.zone(VIEW.width - 180, 0, 180, BAR).setOrigin(0).setDepth(21).setInteractive({ useHandCursor: true }).on('pointerdown', end);
    void this.film().then((shown) => (shown ? undefined : this.farewell())).then(() => { hint.setVisible(false); end(); });
  }

  /** 播放淨化影片；沒有影片、載入失敗或太慢時回傳 false，改播程式動畫 */
  private async film(): Promise<boolean> {
    const name = FILMS[this.boss];
    if (!name) return false;
    this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18).setOrigin(0).setDepth(-6);
    const video = this.add.video(CX, VIEW.height / 2).setDepth(1).setAlpha(0);
    const ready = await new Promise<boolean>((done) => {
      // 'play' 是第一格畫面就緒；'playing' 在 Phaser 裡掛得太晚，會漏掉
      video.once('play', () => done(true)).once('error', () => done(false)).once('unsupported', () => done(false));
      this.time.delayedCall(8000, () => done(false));
      video.loadURL(`assets/video/${name}.mp4`, !isOn('effects'));
      video.play();
    });
    if (!ready) { video.destroy(); return false; }
    video.setDisplaySize(VIEW.width, VIEW.height);
    this.tweens.add({ targets: video, alpha: 1, duration: 500 });
    const ended = new Promise<void>((done) => { video.once('complete', () => done()); });
    // 影片最後三秒她靜靜站著，這時浮出最後一句話
    const line = this.time.delayedCall(Math.max(0, video.getDuration() * 1000 - 3000), () => this.caption(this.act.farewell));
    await ended;
    if (line.getProgress() < 1) { line.remove(); this.caption(this.act.farewell); }
    await this.wait(900);
    await this.fade();
    return true;
  }

  private async farewell(): Promise<void> {
    const { act } = this;
    this.sky(act.warm);
    this.bars();
    const halo = this.add.image(CX, 380, 'fx_dot').setBlendMode(ADD).setTint(0xffc878).setDisplaySize(900, 900).setAlpha(0.45);
    this.tweens.add({ targets: halo, alpha: 0.75, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const her = this.portrait(520).setPosition(CX, 636), glow = this.portrait(520).setPosition(CX, 636).setTint(0xfff0c0).setTintMode(Phaser.TintModes.FILL).setAlpha(0);
    const veil = this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18).setOrigin(0).setDepth(15);
    this.tweens.add({ targets: veil, alpha: 0, duration: 600 });
    // 開頭還是夜裡的樣子；椅姑剛說完心事，還在哭
    const cold = this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0e1220, 0.88).setOrigin(0).setDepth(-1), fierce = this.portrait(520, this.boss === 'boss_chair' ? 'boss_chair_scared' : this.boss).setPosition(CX, 636);
    her.setAlpha(0);
    await this.wait(1300);
    sfx('thread');
    this.tweens.add({ targets: cold, alpha: 0, duration: 1900, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: her, alpha: 1, duration: 1300, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: fierce, alpha: 0, duration: 1000, delay: 800, ease: 'Sine.easeInOut', onComplete: () => fierce.destroy() });
    this.petals();
    await this.wait(3000);
    this.tweens.add({ targets: glow, alpha: 1, duration: 1100, ease: 'Sine.easeIn' });
    await this.wait(1100);
    her.destroy();
    // 光點從她的輪廓飄起
    const points = this.outline(glow);
    const dust = this.add.particles(0, 0, 'fx_dot', {
      lifespan: { min: 1500, max: 2900 }, speedY: { min: -170, max: -50 }, speedX: { min: -30, max: 60 }, scale: { start: 0.075, end: 0 }, alpha: { start: 1, end: 0 },
      tint: [0xfff0c0, 0xffd080, 0xffffff], blendMode: 'ADD', frequency: 12, quantity: 5,
      emitZone: { type: 'random', source: { getRandomPoint: (p: Phaser.Types.Math.Vector2Like) => { const q = Phaser.Utils.Array.GetRandom(points); p.x = q.x; p.y = q.y; } } } as Phaser.Types.GameObjects.Particles.EmitZoneData,
    }).setDepth(5);
    this.tweens.add({ targets: glow, alpha: 0, y: 612, duration: 1900, ease: 'Sine.easeInOut' });
    await this.wait(1500);
    dust.stop();
    this.keepsake();
    this.caption(act.farewell);
    await this.wait(3400);
    await this.fade();
  }

  /** 她留下來的東西 */
  private keepsake(): void {
    if (this.boss === 'boss_lintou') {
      const g = this.make.graphics({}, false);
      g.fillStyle(0x6a4a3a).fillRect(0, 0, 100, 68).fillStyle(0xfff6dc).fillRect(3, 3, 94, 62).lineStyle(3, 0xc9b48f).lineBetween(4, 5, 50, 38).lineBetween(96, 5, 50, 38).fillStyle(0xc22e35).fillCircle(50, 38, 9);
      g.generateTexture('fx_letter', 100, 68);
      g.destroy();
      // 四封信乘著風，飛向海的那一頭
      for (let i = 0; i < 4; i++) {
        const t = this.add.image(CX - 240 + i * 40, 560 + i * 12, 'fx_letter').setAlpha(0).setScale(1.1).setAngle(-14 + i * 9).setDepth(6);
        this.tweens.add({ targets: t, alpha: 1, duration: 400, delay: i * 260 });
        this.tweens.add({ targets: t, x: 860 + i * 60, y: 210 + i * 34, angle: 24 - i * 12, scale: 0.55, duration: 3400, delay: i * 260, ease: 'Sine.easeInOut' });
      }
      return;
    }
    const art = this.add.image(CX, 400, this.boss === 'boss_chair' ? 'art_chair' : 'cine_oil_lamp').setAlpha(0).setScale(1.15).setDepth(6);
    this.tweens.add({ targets: art, alpha: 1, duration: 900 });
    if (this.boss === 'boss_chair') {
      // 竹椅輕輕敲兩下
      for (const delay of [1300, 1750]) this.time.delayedCall(delay, () => { sfx('select'); this.tweens.add({ targets: art, angle: -5, y: 394, duration: 90, yoyo: true }); });
      return;
    }
    const light = this.add.image(CX, 345, 'fx_dot').setBlendMode(ADD).setTint(0xff9a4a).setDisplaySize(620, 620).setAlpha(0).setDepth(5);
    this.tweens.add({ targets: light, alpha: 0.9, duration: 1100, delay: 700, ease: 'Bounce.easeOut' });
    this.tweens.add({ targets: light, displayWidth: 680, displayHeight: 680, duration: 900, delay: 1900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private portrait(height: number, id: string = CALM[this.boss]): Phaser.GameObjects.Image {
    const art = this.add.image(CX, VIEW.height, `cine_${id}`).setOrigin(0.5, 1);
    return art.setScale(height / art.height);
  }

  /** 從立繪不透明的地方取樣，讓光點符合她的輪廓 */
  private outline(art: Phaser.GameObjects.Image): { x: number; y: number }[] {
    const points: { x: number; y: number }[] = [], { width: w, height: h } = art;
    for (let n = 0; n < 900 && points.length < 320; n++) {
      const x = Math.floor(Math.random() * w), y = Math.floor(Math.random() * h);
      if ((this.textures.getPixelAlpha(x, y, art.texture.key) ?? 0) > 128) points.push({ x: art.x + (x - w / 2) * art.scaleX, y: art.y + (y - h) * art.scaleY });
    }
    return points.length ? points : [{ x: art.x, y: art.y - art.displayHeight / 2 }];
  }

  private petals(): void {
    this.add.particles(0, 0, 'fx_dot', {
      x: { min: 0, max: VIEW.width }, y: { min: 140, max: VIEW.height }, lifespan: 3600, speedY: { min: -46, max: -16 }, speedX: { min: -14, max: 22 },
      scale: { min: 0.03, max: 0.09 }, alpha: { onUpdate: (_p: unknown, _k: string, t: number) => Math.sin(t * Math.PI) }, tint: [0xffe2a0, 0xffb878], blendMode: 'ADD', frequency: 50, advance: 1800,
    }).setDepth(5);
  }

  private sky([top, bottom]: [number, number]): Phaser.GameObjects.Graphics {
    return this.add.graphics().fillGradientStyle(top, top, bottom, bottom, 1).fillRect(0, 0, VIEW.width, VIEW.height).setDepth(-5);
  }

  private bars(): void {
    for (const [y, from] of [[0, -BAR], [VIEW.height - BAR, VIEW.height]]) {
      const bar = this.add.rectangle(0, from, VIEW.width, BAR, 0x000000).setOrigin(0).setDepth(16);
      this.tweens.add({ targets: bar, y, duration: 350, ease: 'Cubic.easeOut' });
    }
  }

  private caption(value: string): void {
    const t = this.add.text(CX, VIEW.height - BAR / 2, value, { ...TEXT, fontSize: '30px', color: INK.text }).setOrigin(0.5).setStroke('#1d0f0d', 8).setDepth(17).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, duration: 700, delay: 300 });
  }

  private fade(): Promise<void> {
    const black = this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18).setOrigin(0).setDepth(18).setAlpha(0);
    return new Promise((done) => this.tweens.add({ targets: black, alpha: 1, duration: 500, onComplete: () => done() }));
  }

  private wait(ms: number): Promise<void> { return new Promise((done) => this.time.delayedCall(ms, done)); }

  private makeTextures(): void {
    if (this.textures.exists('fx_dot')) return;
    const dot = this.textures.createCanvas('fx_dot', 128, 128)!;
    const round = dot.context.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of [[0, 1], [0.25, 0.7], [0.6, 0.2], [1, 0]]) round.addColorStop(at, `rgba(255,255,255,${a})`);
    dot.context.fillStyle = round; dot.context.fillRect(0, 0, 128, 128);
    dot.refresh();
    dot.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
}
