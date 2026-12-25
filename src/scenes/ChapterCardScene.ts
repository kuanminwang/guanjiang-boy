import { lang, tr } from '../i18n';
import Phaser from 'phaser';
import night1 from '../data/night1.json';
import night2 from '../data/night2.json';
import night3 from '../data/night3.json';
import { drawFrame, drawPlaque, PLATE_RED } from '../frame';
import { isTouch } from '../touch';
import { music } from '../sound';
import { INK, TEXT, VIEW, fit, uiCamera, wrap } from '../ui';

interface Row { y: number; size: number; text: string; color?: string; wrap?: number }
/** screen：整張手繪圖，文字與按鈕都畫在圖上 */
interface Page { sprite?: string; screen?: string; rows: Row[] }

const PAGES: Record<string, Page[]> = {
  night1: [{ sprite: 'lantern_child', rows: [
    { y: 110, size: 36, text: tr('序章　完'), color: '#c3bfd0' },
    { y: 370, size: 72, text: tr('第一夜　椅仔姑'), color: '#ffd75a' },
    { y: 456, size: 48, text: tr('竹椅上的孩子') },
    { y: 600, size: 26, text: tr('本章改編自民間傳說與習俗，請勿模仿。'), color: '#ffb0a0' },
  ] }],
  night1_end: [
    { sprite: 'chair', rows: [
      { y: 120, size: 48, text: tr('第一夜　完'), color: '#ffd75a' },
      { y: 370, size: 36, text: tr('親生的，收養的，都是孩子。') },
      { y: 430, size: 36, text: tr('聽見哭聲，請去敲敲門。'), color: '#ffe9a8' },
      { y: 520, size: 26, text: tr('看到孩子受到傷害，請撥 113 保護專線（台灣）。'), color: '#ffb0a0' },
      { y: 600, size: 24, text: tr('（「椅姑」這個名字是遊戲編的，傳說中沒有留下她的本名。）'), color: '#c3bfd0' },
    ] },
    { rows: [
      { y: 90, size: 48, text: tr('圖鑑：椅仔姑'), color: '#ffd75a' },
      { y: 384, size: 22, text: night1.codex, wrap: 940 },
    ] },
  ],
  night2: [{ sprite: 'chair_girl', rows: [
    { y: 370, size: 72, text: tr('第二夜　林投姐'), color: '#ffd75a' },
    { y: 456, size: 48, text: tr('海風中的等待') },
    { y: 540, size: 28, text: tr('「請你幫那位姐姐，洗刷冤屈。」'), color: '#c3bfd0' },
  ] }],
  night2_end: [
    { sprite: 'letter', rows: [
      { y: 120, size: 48, text: tr('第二夜　完'), color: '#ffd75a' },
      { y: 390, size: 36, text: tr('四封寄不出去的信，') },
      { y: 450, size: 36, text: tr('終於有人讀完。'), color: '#ffe9a8' },
    ] },
    { rows: [
      { y: 90, size: 48, text: tr('圖鑑：林投姐'), color: '#ffd75a' },
      { y: 375, size: 24, text: night2.codex, wrap: 940 },
    ] },
  ],
  night3: [{ sprite: 'general_green', rows: [
    { y: 370, size: 72, text: tr('第三夜　陳守娘'), color: '#ffd75a' },
    { y: 456, size: 48, text: tr('舊宅的燈') },
  ] }],
  night3_end: [
    { sprite: 'tablet', rows: [
      { y: 120, size: 48, text: tr('第三夜　完'), color: '#ffd75a' },
      { y: 390, size: 36, text: tr('她不是女鬼，不是誰的寡婦。') },
      { y: 450, size: 36, text: tr('她叫陳守娘。'), color: '#ffe9a8' },
      { y: 540, size: 28, text: tr('街坊送她的牌位，進了節孝祠。'), color: '#c3bfd0' },
    ] },
    { rows: [
      { y: 70, size: 48, text: tr('圖鑑：陳守娘'), color: '#ffd75a' },
      { y: 382, size: 22, text: night3.codex, wrap: 940 },
    ] },
  ],
  ending: [
    { sprite: 'chair', rows: [{ y: 400, size: 36, text: tr('竹椅敲兩下，\n是椅姑，帶迷路的孩子回家。') }] },
    { sprite: 'letter', rows: [{ y: 400, size: 36, text: tr('四封信，都讀完了。\n海邊的夜裡，不再有人喊「回來」。') }] },
    { sprite: 'lantern', rows: [{ y: 400, size: 36, text: tr('巷子裡亮起一盞燈，\n是守娘在說：這裡，有人需要幫忙。') }] },
    { rows: [
      { y: 190, size: 36, text: tr('人人都怕厲鬼。') },
      { y: 260, size: 36, text: tr('可是多少厲鬼，當初也是被人所害。') },
      { y: 380, size: 36, text: tr('比鬼更可怕的，'), color: '#ffe9a8' },
      { y: 440, size: 36, text: tr('是害人的心，和裝作沒聽見的耳朵。'), color: '#ffe9a8' },
    ] },
    { sprite: 'boy', rows: [
      { y: 360, size: 36, text: tr('她們都曾經是人。') },
      { y: 420, size: 36, text: tr('謝謝你，聽完了她們的故事。'), color: '#ffe9a8' },
    ] },
    { screen: 'screen_ending', rows: [] },
  ],
};

