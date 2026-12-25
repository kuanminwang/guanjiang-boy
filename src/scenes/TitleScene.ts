import { LANGS, lang, tr } from '../i18n';
import Phaser from 'phaser';
import { onScreenChange, onTap, screenLabel, screenMode, switchScreen } from '../fullscreen';
import { isOn, music, sfx, toggle } from '../sound';
import { canTest, hasSave, loadGame, startNew } from '../state';
import { drawFrame, drawLabel } from '../frame';
import { INK, TEXT, VIEW, addHighlight, fit, key, keyLine, mosaic, uiCamera } from '../ui';

/** 原圖畫框內部的中心與選項間距 */
const PANEL = { x: 634, y: 560, row: 61 };
/** 廟門中央，過場時鏡頭推進的位置 */
const DOOR = { x: 490, y: 319 };

export class TitleScene extends Phaser.Scene {
  private items: { label: string; run: () => void }[] = [];
  private art!: Phaser.GameObjects.Image;
  private highlight!: Phaser.GameObjects.Graphics;
  private texts: Phaser.GameObjects.Text[] = [];
  private cursor = 0;
  private confirming = false;
  private leaving = false;

  constructor() { super('title'); }

  create(): void {
    uiCamera(this);
    music('title');
    this.cursor = 0;
    this.confirming = this.leaving = false;
    this.art = this.add.image(VIEW.width / 2, VIEW.height / 2, 'screen_title').setDisplaySize(VIEW.width, VIEW.height);
    // 地上兩盞燈籠的火光
    for (const x of [140, 1127]) {
      const glow = this.add.graphics({ x, y: 607 }).setBlendMode(Phaser.BlendModes.ADD);
      for (let r = 84; r > 0; r -= 4) glow.fillStyle(0xff8a3c, 0.018).fillCircle(0, 0, r);
      this.tweens.add({ targets: glow, alpha: { from: 0.45, to: 1 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // 蓋過圖上原本的選單框，和遊戲裡的面板一致
    drawFrame(this.add.graphics(), 320, 441, 628, 238);
    if (lang() !== 'zh') fit(this.add.text(PANEL.x, 256, tr('官將少年：夜行鎮煞'), { ...TEXT, fontSize: '34px', color: INK.gold }).setOrigin(0.5).setStroke('#1d0f0d', 7), 900);
    fit(this.add.text(VIEW.width / 2, 700, tr('本作取材自民間傳說，角色與事件為戲劇化改編。'), { ...TEXT, fontSize: '20px', color: INK.dim }), 1240).setOrigin(0.5).setStroke('#0d0f1c', 4);
    this.highlight = addHighlight(this, 460, 54);

    const saved = hasSave();
    const go = (run: () => void, scene: string) => () => {
      if (this.leaving) return;
      this.leaving = true;
      sfx('confirm');
      run();
      this.enterTemple(() => this.scene.start(scene, { reveal: true }));
    };
    const begin = () => {
      if (saved && !this.confirming) { this.confirming = true; this.refresh(); return; }
      go(startNew, 'opening')();
    };
    this.items = [{ label: tr('新的開始'), run: begin }];
    if (saved) this.items.unshift({ label: tr('繼續'), run: go(loadGame, 'world') });
    if (canTest()) this.items.push({ label: tr('測試選關'), run: () => { if (!this.leaving) this.scene.start('test'); } });
    // 選項數量會變，在畫框裡垂直置中
    const top = PANEL.y - ((this.items.length - 1) * PANEL.row) / 2;
    this.texts = this.items.map((_, i) => fit(this.add.text(PANEL.x, top + i * PANEL.row, '', { ...TEXT, fontSize: '36px', color: INK.text }), 540).setOrigin(0.5).setStroke('#2a1410', 5).setInteractive({ useHandCursor: true })
      .on('pointerover', () => this.select(i)).on('pointerdown', () => { this.select(i); this.items[i].run(); }));

    drawLabel(this.add.graphics(), 1020, 18, 236, 46);
    keyLine(this, 1038, 41, [key('M')]);
    drawLabel(this.add.graphics(), 1020, 72, 236, 46);
    keyLine(this, 1038, 95, [key('L')]);
    const talk = () => { if (!this.leaving) this.scene.start('language', { from: 'title' }); };
    fit(this.add.text(1154, 95, tr('語言：{0}', LANGS[lang()]), { ...TEXT, fontSize: '22px', color: INK.text }), 176).setOrigin(0.5);
    this.add.zone(1020, 72, 236, 46).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerdown', talk);
    this.input.keyboard!.on('keydown-L', (e: KeyboardEvent) => { if (!e.repeat) talk(); });
    if (screenMode) {
      drawLabel(this.add.graphics(), 1020, 126, 236, 46);
      if (screenMode === 'full') keyLine(this, 1038, 149, [key('F')]);
      const text = fit(this.add.text(screenMode === 'full' ? 1154 : 1138, 149, screenLabel(), { ...TEXT, fontSize: '22px', color: INK.text }), screenMode === 'full' ? 176 : 210).setOrigin(0.5);
      onScreenChange(this, () => text.setText(screenLabel()));
      onTap(this.add.zone(1020, 126, 236, 46).setOrigin(0).setInteractive({ useHandCursor: true }), switchScreen);
    }
    const label = () => tr('音樂：{0}', isOn('music') ? tr('開') : tr('關'));
    const sound = fit(this.add.text(1154, 41, label(), { ...TEXT, fontSize: '22px', color: INK.text }), 176).setOrigin(0.5).setInteractive({ useHandCursor: true });
    const flip = () => { toggle('music'); sound.setText(label()); };
    sound.on('pointerdown', flip);
    this.input.keyboard!.on('keydown-M', (e: KeyboardEvent) => { if (!e.repeat) flip(); });

    const kb = this.input.keyboard!;
    for (const [k, d] of [['UP', -1], ['W', -1], ['DOWN', 1], ['S', 1]] as const) kb.on(`keydown-${k}`, () => this.select((this.cursor + d + this.items.length) % this.items.length));
    for (const k of ['E', 'SPACE', 'ENTER']) kb.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) this.items[this.cursor].run(); });
    this.refresh();
    this.cameras.main.fadeIn(400, 11, 13, 24);
  }

  /** 進遊戲的過場：鏡頭推進廟門，手繪畫面化成像素，接上像素風的地圖 */
  private enterTemple(done: () => void): void {
    this.children.list.filter((o) => o !== this.art).forEach((o) => (o as Phaser.GameObjects.Image).setVisible(false));
    this.art.setOrigin(DOOR.x / VIEW.width, DOOR.y / VIEW.height).setPosition(DOOR.x, DOOR.y);
    this.tweens.add({ targets: this.art, x: VIEW.width / 2, y: VIEW.height / 2, scale: this.art.scale * 3.3, duration: 1300, ease: 'Sine.easeInOut' });
    mosaic(this, 'out', 850, 450);
    this.time.delayedCall(950, () => this.cameras.main.fadeOut(380, 11, 13, 24).once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, done));
  }

  private select(i: number): void {
    if (this.leaving) return;
    if (i !== this.cursor) { this.confirming = false; sfx('select'); }
    this.cursor = i;
    this.refresh();
  }

  private refresh(): void {
    this.highlight.setPosition(PANEL.x, this.texts[this.cursor].y);
    this.texts.forEach((t, i) => {
      const label = this.confirming && i === this.cursor ? tr('會覆蓋舊進度，再按一次確定') : this.items[i].label;
      t.setText(i === this.cursor ? `▶ ${label}` : label).setColor(i === this.cursor ? INK.gold : INK.text);
    });
  }
}
