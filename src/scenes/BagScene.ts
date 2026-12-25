import { punct, spaced, tr } from '../i18n';
import Phaser from 'phaser';
import { drawBar, drawFrame, drawLabel } from '../frame';
import { sfx } from '../sound';
import { save, state } from '../state';
import { ITEMS, ITEM_IDS, cannotUse, useItem } from '../systems/items';
import { INK, TEXT, VIEW, fit, itemArt, uiCamera, wrap } from '../ui';

/** 背包：在地圖上使用道具 */
export class BagScene extends Phaser.Scene {
  constructor() { super('bag'); }

  create(): void {
    uiCamera(this);
    const cx = VIEW.width / 2, W = 960, left = cx - W / 2 + 40, { hero } = state;
    this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18, 0.6).setOrigin(0);
    drawFrame(this.add.graphics(), cx - W / 2, 50, W, 620);
    const text = (x: number, y: number, size: number, value = '', color = INK.text) => this.add.text(x, y, value, { ...TEXT, fontSize: `${size}px`, color }).setOrigin(0, 0.5);
    const title = text(cx + 20, 104, 44, tr('茄芷袋'), INK.gold).setOrigin(0.5);
    itemArt(this, 'bag', title.x - title.width / 2 - 46, 104, 64);
    const bars = this.add.graphics();
    const gap = spaced() ? 108 : 60, barW = 390 - gap;
    fit(text(left, 166, 24, tr('體力')), gap - 8); fit(text(cx + 10, 166, 24, tr('靈力')), gap - 8);
    const hp = text(left + gap + barW / 2, 166, 20, '', '#fff6e4').setOrigin(0.5), sp = text(cx + 10 + gap + barW / 2, 166, 20, '', '#fff6e4').setOrigin(0.5);
    const note = fit(text(cx, 636, 24, '', INK.gold), W - 60).setOrigin(0.5);

    const close = () => { save(); this.scene.resume('world'); this.scene.stop(); };
    const use = (i: number) => {
      const id = ITEM_IDS[i];
      if (!id) { close(); return; }
      const reason = cannotUse(hero, id);
      if (reason) { note.setText(reason); return; }
      const gains = useItem(hero, id);
      sfx('heal');
      note.setText([ITEMS[id].use, ...gains.map((g) => `${g.stat === 'hp' ? tr('體力') : tr('靈力')} +${g.amount}`)].join(punct('　')));
      show();
    };
    const cardW = (W - 80 - 12) / 2;
    const rows = [...ITEM_IDS, null].map((id, i) => {
      const x = id ? left + (i % 2) * (cardW + 12) : left, y = 200 + Math.floor(i / 2) * 112, w = id ? cardW : W - 80, h = id ? 102 : 64, plate = this.add.graphics();
      const label = id ? fit(text(x + 108, y + 32, 28), cardW - 120) : text(cx, y + h / 2, 30, tr('返回')).setOrigin(0.5);
      if (id) { itemArt(this, id, x + 56, y + h / 2, 74).setAlpha(hero[id] ? 1 : 0.35); fit(wrap(text(x + 108, y + 72, 19, ITEMS[id].desc, INK.dim), cardW - 120), cardW - 116, 50); }
      this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true })
        .on('pointerover', () => { cursor = i; show(); }).on('pointerdown', () => { cursor = i; show(); use(i); });
      return { id, x, y, w, h, plate, label };
    });
    let cursor = 0;
    const show = () => {
      rows.forEach(({ id, x, y, w, h, plate, label }, i) => {
        const off = id && cannotUse(hero, id);
        drawLabel(plate.clear(), x, y, w, h, i === cursor ? (off ? 0x4a3338 : 0x9a4320) : undefined);
        if (id) label.setText(`${ITEMS[id].name}${punct('　')}×${hero[id]}`);
        label.setColor(off ? INK.off : i === cursor ? INK.gold : INK.text);
      });
      hp.setText(`${hero.hp}/${hero.maxHp}`); sp.setText(`${hero.sp}/${hero.maxSp}`);
      bars.clear();
      drawBar(bars, left + gap, 153, barW, 26, hero.hp / hero.maxHp, 0xc72f2b, 0xf0786a);
      drawBar(bars, cx + 10 + gap, 153, barW, 26, hero.sp / hero.maxSp, 0x2f6fc4, 0x86b9f2);
    };
    show();
    const kb = this.input.keyboard!;
    const bind = (keys: string[], fn: () => void) => keys.forEach((k) => kb.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) fn(); }));
    const last = rows.length - 1, move = (to: number) => { cursor = to; sfx('select'); show(); };
    bind(['UP', 'W'], () => move(cursor === last ? last - 2 : cursor < 2 ? last : cursor - 2));
    bind(['DOWN', 'S'], () => move(cursor === last ? 0 : Math.min(last, cursor + 2)));
    bind(['LEFT', 'A', 'RIGHT', 'D'], () => { if (cursor !== last) move(cursor ^ 1); });
    bind(['E', 'SPACE', 'ENTER'], () => use(cursor));
    bind(['X', 'ESC', 'B'], close);
  }
}