/** 章節結尾、圖鑑與預告字卡，按鍵翻頁 */
export class ChapterCardScene extends Phaser.Scene {
  constructor() { super('card'); }

  create({ card, page = 0 }: { card: string; page?: number }): void {
    uiCamera(this);
    music(card === 'ending' || card.endsWith('_end') ? 'dawn' : null);
    const { sprite, screen, rows } = PAGES[card][page];
    this.cameras.main.setBackgroundColor('#0b0d18').fadeIn(400, 11, 13, 24);
    const objects: Phaser.GameObjects.Components.Alpha[] = [];
    if (sprite) objects.push(this.add.image(VIEW.width / 2, 290, sprite).setOrigin(0.5, 1).setScale(4));
    if (screen) {
      this.add.image(VIEW.width / 2, VIEW.height / 2, screen).setDisplaySize(VIEW.width, VIEW.height);
      if (lang() !== 'zh') {
        // 圖上的中文字用面板蓋住，改放譯文
        const line = (y: number, size: number, value: string, color = INK.text, w = 590) => fit(this.add.text(636, y, value, { ...TEXT, fontSize: `${size}px`, color, align: 'center' }).setOrigin(0.5).setStroke('#1d0f0d', 4), w);
        line(236, 34, tr('官將少年：夜行鎮煞'), INK.gold, 800);
        drawFrame(this.add.graphics(), 316, 288, 640, 244);
        line(350, 60, tr('全劇終'), INK.gold); line(430, 24, tr('本作取材自民間傳說，角色與事件為戲劇化改編。')); line(478, 24, tr('謹以此作，記得那些被漏掉的名字。'));
        drawPlaque(this.add.graphics(), 456, 640, 360, 64, 0.9, PLATE_RED);
        line(672, 28, isTouch() ? tr('點一下，繼續') : tr('按 E 或空白鍵繼續'), INK.gold, 310);
      }
      const glow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD).fillStyle(0xffb35c, 0.3).fillRoundedRect(474, 648, 324, 48, 12);
      this.tweens.add({ targets: glow, alpha: { from: 0, to: 1 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    for (const r of screen ? [] : [...rows, { y: 670, size: 24, text: isTouch() ? tr('點一下，繼續') : tr('按 E 或空白鍵繼續'), color: '#f0bd4a' } as Row]) {
      const t = this.add.text(VIEW.width / 2, r.y, r.text, { ...TEXT, fontSize: `${r.size}px`, color: r.color ?? '#f6f1e4', align: r.wrap ? 'left' : 'center', lineSpacing: 12 }).setOrigin(0.5);
      if (r.wrap) fit(wrap(t, lang() === 'zh' ? r.wrap : 1080), 1084, 520); else fit(t, 1180);
      objects.push(t);
    }
    objects.forEach((o, i) => this.tweens.add({ targets: o, alpha: { from: 0, to: 1 }, duration: 450, delay: 200 + i * 300 }));
    this.time.delayedCall(700, () => {
      const go = () => (page + 1 < PAGES[card].length ? this.scene.restart({ card, page: page + 1 }) : this.scene.start('world'));
      for (const k of ['E', 'SPACE', 'ENTER']) this.input.keyboard!.once(`keydown-${k}`, go);
      this.input.once('pointerdown', go);
    });
  }
}
