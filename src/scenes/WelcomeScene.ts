import Phaser from 'phaser';
import { PLATE_RED, drawFrame, drawLabel, drawPlaque } from '../frame';
import { isFull, onScreenChange, onTap, screenMode, switchScreen } from '../fullscreen';
import { LANGS, lang, tr } from '../i18n';
import { INK, TEXT, VIEW, fit, uiCamera } from '../ui';

/**
 * 進場頁：一眼看懂這是什麼遊戲，點任何地方或按任意鍵立刻開始；只有右上角是換語言和全螢幕。
 * 瀏覽器要等玩家有動作才准出聲，這一下也讓封面音樂能馬上響起。
 */
export class WelcomeScene extends Phaser.Scene {
  constructor() { super('welcome'); }

  create(): void {
    uiCamera(this);
    this.add.image(VIEW.width / 2, VIEW.height / 2, 'screen_welcome').setDisplaySize(VIEW.width, VIEW.height);
    if (lang() !== 'zh') this.translated();
    // 開始按鈕畫在圖上，這裡只加上一明一暗的光
    const glow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    glow.fillStyle(0xffb35c, 0.32).fillRoundedRect(434, 635, 370, 66, 14);
    this.tweens.add({ targets: glow, alpha: { from: 0, to: 1 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.input.setDefaultCursor('pointer');
    const enter = () => { this.input.setDefaultCursor('default'); this.scene.start('title'); };
    const talk = () => { this.input.setDefaultCursor('default'); this.scene.start('language', { from: 'welcome' }); };
    const button = this.languageButton(), screen = screenMode && this.screenButton();
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => { if (!e.repeat && !(screen && e.code === 'KeyF')) (e.code === 'KeyL' ? talk : enter)(); });
    this.input.on('pointerdown', (_: Phaser.Input.Pointer, over: unknown[]) => { if (!screen || !over.includes(screen)) (over.includes(button) ? talk : enter)(); });
    this.cameras.main.fadeIn(300, 11, 13, 24);
  }

  /** 地球圖示加上目前的語言，看不懂畫面文字的人也認得出來 */
  private languageButton(): Phaser.GameObjects.Zone {
    const x = 1056, y = 18, w = 206, h = 56, cy = y + h / 2;
    drawLabel(this.add.graphics(), x, y, w, h);
    const globe = this.add.graphics({ x: x + 36, y: cy }).lineStyle(2.5, 0xf0bd4a, 1).strokeCircle(0, 0, 15).strokeEllipse(0, 0, 14, 30);
    globe.lineBetween(-15, 0, 15, 0).lineBetween(-13, -7, 13, -7).lineBetween(-13, 7, 13, 7);
    fit(this.add.text(x + 124, cy, LANGS[lang()], { ...TEXT, fontSize: '24px', color: INK.text }).setOrigin(0.5), 130);
    // 感應範圍比框大一圈，手指比較好按
    return this.add.zone(x - 12, 0, VIEW.width - x + 12, y + h + 14).setOrigin(0).setInteractive({ useHandCursor: true });
  }

  /** 四個角的圖示：朝外是進全螢幕，朝內是離開 */
  private screenButton(): Phaser.GameObjects.Zone {
    const x = 980, y = 18, s = 56;
    drawLabel(this.add.graphics(), x, y, s, s);
    const icon = this.add.graphics({ x: x + s / 2, y: y + s / 2 });
    const draw = () => {
      icon.clear().lineStyle(3.5, 0xf0bd4a, 1);
      const [corner, end] = isFull() ? [5, 14] : [14, 5];
      for (const a of [-1, 1]) for (const b of [-1, 1]) icon.beginPath().moveTo(a * end, b * corner).lineTo(a * corner, b * corner).lineTo(a * corner, b * end).strokePath();
    };
    draw();
    onScreenChange(this, draw);
    const zone = this.add.zone(x - 14, 0, s + 24, y + s + 14).setOrigin(0).setInteractive({ useHandCursor: true });
    onTap(zone, switchScreen);
    return zone;
  }

  /** 圖上的中文字用面板蓋住，改放譯文 */
  private translated(): void {
    const line = (x: number, y: number, size: number, value: string, w: number, color = INK.text) => fit(this.add.text(x, y, value, { ...TEXT, fontSize: `${size}px`, color }).setOrigin(0.5).setStroke('#1d0f0d', 4), w);
    line(620, 168, 24, tr('官將少年：夜行鎮煞'), 620, INK.gold);
    drawFrame(this.add.graphics(), 120, 438, 1000, 274);
    for (const [x, name] of [[273, tr('椅仔姑')], [619, tr('林投姐')], [965, tr('陳守娘')]] as const) line(x, 468, 26, name, 210, INK.gold);
    line(620, 515, 32, tr('你聽過她們的故事嗎？'), 820, INK.gold);
    line(620, 557, 24, tr('這些故事，在台灣民間流傳了很久。'), 840);
    line(620, 595, 24, tr('跟著小男孩走進夜裡，邊玩邊認識她們。'), 840);
    drawPlaque(this.add.graphics(), 434, 630, 370, 66, 0.9, PLATE_RED);
    line(619, 663, 32, `▶ ${tr('點一下，開始')}`, 320, INK.gold);
  }
}
