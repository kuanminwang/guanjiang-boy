import { punct, lang, tr } from '../i18n';
import Phaser from 'phaser';
import night1 from '../data/night1.json';
import night2 from '../data/night2.json';
import night3 from '../data/night3.json';
import { state } from '../state';
import { CLUES, atLeast, tellStory, type ClueDef } from '../systems/story';
import { GOLD, drawFrame } from '../frame';
import { INK, TEXT, VIEW, addHighlight, addHint, fit, key, uiCamera, wrap } from '../ui';

const ROWS = 9;
/** 內容欄的左緣、寬度與底線；外文比較長，面板也放大一些 */
const WIDE = lang() !== 'zh';
const PAGE = WIDE ? { x: 60, y: 40, w: 1160, h: 640, bar: 420, list: 100, text: 450, tw: 720, bottom: 604, hint: 642 } : { x: 140, y: 80, w: 1000, h: 560, bar: 500, list: 180, text: 540, tw: 550, bottom: 572, hint: 602 };
interface Codex { name: string; codex: string; size?: number }

/** 線索簿：左側清單，右側內容。推理完成後才標示物證或傳聞。 */
export class NotebookScene extends Phaser.Scene {
  private cursor = 0;

  constructor() { super('notebook'); }

  create(): void {
    uiCamera(this);
    this.cursor = 0;
    this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18, 0.6).setOrigin(0);
    drawFrame(this.add.graphics(), PAGE.x, PAGE.y, PAGE.w, PAGE.h);
    const text = (x: number, y: number, size: number, value = '', color = INK.text) => this.add.text(x, y, value, { ...TEXT, fontSize: `${size}px`, color });
    text(VIEW.width / 2, WIDE ? 100 : 136, 48, tr('線索簿'), '#ffd75a').setOrigin(0.5);
    this.add.rectangle(PAGE.bar, 180, 3, PAGE.bottom - 192, GOLD).setOrigin(0.5, 0);
    addHint(this, VIEW.width / 2, PAGE.hint, [key('↑'), key('↓'), tr(' 選擇　'), key('X'), tr(' 關閉')]);

    const p = state.progress;
    const found: (ClueDef | Codex)[] = p.clues.map((id) => CLUES[id]);
    for (const [who, from, parts] of [[tr('椅仔姑'), 'n1_ask', night1.story], [tr('林投姐'), 'n2_ask', night2.story], [tr('陳守娘'), 'n3_ask', night3.story]] as const) {
      if (!atLeast(p, from)) continue;
      const { known, text: codex } = tellStory(p, parts);
      found.push({ name: tr('{0}的故事 {1}/{2}', who, known, parts.length), codex, size: 24 });
    }
    if (atLeast(p, 'n2_ready')) found.push({ name: tr('圖鑑：椅仔姑'), codex: night1.codex });
    if (atLeast(p, 'n3_ready')) found.push({ name: tr('圖鑑：林投姐'), codex: night2.codex });
    if (atLeast(p, 'n3_end')) found.push({ name: tr('圖鑑：陳守娘'), codex: night3.codex });
    const title = fit(text(PAGE.text, 190, 36, '', '#ffd75a'), PAGE.tw), place = fit(text(PAGE.text, 240, 24, '', '#c3bfd0'), PAGE.tw);
    const body = fit(wrap(text(PAGE.text, 296, 32), PAGE.tw), PAGE.tw + 4, 214), tag = text(PAGE.text, 520, 24);
    const count = text(PAGE.bar - 60, WIDE ? 110 : 146, 24, '', '#c3bfd0').setOrigin(1, 0);
    if (!found.length) body.setText(tr('還沒有記下任何線索。'));
    let top = 0; // 清單超過九列時捲動
    const list = found.slice(0, ROWS).map((_, i) => fit(text(PAGE.list, 190 + i * 42, 24), PAGE.bar - PAGE.list - 12).setInteractive({ useHandCursor: true }).on('pointerdown', () => { this.cursor = top + i; show(); }));
    const highlight = addHighlight(this, 320, 38).setX((PAGE.list + PAGE.bar) / 2 - 6).setVisible(found.length > 0);
    list.forEach((t) => t.setDepth(1));
    const show = () => {
      if (!found.length) return;
      // 前後各留一列，點到邊緣就會繼續捲動
      top = Math.max(0, Math.min(Math.max(top, this.cursor - ROWS + 2), this.cursor - 1, found.length - ROWS));
      highlight.setY(list[this.cursor - top].getCenter().y ?? 0);
      list.forEach((t, i) => t.setText(`${top + i === this.cursor ? '▶' : punct('　')}${found[top + i].name}`).setColor(top + i === this.cursor ? INK.gold : INK.text));
      count.setText(found.length > ROWS ? `${this.cursor + 1}/${found.length}` : '');
      const c = found[this.cursor], codex = 'codex' in c;
      title.setText(c.name);
      fit(body, PAGE.tw + 4, codex ? PAGE.bottom - 238 : 214);
      body.setFontSize('codex' in c ? c.size ?? 20 : 32).setY(codex ? 238 : 296);
      if (codex) { place.setText(''); tag.setText(''); body.setText(c.codex.replaceAll('\n\n', '\n')); return; }
      place.setText(tr('發現地點：{0}', c.place)); body.setText(c.text);
      const judged = atLeast(p, c.judged);
      tag.setText(!judged ? tr('還不確定能不能當真') : c.fact ? tr('【物證】親眼可查') : tr('【傳聞】只是聽說')).setColor(!judged ? '#c3bfd0' : c.fact ? '#8ee69a' : '#ffb35c');
    };
    show();

    const kb = this.input.keyboard!;
    kb.addCapture('TAB');
    const move = (d: number) => { if (found.length) { this.cursor = (this.cursor + d + found.length) % found.length; show(); } };
    for (const k of ['UP', 'W']) kb.on(`keydown-${k}`, () => move(-1));
    for (const k of ['DOWN', 'S']) kb.on(`keydown-${k}`, () => move(1));
    for (const k of ['TAB', 'X', 'ESC']) kb.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) { this.scene.resume('world'); this.scene.stop(); } });
  }
}
