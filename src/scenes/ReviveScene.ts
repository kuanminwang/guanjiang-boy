import { tr } from '../i18n';
import Phaser from 'phaser';
import characters from '../data/characters.json';
import data from '../data/revive.json';
import { drawFrame } from '../frame';
import { sfx } from '../sound';
import { save, state } from '../state';
import { BESTIARY } from '../systems/bestiary';
import type { EnemyId } from '../systems/battle';
import { atLeast, mark } from '../systems/story';
import { INK, TEXT, VIEW, addHighlight, addHint, fit, key, uiCamera, wrap } from '../ui';

const nameOf = (id: keyof typeof characters) => characters[id].name;
const GROUND = 430, HERO_X = 330, GUIDE_X = 760, LAMPS = [470, 610, 900, 1040, 1180];

/** 落敗後：黑暗裡紅線亮起，燈一盞盞點亮，有人來帶路。結束後回到地圖 */
export class ReviveScene extends Phaser.Scene {
  private next: (() => void) | null = null;
  /** 燈籠畫在人物後面 */
  private lamps!: Phaser.GameObjects.Container;

  constructor() { super('revive'); }

  /** preview 為測試選關的試看，不影響進度，看完回到選單 */
  create({ enemy, preview = false }: { enemy: EnemyId; preview?: boolean }): void {
    uiCamera(this);
    this.next = null;
    this.cameras.main.fadeIn(500, 0, 0, 0);
    this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x07080f).setOrigin(0);
    const path = this.add.graphics().setAlpha(0.25);
    for (let row = 0; row < 3; row++) for (let i = -1; i < 14; i++) path.fillStyle([0x3a3648, 0x322e40][(i + row + 2) % 2]).fillRect(i * 100 + row * 40, GROUND - 14 + row * 28, 96, 24);

