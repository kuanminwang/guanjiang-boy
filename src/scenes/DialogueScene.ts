import Phaser from 'phaser';
import characters from '../data/characters.json';
import { sfx } from '../sound';
import { state } from '../state';
import { withName } from '../systems/name';
import { readingSpeed } from '../i18n';
import { Dialogue, NARRATOR, spokenLength, type DialogueView, type Line } from '../systems/dialogue';
import { PLATE_RED, drawFrame, drawLabel } from '../frame';
import { INK, TEXT, VIEW, addHighlight, fit, typeset, uiCamera } from '../ui';

const BOX = { x: 40, y: 520, w: 1200, h: 176 };
const PORTRAIT = { height: 500, bottom: 556, left: 250, right: 1030, maxWidth: 560 };

/** 立繪對話：雙方分站左右，說話者亮起並往前，聆聽者變暗退後。 */
export class DialogueScene extends Phaser.Scene {
  private dialogue!: Dialogue;
  private left: Phaser.GameObjects.Image | null = null;
  private right: Phaser.GameObjects.Image | null = null;
  private plate!: Phaser.GameObjects.Graphics;
  private nameText!: Phaser.GameObjects.Text;
  private body!: Phaser.GameObjects.Text;
  private arrow!: Phaser.GameObjects.Text;
  /** 目前顯示的這句 */
  private line = '';
  /** 正在慢慢說的句子；說完就是 null */
  private telling: { laid: string; ms: number } | null = null;
  private speaker = '';
  private rightId: string | null = null;
  private leftPose = 'boy';
  private choosing = false;
  /** 只有對方一人，站在畫面中央 */
  private solo = false;
  private cursor = 0;

  constructor() { super('dialogue'); }

  create({ lines: raw, choices, from = 'world', solo = false }: { lines: Line[]; choices?: string[]; from?: string; solo?: boolean }): void {
    uiCamera(this);
    this.solo = solo;
    this.dialogue = new Dialogue(raw.map((l) => ({ ...l, text: withName(l.text, state.name) })));
    this.speaker = '';
    this.line = '';
    this.telling = null;
    this.choosing = false;
    this.cursor = 0;
    this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18, 0.45).setOrigin(0).setDepth(-2);
    this.right = null;
    this.rightId = null;
    const view = this.dialogue.view();
    this.leftPose = view.heroSad ? 'boy_sad' : 'boy';
    this.left = view.left && !solo ? this.portrait(this.leftPose, PORTRAIT.left, -1) : null;
    const pose = this.poseOf(view);
    if (pose) this.showRight(pose);

    drawFrame(this.add.graphics(), BOX.x, BOX.y, BOX.w, BOX.h);
    this.plate = this.add.graphics();
    this.nameText = this.add.text(0, BOX.y - 6, '', { ...TEXT, fontSize: '36px', color: '#ffe9a8' }).setOrigin(0.5);
    this.body = this.add.text(BOX.x + 60, BOX.y + 40, '', { ...TEXT, fontSize: '36px', color: INK.text, lineSpacing: 2 });
    this.arrow = this.add.text(BOX.x + BOX.w - 84, BOX.y + BOX.h - 42, '▼', { ...TEXT, fontSize: '24px', color: '#f0bd4a' }).setOrigin(0.5);

