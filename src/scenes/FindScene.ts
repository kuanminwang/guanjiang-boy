import { tr } from '../i18n';
import Phaser from 'phaser';
import { drawFrame, drawLabel } from '../frame';
import { ITEMS, RELICS, isRelic, type ItemId, type RelicId } from '../systems/items';
import { INK, TEXT, VIEW, addHint, fit, itemArt, key, shrink, uiCamera, wrap } from '../ui';

/** 第一次得到某樣東西時，跳出大圖與介紹 */
export class FindScene extends Phaser.Scene {
  constructor() { super('find'); }

  create({ id, lines }: { id: ItemId | RelicId; lines: string[] }): void {
    uiCamera(this);
    const { name, story } = isRelic(id) ? RELICS[id] : ITEMS[id];
    this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18, 0.6).setOrigin(0);
    const relic = isRelic(id) ? RELICS[id] : null, top = relic ? 80 : 150;
    drawFrame(this.add.graphics(), 170, top, 940, relic ? 560 : 420);
    drawLabel(this.add.graphics(), 210, top + 46, 300, 300, 0x3a3f68);
    const art = itemArt(this, id, 360, top + 196, 250), { scale } = art;
    this.tweens.add({ targets: art, scale: { from: scale * 0.5, to: scale }, duration: 380, ease: 'Back.easeOut' });
    const text = (y: number, size: number, value: string, color = INK.text) => this.add.text(546, y, value, { ...TEXT, fontSize: `${size}px`, color, lineSpacing: 6 });
    text(top + 46, 24, id === 'amulet' ? tr('師父給的') : isRelic(id) ? tr('找到老物件！') : tr('第一次撿到！'), INK.dim);
    fit(text(top + 78, 44, name, INK.gold), 520);
    const body = wrap(text(top + 150, 26, story), 520);
    const more = relic ? [wrap(text(0, 24, tr('有人說：「{0}」', relic.rumour), INK.dim), 520), wrap(text(0, 26, tr('其實：{0}', relic.truth), '#ffe9a8'), 520)] : [];
    const gain = fit(text(0, 25, lines.join('\n'), INK.gold), 520);
    shrink([body, ...more], [26, 24, 26].slice(0, 1 + more.length), () => {
      let end = body.y + body.height;
      more.forEach((t, i) => { t.setY(end + (i ? 8 : 18)); end = t.y + t.height; });
      gain.setY(Math.max(top + 288, end + 14));
      return gain.y + gain.height;
    }, relic ? 588 : 516);
    addHint(this, VIEW.width / 2, relic ? 610 : 540, [key('E'), tr(' 或點一下，收好')]);
    // 稍等一下才接受按鍵，免得走路時誤按掉
    this.time.delayedCall(450, () => {
      const close = () => { this.scene.resume('world'); this.scene.stop(); };
      for (const k of ['E', 'SPACE', 'ENTER', 'X', 'ESC']) this.input.keyboard!.once(`keydown-${k}`, close);
      this.input.once('pointerdown', close);
    });
  }
}