    this.lamps = this.add.container();
    const guideId = atLeast(state.progress, 'n1_rhyme') ? 'lantern_child' as const : 'master' as const;
    const hero = this.add.sprite(HERO_X, GROUND, 'boy', 0).setOrigin(0.5, 1).setScale(4).setAngle(-90).setPosition(HERO_X + 60, GROUND + 14).setTint(0x8a88a8);
    const thread = this.add.graphics().setAlpha(0);
    for (const [w, a] of [[12, 0.15], [6, 0.35], [2.5, 1]]) {
      thread.lineStyle(w, 0xff4a4a, a).beginPath();
      for (let x = HERO_X + 20; x <= VIEW.width; x += 10) { const y = GROUND - 30 + Math.sin(x / 90) * 16; if (x === HERO_X + 20) thread.moveTo(x, y); else thread.lineTo(x, y); }
      thread.strokePath();
    }
    const guide = this.add.sprite(VIEW.width + 80, GROUND, guideId, 6).setOrigin(0.5, 1).setScale(4);
    void this.run(enemy, preview, guideId, { path, hero, thread, guide });
  }

  private async run(enemy: EnemyId, preview: boolean, guideId: 'master' | 'lantern_child', o: { path: Phaser.GameObjects.Graphics; hero: Phaser.GameObjects.Sprite; thread: Phaser.GameObjects.Graphics; guide: Phaser.GameObjects.Sprite }): Promise<void> {
    // 立繪和平常對話一樣從右側滑入，下緣藏在對話框後面
    const art = this.add.image(1110, 524, `portrait_${guideId}`).setOrigin(0.5, 1).setAlpha(0);
    art.setScale(Math.min(470 / art.height, 480 / art.width));
    drawFrame(this.add.graphics(), 90, 520, 1100, 176);
    const speaker = this.add.text(130, 540, '', { ...TEXT, fontSize: '26px', color: INK.gold });
    const body = fit(wrap(this.add.text(130, 580, '', { ...TEXT, fontSize: '32px', color: INK.text }), 1020), 1024, 104);
    const hint = addHint(this, 1110, 668, [key('E'), tr(' 繼續')]).setVisible(false);
    for (const k of ['E', 'SPACE', 'ENTER']) this.input.keyboard!.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) this.next?.(); });
    this.input.on('pointerdown', () => this.next?.());
    const say = async (who: string, text: string) => {
      speaker.setText(who);
      body.setText(text).setAlpha(0);
      this.tweens.add({ targets: body, alpha: 1, duration: 250 });
      await this.pause(350);
      hint.setVisible(true);
      await new Promise<void>((done) => { this.next = () => { this.next = null; done(); }; });
      hint.setVisible(false);
    };

    const first = preview || mark(state.progress, 'revived');
    const pick = (list: string[]) => first ? list[0] : list[Math.floor(Math.random() * list.length)];
    await this.pause(500);
    if (first) await say('', data.first[0].text);
    sfx('thread');
    this.tweens.add({ targets: o.thread, alpha: 1, duration: 600 });
    this.tweens.add({ targets: o.path, alpha: 0.8, duration: 1500 });
    await say('', first ? data.first[1].text : pick(data.again));

    // 燈籠由遠而近點亮，帶路的人跟著走來
    LAMPS.slice().reverse().forEach((x, i) => this.time.delayedCall(i * 170, () => this.lamp(x)));
    o.guide.setFrame(6);
    this.tweens.add({ targets: o.guide, x: GUIDE_X - 260, duration: 1100, ease: 'Sine.easeOut' });
    await this.pause(1100);
    this.tweens.add({ targets: o.hero, angle: 0, x: HERO_X, y: GROUND, duration: 350 });
    o.hero.clearTint().setFrame(6).setFlipX(true);
    this.tweens.add({ targets: art, x: 1000, alpha: 1, duration: 350, ease: 'Quad.easeOut' });
    await say(nameOf(guideId), pick(data.guide[guideId]));
    await say(nameOf(guideId), data.tip + BESTIARY[enemy].tip);

    const retry = enemy.startsWith('boss_') && (await this.choose(body, speaker)) === 0;
    // 一起往燈光的方向走
    this.tweens.add({ targets: art, alpha: 0, duration: 250 });
    o.guide.setFlipX(true);
    if (this.anims.exists('boy-side')) o.hero.play('boy-side');
    this.tweens.add({ targets: [o.hero, o.guide], x: '+=230', duration: 900 });
    this.cameras.main.fadeOut(900, 255, 244, 214);
    await this.pause(950);
    if (preview) { this.scene.start('test'); return; }
    save();
    this.scene.resume('world', { result: 'lose', enemy, retry });
    this.scene.stop();
  }

  private lamp(x: number): void {
    const glow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    for (let r = 90; r > 0; r -= 6) glow.fillStyle(0xffa040, 0.022).fillCircle(x, GROUND - 90, r);
    const post = this.add.image(x, GROUND - 14, 'lantern').setOrigin(0.5, 1).setScale(3).setAlpha(0);
    this.lamps.add([post, glow]);
    this.tweens.add({ targets: [post, glow], alpha: 1, duration: 400 });
  }

  private pause(ms: number): Promise<void> { return new Promise((done) => { this.time.delayedCall(ms, done); }); }

  private choose(body: Phaser.GameObjects.Text, speaker: Phaser.GameObjects.Text): Promise<number> {
    speaker.setText('');
    body.setText('');
    return new Promise((done) => {
      let cursor = 0;
      const highlight = addHighlight(this, 420, 52);
      const texts = data.choices.map((_, i) => fit(this.add.text(VIEW.width / 2, 576 + i * 62, '', { ...TEXT, fontSize: '34px' }), 420).setOrigin(0.5).setInteractive({ useHandCursor: true })
        .on('pointerover', () => { cursor = i; show(); })
        .on('pointerdown', () => { cursor = i; show(); })); // 手指點下去前不會有移入事件
      const show = () => { highlight.setPosition(VIEW.width / 2, texts[cursor].y); texts.forEach((t, i) => t.setText(`${i === cursor ? '▶ ' : ''}${data.choices[i]}`).setColor(i === cursor ? INK.gold : INK.text)); };
      show();
      for (const k of ['UP', 'DOWN', 'W', 'S']) this.input.keyboard!.on(`keydown-${k}`, () => { cursor = 1 - cursor; sfx('select'); show(); });
      this.next = () => { this.next = null; sfx('confirm'); done(cursor); };
    });
  }
}
