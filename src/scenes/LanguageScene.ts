import Phaser from 'phaser';
import { drawFrame } from '../frame';
import { LANGS, LANG_IDS, changeLang, lang, tr } from '../i18n';
import { sfx } from '../sound';
import { isTesting } from '../state';
import { INK, TEXT, VIEW, addHighlight, addHint, fit, key, uiCamera } from '../ui';

/** 選擇語言；每種語言都用自己的文字寫，看不懂目前語言的人也找得到 */
export class LanguageScene extends Phaser.Scene {
  constructor() { super('language'); }

  create({ from }: { from: 'welcome' | 'title' | 'pause' }): void {
    uiCamera(this);
    const cx = VIEW.width / 2;
    if (from !== 'pause') this.add.image(cx, VIEW.height / 2, `screen_${from}`).setDisplaySize(VIEW.width, VIEW.height);
    this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18, 0.6).setOrigin(0);
    drawFrame(this.add.graphics(), cx - 280, 74, 560, 572);
    fit(this.add.text(cx, 134, tr('選擇語言'), { ...TEXT, fontSize: '44px', color: INK.gold }).setOrigin(0.5), 480);
    const back = () => { this.scene.start(from); };
    const choose = (i: number) => {
      sfx('confirm');
      if (LANG_IDS[i] === lang()) { back(); return; }
      // 測試中的進度沒有存檔，只能回到封面
      changeLang(LANG_IDS[i], from === 'welcome' ? 'welcome' : from === 'pause' && !isTesting() ? 'world' : 'title');
    };
    let cursor = LANG_IDS.indexOf(lang());
    const highlight = addHighlight(this, 460, 54).setX(cx);
    const texts = LANG_IDS.map((_, i) => this.add.text(cx, 212 + i * 62, '', { ...TEXT, fontSize: '36px' }).setOrigin(0.5).setInteractive({ useHandCursor: true })
      .on('pointerover', () => { cursor = i; show(); }).on('pointerdown', () => choose(i)));
    const show = () => {
      highlight.setY(texts[cursor].y);
      texts.forEach((t, i) => t.setText(`${i === cursor ? '▶ ' : ''}${LANGS[LANG_IDS[i]]}`).setColor(i === cursor ? INK.gold : INK.text));
    };
    show();
    addHint(this, cx, 606, [key('X'), tr(' 返回')]);
    const kb = this.input.keyboard!;
    const bind = (keys: string[], fn: () => void) => keys.forEach((k) => kb.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) fn(); }));
    const move = (d: number) => { cursor = (cursor + d + texts.length) % texts.length; sfx('select'); show(); };
    bind(['UP', 'W'], () => move(-1));
    bind(['DOWN', 'S'], () => move(1));
    bind(['E', 'SPACE', 'ENTER'], () => choose(cursor));
    bind(['X', 'ESC'], back);
  }
}
