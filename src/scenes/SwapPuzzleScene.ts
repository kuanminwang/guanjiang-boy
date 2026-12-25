import { tr } from '../i18n';
import Phaser from 'phaser';
import { knock } from '../sound';
import { drawFrame } from '../frame';
import { INK, TEXT, VIEW, addHint, fit, key, uiCamera } from '../ui';

const COL = 276, LEFT = VIEW.width / 2 - COL * 1.5;

/** 四張卡片排順序的共用畫面：選一張再選另一張就交換，排對後自動完成 */
export abstract class SwapPuzzleScene extends Phaser.Scene {
  protected order: number[] = [];
  protected groups: Phaser.GameObjects.Container[] = [];
  private cursor = 0;
  private held: number | null = null;
  private solved = false;
  private marker!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Container;

  protected abstract readonly title: string;
  protected abstract readonly rule: string;
  protected abstract readonly start: number[];
  /** 卡片中心與游標的高度 */
  protected abstract readonly layout: { card: number; marker: number };
  protected abstract drawCard(value: number): Phaser.GameObjects.GameObject[];
  protected abstract isSolved(): boolean;
  /** 排對之後的演出 */
  protected abstract finale(): Promise<void>;
  protected decorate(): void { /* 需要額外說明的謎題再覆寫 */ }

  create(): void {
    uiCamera(this);
    this.order = [...this.start];
    this.cursor = 0;
    this.held = null;
    this.solved = false;
    this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18, 0.6).setOrigin(0);
    drawFrame(this.add.graphics(), 60, 50, 1160, 620);
    fit(this.label(VIEW.width / 2, 106, 48, this.title, '#ffd75a'), 1060);
    fit(this.label(VIEW.width / 2, 158, 28, this.rule), 1080);
    this.hint = addHint(this, VIEW.width / 2, 628, [key('←'), key('→'), tr(' 選擇　'), key('E'), tr(' 拿起／交換　'), key('X'), tr(' 離開')]);
    this.decorate();
    this.groups = this.order.map((value, slot) => {
      const box = this.add.container(this.slotX(slot), this.layout.card, this.drawCard(value)).setSize(230, 260).setInteractive({ useHandCursor: true });
      return box.on('pointerdown', () => { if (!this.solved) { this.cursor = this.groups.indexOf(box); this.pick(this.cursor); } });
    });
    this.marker = this.label(0, this.layout.marker, 36, '▼', '#ffd75a');
    this.refresh();

    const kb = this.input.keyboard!;
    const bind = (keys: string[], fn: () => void) => keys.forEach((k) => kb.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat && !this.solved) fn(); }));
    bind(['LEFT', 'A'], () => this.move(-1));
    bind(['RIGHT', 'D'], () => this.move(1));
    bind(['E', 'SPACE', 'ENTER'], () => this.pick(this.cursor));
    bind(['X', 'ESC'], () => this.close(false));
  }

  protected slotX(slot: number): number { return LEFT + slot * COL; }
  protected wait(ms: number): Promise<void> { return new Promise((done) => this.time.delayedCall(ms, () => done())); }
  protected label(x: number, y: number, size: number, value = '', color = INK.text): Phaser.GameObjects.Text {
    return this.add.text(x, y, value, { ...TEXT, fontSize: `${size}px`, color }).setOrigin(0.5);
  }

  private move(d: number): void { this.cursor = (this.cursor + d + 4) % 4; this.refresh(); }

  private pick(i: number): void {
    knock(0.8);
    if (this.held === null) { this.held = i; this.refresh(); return; }
    const a = this.held;
    this.held = null;
    [this.order[a], this.order[i]] = [this.order[i], this.order[a]];
    [this.groups[a], this.groups[i]] = [this.groups[i], this.groups[a]];
    this.refresh();
    if (this.isSolved()) void this.finish();
  }

  private refresh(): void {
    this.groups.forEach((g, i) => this.tweens.add({ targets: g, x: this.slotX(i), y: this.layout.card - (this.held === i ? 24 : 0), duration: 160 }));
    this.marker.setX(this.slotX(this.cursor));
  }

  private async finish(): Promise<void> {
    this.solved = true;
    this.marker.setVisible(false);
    this.hint.setVisible(false);
    await this.finale();
    this.close(true);
  }

  private close(solved: boolean): void {
    this.scene.resume('world', { solved });
    this.scene.stop();
  }
}