    const close = (choice?: number) => { this.scene.resume(from, { choice }); this.scene.stop(); };
    const next = () => {
      sfx('select', 0.35);
      if (this.choosing) { close(this.cursor); return; }
      if (this.telling) { this.body.setText(this.telling.laid); this.telling = null; return; }
      if (this.dialogue.advance()) return;
      if (choices) { this.showChoices(choices, close); return; }
      close();
    };
    const onKey = (e: KeyboardEvent) => { if (!e.repeat) next(); };
    for (const key of ['E', 'SPACE', 'ENTER']) this.input.keyboard!.on(`keydown-${key}`, onKey);
    this.input.on('pointerdown', () => { if (!this.choosing) next(); });
  }

  update(_time: number, delta: number): void {
    if (this.choosing) return;
    const v = this.dialogue.view();
    if (v.text !== this.line) {
      this.line = v.text;
      const laid = typeset(this.body, v.text, BOX.w - 120, 122, 36);
      this.telling = v.slow ? { laid, ms: 0 } : null;
      this.body.setText(v.slow ? '' : laid);
    }
    if (this.telling) {
      const { laid } = this.telling, n = spokenLength(laid, (this.telling.ms += delta), 3000 / readingSpeed());
      this.body.setText(laid.slice(0, n));
      if (n === laid.length) this.telling = null;
    }
    // 害怕的人說話時，立繪微微發抖
    this.right?.setAngle(v.scared ? Math.sin(this.time.now / 22) * 0.5 : 0);
    this.arrow.setVisible(!this.telling && Math.floor(this.time.now / 400) % 2 === 0);
    const pose = this.poseOf(v);
    const mine = v.heroSad ? 'boy_sad' : 'boy';
    if (this.left && mine !== this.leftPose) {
      this.leftPose = mine;
      this.left.setTexture(`portrait_${mine}`);
      this.left.setScale(Math.min(PORTRAIT.height / this.left.height, PORTRAIT.maxWidth / this.left.width));
    }
    // 同一個人換了表情，也要重畫
    if (v.speaker === this.speaker && pose === this.rightId) return;
    this.speaker = v.speaker;
    if (pose && pose !== this.rightId) this.showRight(pose);
    if (v.speaker === NARRATOR) {
      this.nameText.setText('');
      this.plate.clear();
      if (this.left) this.focus(this.left, PORTRAIT.left, -1, false);
      if (this.right) this.focus(this.right, this.solo ? VIEW.width / 2 : PORTRAIT.right, 1, false);
      return;
    }
    this.nameText.setText(v.onLeft ? state.name : characters[v.speaker as keyof typeof characters].name);
    const w = this.nameText.width + 56, x = v.onLeft ? BOX.x + 32 : BOX.x + BOX.w - 32 - w;
    this.nameText.setX(x + w / 2);
    drawLabel(this.plate.clear(), x, BOX.y - 34, w, 56, PLATE_RED);
    if (this.left) this.focus(this.left, PORTRAIT.left, -1, v.onLeft);
    if (this.right) this.focus(this.right, this.solo ? VIEW.width / 2 : PORTRAIT.right, 1, !v.onLeft);
  }

  private poseOf(v: DialogueView): string | null {
    return v.right && v.upset && this.textures.exists(`portrait_${v.right}_scared`) ? `${v.right}_scared` : v.right;
  }

  /** 右側換人；還沒有立繪的角色就留空 */
  private showRight(id: string): void {
    this.right?.destroy();
    this.rightId = id;
    this.right = this.textures.exists(`portrait_${id}`) ? this.portrait(id, this.solo ? VIEW.width / 2 : PORTRAIT.right, 1) : null;
  }

  /** 最後一句說完後列出選項，問題留在對話框裡 */
  private showChoices(choices: string[], done: (i: number) => void): void {
    this.choosing = true;
    this.arrow.setVisible(false);
    const w = 560, h = choices.length * 64 + 64, y = 470 - h, x = this.solo ? 690 : 360;
    // 蓋在立繪上層
    drawFrame(this.add.graphics(), x, y, w, h);
    const highlight = addHighlight(this, 480, 54).setX(x + w / 2);
    const texts = choices.map((_, i) => fit(this.add.text(x + w / 2, y + 64 + i * 64, '', { ...TEXT, fontSize: '36px' }), 490).setOrigin(0.5).setInteractive({ useHandCursor: true })
      .on('pointerover', () => { this.cursor = i; show(); }).on('pointerdown', () => done(i)));
    const show = () => { highlight.setY(texts[this.cursor].y); texts.forEach((t, i) => t.setText(`${i === this.cursor ? '▶ ' : ''}${choices[i]}`).setColor(i === this.cursor ? INK.gold : INK.text)); };
    show();
    const move = (d: number) => { this.cursor = (this.cursor + d + choices.length) % choices.length; show(); };
    for (const k of ['UP', 'W']) this.input.keyboard!.on(`keydown-${k}`, () => move(-1));
    for (const k of ['DOWN', 'S']) this.input.keyboard!.on(`keydown-${k}`, () => move(1));
  }

  private portrait(id: string, x: number, side: -1 | 1): Phaser.GameObjects.Image {
    const image = this.add.image(x + side * 90, PORTRAIT.bottom, `portrait_${id}`).setOrigin(0.5, 1).setAlpha(0).setDepth(-1);
    return image.setScale(Math.min(PORTRAIT.height / image.height, PORTRAIT.maxWidth / image.width));
  }

  private focus(image: Phaser.GameObjects.Image, x: number, side: -1 | 1, active: boolean): void {
    image.setTint(active ? 0xffffff : 0x6a6880);
    this.tweens.add({ targets: image, x: active ? x : x + side * 36, alpha: 1, duration: 180, ease: 'Quad.easeOut' });
  }
}
