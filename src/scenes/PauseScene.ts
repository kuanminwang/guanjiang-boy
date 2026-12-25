import { LANGS, lang, tr } from '../i18n';
import Phaser from 'phaser';
import { onScreenChange, onTap, screenLabel, screenMode, switchScreen } from '../fullscreen';
import { isOn, sfx, toggle } from '../sound';
import { autoRun, toggleAutoRun } from '../settings';
import { isTesting, state } from '../state';
import { atLeast } from '../systems/story';
import { drawFrame } from '../frame';
import { INK, TEXT, VIEW, addHighlight, fit, uiCamera } from '../ui';

/** 遊戲中的選單：繼續，或回到封面 */
export class PauseScene extends Phaser.Scene {
  constructor() { super('pause'); }

  create(): void {
    uiCamera(this);
    const cx = VIEW.width / 2;
    this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18, 0.6).setOrigin(0);
    drawFrame(this.add.graphics(), cx - 280, 34, 560, 652);
    const text = (y: number, size: number, value = '', color = INK.text) => fit(this.add.text(cx, y, value, { ...TEXT, fontSize: `${size}px`, color }), 490).setOrigin(0.5);
    text(86, 46, tr('選單'), '#ffd75a');
    text(646, 24, isTesting() ? tr('測試模式，不會存檔') : tr('進度已經存好，隨時可以接著玩'), INK.dim);
    const close = () => { this.scene.resume('world'); this.scene.stop(); };
    const flip = (kind: 'music' | 'effects') => () => { toggle(kind); show(); };
    const items: { label: () => string; run: () => void }[] = [
      { label: () => tr('繼續遊戲'), run: close },
      ...(atLeast(state.progress, 'fight') ? [{ label: () => tr('茄芷袋（道具）'), run: () => { this.scene.start('bag'); } }, { label: () => tr('圖鑑'), run: () => { this.scene.start('bestiary'); } }] : []),
      { label: () => tr('音樂：{0}', isOn('music') ? tr('開') : tr('關')), run: flip('music') },
      { label: () => tr('音效：{0}', isOn('effects') ? tr('開') : tr('關')), run: flip('effects') },
      { label: () => tr('自動奔跑：{0}', autoRun() ? tr('開') : tr('關')), run: () => { toggleAutoRun(); this.scene.get('world').events.emit('progress'); show(); } },
      { label: () => tr('語言：{0}', LANGS[lang()]), run: () => { this.scene.start('language', { from: 'pause' }); } },
      ...(screenMode ? [{ label: screenLabel, run: switchScreen }] : []),
      { label: () => tr('離開遊戲，回到封面'), run: () => { this.scene.stop('world'); this.scene.start('title'); } },
    ];
    let cursor = 0;
    const highlight = addHighlight(this, 460, 50).setX(cx), gap = Math.min(60, 438 / (items.length - 1));
    const texts = items.map((item, i) => {
      const t = text(154 + i * gap, 36).setInteractive({ useHandCursor: true }).on('pointerover', () => { cursor = i; show(); });
      if (item.run === switchScreen) onTap(t, switchScreen); else t.on('pointerdown', () => item.run());
      return t;
    });
    const show = () => { highlight.setY(texts[cursor].y); texts.forEach((t, i) => t.setText(i === cursor ? `▶ ${items[i].label()}` : items[i].label()).setColor(i === cursor ? INK.gold : INK.text)); };
    show();
    onScreenChange(this, show);
    const kb = this.input.keyboard!;
    const bind = (keys: string[], fn: () => void) => keys.forEach((k) => kb.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) fn(); }));
    const move = (d: number) => { cursor = (cursor + d + items.length) % items.length; sfx('select'); show(); };
    bind(['UP', 'W'], () => move(-1));
    bind(['DOWN', 'S'], () => move(1));
    bind(['E', 'SPACE', 'ENTER'], () => items[cursor].run());
    bind(['X', 'ESC'], close);
  }
}
