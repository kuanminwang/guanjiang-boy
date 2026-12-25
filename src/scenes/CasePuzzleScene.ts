import { tr } from '../i18n';
import Phaser from 'phaser';
import night3 from '../data/night3.json';
import { knock } from '../sound';
import { CLUES, type ClueId } from '../systems/story';
import { drawFrame } from '../frame';
import { INK, TEXT, VIEW, addHint, fit, key, uiCamera, wrap } from '../ui';

const CARDS: ClueId[] = ['bolt', 'script', 'petition', 'silver'];
const COL = 280, LEFT = VIEW.width / 2 - COL * 1.5, CARD_Y = 412;

/** 第三夜：替案卷上的每句假話，找出能推翻它的物證 */
export class CasePuzzleScene extends Phaser.Scene {
  constructor() { super('case'); }

  create(): void {
    uiCamera(this);
    let step = 0, cursor = 0, busy = false;
    this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18, 0.6).setOrigin(0);
    drawFrame(this.add.graphics(), 40, 24, 1200, 672);
    const label = (x: number, y: number, size: number, value = '', color = INK.text) => this.add.text(x, y, value, { ...TEXT, fontSize: `${size}px`, color }).setOrigin(0.5);
    const title = fit(label(VIEW.width / 2, 72, 36, '', '#ffd75a'), 1100);
    fit(label(VIEW.width / 2, 118, 26, tr('案卷上這句話是假的。下面哪一件，能證明它是假的？')), 1120);
    this.add.graphics().fillStyle(0xf3e9d2).fillRect(190, 152, 900, 84).fillStyle(0xc22e35).fillRect(190, 152, 8, 84);
    const lie = fit(label(VIEW.width / 2, 194, 36, '', '#3a2a30'), 820);
    const strike = this.add.rectangle(230, 196, 820, 6, 0xc22e35).setOrigin(0, 0.5).setScale(0, 1);
    const message = fit(wrap(label(VIEW.width / 2, 598, 28, '', '#ffe9a8').setAlign('center'), 1120), 1124, 74);
    addHint(this, VIEW.width / 2, 656, [key('←'), key('→'), tr(' 選擇　'), key('E'), tr(' 拿出物證　'), key('X'), tr(' 離開')]);

    const cards = CARDS.map((id, i) => {
      const g = this.add.graphics();
      const body = fit(wrap(this.add.text(-112, -84, '', { ...TEXT, fontSize: '24px', color: '#3a2a30', lineSpacing: 6 }), 226), 230, 218).setText(CLUES[id].text);
      return this.add.container(LEFT + i * COL, CARD_Y, [g, fit(label(0, -118, 28, CLUES[id].name, '#a02a30'), 236), body]).setSize(256, 290).setInteractive({ useHandCursor: true })
        .on('pointerover', () => { if (!busy) { cursor = i; show(); } }).on('pointerdown', () => { cursor = i; show(); void pick(); });
    });
    const show = () => cards.forEach((c, i) => {
      const on = i === cursor;
      (c.list[0] as Phaser.GameObjects.Graphics).clear().fillStyle(on ? 0xffd75a : 0x1c1826).fillRect(-130, -147, 260, 294)
        .fillStyle(0xf3e9d2).fillRect(-124, -141, 248, 282).fillStyle(0xc22e35).fillRect(-124, -94, 248, 3);
      c.setY(CARD_Y - (on ? 10 : 0)).setAlpha(on ? 1 : 0.82);
    });
    const ask = () => {
      title.setText(tr('推翻假話　{0}／{1}', step + 1, night3.case.length));
      lie.setText(night3.case[step].lie);
      strike.setScale(0, 1);
      message.setText('');
    };
    const wait = (ms: number) => new Promise<void>((done) => this.time.delayedCall(ms, () => done()));
    const pick = async () => {
      if (busy) return;
      const { answer, hint, truth } = night3.case[step];
      knock(0.8);
      if (CARDS[cursor] !== answer) { message.setText(CARDS[cursor] === 'script' ? tr('話本只是聽來的故事，不能當證據。') : hint); return; }
      busy = true;
      knock(1.3);
      this.tweens.add({ targets: strike, scaleX: 1, duration: 350 });
      message.setText(truth);
      await wait(2300);
      if (++step < night3.case.length) { ask(); busy = false; } else close(true);
    };
    const close = (solved: boolean) => { this.scene.resume('world', { solved }); this.scene.stop(); };
    const kb = this.input.keyboard!;
    const bind = (keys: string[], fn: () => void) => keys.forEach((k) => kb.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat && !busy) fn(); }));
    const move = (d: number) => { cursor = (cursor + d + CARDS.length) % CARDS.length; show(); };
    bind(['LEFT', 'A'], () => move(-1));
    bind(['RIGHT', 'D'], () => move(1));
    bind(['E', 'SPACE', 'ENTER'], () => void pick());
    bind(['X', 'ESC'], () => close(false));
    ask();
    show();
  }
}
