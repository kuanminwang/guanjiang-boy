import { tr } from '../i18n';
import Phaser from 'phaser';
import { knock } from '../sound';
import { chairsInOrder, NOTCHES } from '../systems/story';
import { beatsOf } from '../systems/lyrics';
import { SwapPuzzleScene } from './SwapPuzzleScene';

const LYRICS = [tr('月光光'), tr('竹椅排排'), tr('你坐我也坐'), tr('還有一個')].map(beatsOf);
LYRICS[3].push('□', '□');
/** 一個單字一拍的語言，歌詞比較長，分成兩排 */
const WORDS = LYRICS.some((line) => line.some((w) => w.length > 2));

/** 第一夜：照請椅仔姑的歌排竹椅。排對後照刻痕敲出歌詞 */
export class ChairPuzzleScene extends SwapPuzzleScene {
  protected readonly title = tr('照請她的歌，排好竹椅');
  protected readonly rule = tr('一道刻痕＝歌詞的一個字。數數看，哪張椅子配哪一句？');
  protected readonly start = [5, 3, 6, 4];
  protected readonly layout = { card: 330, marker: 210 };
  private words: Phaser.GameObjects.Text[][] = [];

  constructor() { super('chairs'); }

  protected decorate(): void {
    this.words = LYRICS.map((line, i) => {
      this.label(this.slotX(i), 486, 24, tr('第{0}句', tr('一二三四')[i]), '#c3bfd0');
      if (WORDS) return this.twoRows(line, this.slotX(i));
      return line.map((ch, n) => this.label(this.slotX(i) + (n - (line.length - 1) / 2) * 36, 540, 36, ch, '#a9a2b8'));
    });
  }

  private twoRows(line: string[], cx: number): Phaser.GameObjects.Text[] {
    return [line.slice(0, 3), line.slice(3)].flatMap((row, r) => {
      const words = row.map((w) => this.label(0, 526 + r * 40, 30, w, '#a9a2b8')), width = words.reduce((n, w) => n + w.width + 10, -10), k = Math.min(1, 262 / width);
      let x = cx - (width * k) / 2;
      for (const w of words) { w.setFontSize(Math.floor(30 * k)); w.setX(x + w.width / 2); x += w.width + 10 * k; }
      return words;
    });
  }

  protected drawCard(notches: number): Phaser.GameObjects.GameObject[] {
    const g = this.add.graphics();
    g.fillStyle(0xf3e0b4).fillRect(-56, -82, 112, 62);
    g.fillStyle(0x4a2c24);
    for (let i = 0; i < notches; i++) g.fillRect(-(notches * 16 - 8) / 2 + i * 16, -72, 8, 42);
    return [this.add.image(0, 0, 'chair').setScale(8), g];
  }

  protected isSolved(): boolean { return chairsInOrder(this.order); }

  /** 每張椅子照刻痕敲擊，歌詞逐字亮起；最後兩下沒有字 */
  protected async finale(): Promise<void> {
    await this.wait(700);
    for (let i = 0; i < NOTCHES.length; i++) {
      for (let n = 0; n < NOTCHES[i]; n++) {
        knock(1 + i * 0.12);
        const word = this.words[i][n], blank = word.text === '□';
        word.setColor(blank ? '#ff7a6a' : '#ffd75a').setScale(1.3);
        this.tweens.add({ targets: word, scale: 1, duration: 200 });
        this.tweens.add({ targets: this.groups[i], y: this.layout.card - 12, duration: 70, yoyo: true });
        await this.wait(blank ? 620 : 300);
      }
      await this.wait(260);
    }
    await this.wait(700);
  }
}
