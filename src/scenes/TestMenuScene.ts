import { tr } from '../i18n';
import Phaser from 'phaser';
import { startTest } from '../state';
import { CHECKPOINTS } from '../systems/checkpoints';
import { drawFrame } from '../frame';
import { INK, TEXT, VIEW, addHighlight, addHint, key, uiCamera } from '../ui';

const ROWS = 15;

/** 開發與測試用的選關畫面 */
export class TestMenuScene extends Phaser.Scene {
  constructor() { super('test'); }

  create(): void {
    uiCamera(this);
    let cursor = 0;
    drawFrame(this.add.graphics(), 60, 24, 1160, 672);
    const text = (y: number, size: number, value: string, color = INK.text, x = VIEW.width / 2) => this.add.text(x, y, value, { ...TEXT, fontSize: `${size}px`, color }).setOrigin(0.5);
    text(78, 40, tr('測試選關'), '#ffd75a');
    text(124, 24, tr('測試中不會存檔，原本的進度不受影響　｜　對戰中按 V 直接獲勝'), INK.dim);
    addHint(this, VIEW.width / 2, 662, [key('↑'), key('↓'), key('←'), key('→'), tr(' 選擇　'), key('E'), tr(' 開始　'), key('X'), tr(' 返回')]);
    const highlight = addHighlight(this, 440, 34);
    const entries = [
      { label: tr('圖鑑：全部解鎖'), run: () => { this.scene.start('bestiary', { all: true }); } },
      ...CHECKPOINTS.map((c) => ({ label: c.label, run: () => { startTest(c); this.scene.start('world'); } })),
      { label: tr('復活場景：試看'), run: () => { startTest(CHECKPOINTS[CHECKPOINTS.length - 1]); this.scene.start('revive', { enemy: 'boss_chen', preview: true }); } },
      ...(['boss_chair', 'boss_lintou', 'boss_chen'] as const).map((boss, i) => ({ label: tr('道別動畫：{0}', [tr('椅仔姑'), tr('林投姐'), tr('陳守娘')][i]), run: () => {
        const game = this.scene.manager;
        this.scene.start('finale', { boss, done: () => game.start('test') });
      } })),
    ];
    const start = () => entries[cursor].run();
    const items = entries.map((_, i) => text(160 + (i % ROWS) * 33, 26, '', undefined, i < ROWS ? 350 : 930).setInteractive({ useHandCursor: true })
      .on('pointerover', () => { cursor = i; show(); }).on('pointerdown', () => { cursor = i; start(); }));
    const show = () => { highlight.setPosition(items[cursor].x, items[cursor].y); items.forEach((t, i) => t.setText(i === cursor ? `▶ ${entries[i].label}` : entries[i].label).setColor(i === cursor ? INK.gold : INK.text)); };
    show();
    const kb = this.input.keyboard!;
    const move = (d: number) => { cursor = (cursor + d + items.length) % items.length; show(); };
    for (const k of ['UP', 'W']) kb.on(`keydown-${k}`, () => move(-1));
    for (const k of ['DOWN', 'S']) kb.on(`keydown-${k}`, () => move(1));
    for (const k of ['LEFT', 'A', 'RIGHT', 'D']) kb.on(`keydown-${k}`, () => { cursor = Math.min((cursor + ROWS) % (ROWS * 2), items.length - 1); show(); });
    for (const k of ['E', 'SPACE', 'ENTER']) kb.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) start(); });
    for (const k of ['X', 'ESC']) kb.on(`keydown-${k}`, () => this.scene.start('title'));
  }
}
