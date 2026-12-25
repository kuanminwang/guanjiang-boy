import Phaser from 'phaser';
import { PLATE_RED, drawFrame, drawPlaque } from '../frame';
import { lang, tr } from '../i18n';
import { INK, TEXT, VIEW, fit, uiCamera } from '../ui';

/**
 * 進場頁：一眼看懂這是什麼遊戲，點任何地方或按任意鍵立刻開始。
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
    this.input.keyboard!.once('keydown', enter);
    this.input.once('pointerdown', enter);
    this.cameras.main.fadeIn(300, 11, 13, 24);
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
