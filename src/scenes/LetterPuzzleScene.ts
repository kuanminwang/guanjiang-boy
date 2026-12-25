import { punct, tr } from '../i18n';
import Phaser from 'phaser';
import { knock } from '../sound';
import { LETTERS } from '../systems/story';
import { TEXT, fit, wrap } from '../ui';
import { SwapPuzzleScene } from './SwapPuzzleScene';

/** 第二夜：把四封信照節日先後排好 */
export class LetterPuzzleScene extends SwapPuzzleScene {
  protected readonly title = tr('照先後排好四封信');
  protected readonly rule = tr('看信上的月份，最早的放左邊，最晚的放右邊。');
  protected readonly start = [2, 0, 3, 1];
  protected readonly layout = { card: 400, marker: 216 };

  constructor() { super('letters'); }

  protected drawCard(index: number): Phaser.GameObjects.GameObject[] {
    const { month, day, text } = LETTERS[index];
    const g = this.add.graphics();
    g.fillStyle(0x1c1826).fillRect(-124, -156, 248, 312).fillStyle(0xf3e9d2).fillRect(-118, -150, 236, 300);
    g.fillStyle(0xc22e35).fillRect(-118, -88, 236, 4).fillStyle(0xd9c9a4).fillRect(-118, 142, 236, 8);
    const body = fit(wrap(this.add.text(-98, -66, '', { ...TEXT, fontSize: '28px', color: '#3a2a30', lineSpacing: 8 }), 200), 204, 202).setText(text);
    return [g, fit(this.label(0, -119, 32, `${month}${punct('・')}${day}`, '#a02a30'), 222), body];
  }

  protected isSolved(): boolean { return this.order.every((n, i) => n === i); }

  protected async finale(): Promise<void> {
    await this.wait(400);
    for (const g of this.groups) {
      knock(1.2);
      this.tweens.add({ targets: g, y: this.layout.card - 18, duration: 160, yoyo: true });
      await this.wait(450);
    }
    await this.wait(500);
  }
}
