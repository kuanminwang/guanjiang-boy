import Phaser from 'phaser';
import { music } from '../sound';
import opening from '../data/opening.json';
import { askForName } from '../nameInput';
import { save, state } from '../state';
import type { Line } from '../systems/dialogue';
import { VIEW, drawNight, mosaic, uiCamera } from '../ui';

/** 新遊戲開場：師父說明背景與目標，再請玩家取名 */
export class OpeningScene extends Phaser.Scene {
  private after: ((choice?: number) => void) | null = null;

  constructor() { super('opening'); }

  create(): void {
    uiCamera(this);
    music('title');
    mosaic(this, 'in', 900);
    drawNight(this);
    this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18, 0.25).setOrigin(0);
    const resume = (_s: unknown, data?: { choice?: number }) => { const f = this.after; this.after = null; f?.(data?.choice); };
    this.events.on(Phaser.Scenes.Events.RESUME, resume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.RESUME, resume));
    this.cameras.main.fadeIn(500, 11, 13, 24);
    this.time.delayedCall(600, () => this.talk(opening.welcome, () => this.askName()));
  }

  private talk(lines: Line[], after: (choice?: number) => void, choices?: string[], solo = true): void {
    this.after = after;
    this.scene.launch('dialogue', { lines, choices, solo, from: 'opening' });
    this.scene.pause();
  }

  private askName(lines: Line[] = opening.askName): void {
    this.talk(lines, async (i = 0) => {
      state.name = i === 0 ? await askForName(this.game.canvas) : opening.presets[i - 1];
      this.confirm();
    }, [opening.ownName, ...opening.presets]);
  }

  private confirm(): void {
    this.talk(opening.confirm, (i) => {
      if (i !== 0) { this.askName(opening.askName.slice(-1)); return; }
      this.talk(opening.begin, () => {
        save();
        this.cameras.main.fadeOut(500, 11, 13, 24).once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('world'));
      }, undefined, false);
    }, opening.confirmChoices);
  }
}
