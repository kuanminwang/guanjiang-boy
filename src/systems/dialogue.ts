import { typingSpeed } from '../i18n';

export interface Line { who: string; text: string; /** 找到這件老物件才會說；all 為全部找齊 */ relic?: string; /** scared 害怕（立繪會發抖）、sorry 愧疚、sad 主角難過；都換上不笑的那張圖 */ mood?: string }
export interface DialogueView { left: string | null; right: string | null; speaker: string; onLeft: boolean; shown: string; /** 整句，排版用 */ full: string; done: boolean; scared: boolean; /** 右側的人目前是不笑的表情 */ upset: boolean; /** 主角難過：說傷心話的前後，聽別人講時也不笑 */ heroSad: boolean }

export const NARRATOR = 'narrator';

/** 對話進度：逐字顯示、按一下補滿、再按一下換下一句。主角固定在左側，對方在右側；旁白沒有立繪。 */
export class Dialogue {
  private index = 0;
  private elapsed = 0;

  constructor(private readonly lines: Line[], private readonly hero = 'boy') {
    if (lines.length === 0) throw new Error('對話不可為空');
  }

  tick(seconds: number): void { this.elapsed += seconds; }

  /** 回傳 false 表示對話結束 */
  advance(): boolean {
    if (!this.view().done) { this.elapsed = Infinity; return true; }
    this.index++;
    this.elapsed = 0;
    return this.index < this.lines.length;
  }

  view(): DialogueView {
    const line = this.lines[Math.min(this.index, this.lines.length - 1)];
    const chars = [...line.text];
    const count = Math.min(chars.length, Math.floor(this.elapsed * typingSpeed()));
    const other = this.lines.find((l) => l.who !== this.hero && l.who !== NARRATOR)?.who ?? null;
    // 對方換人說話時，右側改站目前的說話者
    const spoken = this.lines.slice(0, this.index + 1).reverse().find((l) => l.who !== this.hero && l.who !== NARRATOR)?.who;
    const mine = (l: Line) => l.who === this.hero, at = Math.min(this.index, this.lines.length - 1);
    const last = this.lines.slice(0, at + 1).reverse().find(mine), next = this.lines.slice(at + 1).find(mine);
    const heroSad = line.who === this.hero ? line.mood === 'sad' : last?.mood === 'sad' || next?.mood === 'sad';
    // 對方的表情以他自己最近說的那句為準，輪到別人說話時不會變回原本的臉
    const right = spoken ?? other, theirs = (l: Line) => l.who === right;
    const face = this.lines.slice(0, at + 1).reverse().find(theirs) ?? this.lines.find(theirs);
    const cast = this.lines.some((l) => l.who !== NARRATOR);
    return { left: cast ? this.hero : null, right, speaker: line.who, onLeft: line.who === this.hero, full: line.text, shown: chars.slice(0, count).join(''), done: count === chars.length, scared: line.mood === 'scared', upset: !!face?.mood, heroSad };
  }
}
