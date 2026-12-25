import { isSpoken, punct, spaced, tr, typingSpeed } from '../i18n';
import Phaser from 'phaser';
import characters from '../data/characters.json';
import enemies from '../data/enemies.json';
import skills from '../data/skills.json';
import { music, sfx } from '../sound';
import { restore, save, state, unlockedSummons } from '../state';
import { Battle, MOVES, catchBreath, gainExp, type Action, type BattleEvent, type EnemyId, type MoveId, type Result, type SkillId } from '../systems/battle';
import { record } from '../systems/bestiary';
import { ITEMS, ITEM_IDS, type ItemId } from '../systems/items';
import { withName } from '../systems/name';
import { GOLD, addAvatar, drawBadge, drawBar, drawFrame, drawLabel } from '../frame';
import { INK, TEXT, VIEW, addHint, fit, itemArt, key, drawNight, typeset, uiCamera, wrap } from '../ui';

interface Option { label: string; desc: string; action?: Action; open?: Menu; run?: () => void; locked?: string; general?: SkillId; item?: ItemId; note?: string }
interface Rect { x: number; y: number; w: number; h: number }
interface Button { rect: Rect; plate: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text; box: Phaser.GameObjects.Container }
type Menu = 'root' | 'fight' | 'bag' | 'summon' | 'guess'

/** 體力條的左緣；外文標籤比較長，要多留一點 */
const BAR_X = spaced() ? 236 : 200, FOE_BAR_X = spaced() ? 950 : 906;
/** 每個字的停留時間（毫秒） */
const PER_CHAR = 1500 / typingSpeed();
const HERO_X = 290, ENEMY_X = 960, FLOOR = 512;
/** 指令按鈕的範圍：左邊留給說明，中間是大按鈕，右邊窄欄放次要指令 */
const MENU: Rect = { x: 452, y: 524, w: 612, h: 168 }, SIDE: Rect = { x: 1074, y: 524, w: 170, h: 168 }, WIDE: Rect = { ...MENU, w: 792 }, GAP = 8;
/** 把範圍切成等分的格子 */
const grid = ({ x, y, w, h }: Rect, cols: number, rows: number): Rect[] => {
  const cw = (w - GAP * (cols - 1)) / cols, ch = (h - GAP * (rows - 1)) / rows;
  return Array.from({ length: cols * rows }, (_, i) => ({ x: x + (i % cols) * (cw + GAP), y: y + Math.floor(i / cols) * (ch + GAP), w: cw, h: ch }));
};
const SUMMONS = Object.keys(skills) as SkillId[];
const nameOf = (id: string) => characters[id as keyof typeof characters].name;

/** 回合制對戰畫面：讀取玩家指令，交給 Battle 計算，再依序演出事件。 */
export class BattleScene extends Phaser.Scene {
  private battle!: Battle;
  private enemyId!: EnemyId;
  private heroArt!: Phaser.GameObjects.Image;
  private enemyArt!: Phaser.GameObjects.Image;
  private bars!: Phaser.GameObjects.Graphics;
  private heroText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private spText!: Phaser.GameObjects.Text;
  private enemyText!: Phaser.GameObjects.Text;
  private intentText!: Phaser.GameObjects.Text;
  private message!: Phaser.GameObjects.Text;
  private buttons: Button[] = [];
  /** 觸控時第一下只看說明，記住點過哪一個 */
  private armed = -1;
  private again!: Phaser.GameObjects.Text;
  private options: Option[] = [];
  private cursor = 0;
  private menu: Menu = 'root';
  private actorKey = '';
  /** 椅仔姑第二階段的分身 */
  private clones: Phaser.GameObjects.Image[] = [];
  private cloneNotes: Phaser.GameObjects.Text[] = [];
  /** 這一題已經答錯過的選項 */
  private tried = new Set<string>();
  /** 首領提出的問題，回答前一直留在畫面上 */
  private question!: Phaser.GameObjects.Text;
  private busy = true;
  private winNow = false;
  /** 腳踏七星後，圍在小男孩身邊的七顆星 */
  private stars!: Phaser.GameObjects.Container;
  /** 防禦時擋在前面的光 */
  private shield!: Phaser.GameObjects.Graphics;
  /** 結陣時正在場上出招的官將 */
  private onStage: Phaser.GameObjects.Image | null = null;
  private shownHp = 0;
  private shownQi = 0;
  private skip: (() => void) | null = null;
  private openedAt = 0;

  constructor() { super('battle'); }

  create({ id, key }: { id: EnemyId; key?: string }): void {
    uiCamera(this);
    this.enemyId = id;
    this.actorKey = key ?? id;
    this.clones = [];
    this.cloneNotes = [];
    this.buttons = [];
    this.battle = new Battle(state.hero, id, Math.random, id === 'paper' && state.progress.stage === 'fight');
    this.onStage = null;
    this.busy = true;
    this.skip = null;
    if (record(state.progress, 'met', id)) save();
    sfx('encounter');
    music('battle');
    this.shownHp = state.hero.hp;
    this.shownQi = this.battle.qi;

    const night = drawNight(this).setDepth(-2);
    for (const x of [HERO_X, ENEMY_X]) night.fillStyle(0x2a2638, 0.45).fillEllipse(x, 500, 400, 56);
    this.heroArt = this.portrait('boy', -260, 340);
    this.enemyArt = this.portrait(id, VIEW.width + 300, 350);
    this.tweens.add({ targets: this.heroArt, x: HERO_X, duration: 420, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: this.enemyArt, x: ENEMY_X, duration: 420, ease: 'Cubic.easeOut' });

    this.stars = this.add.container(HERO_X, 340, Array.from({ length: 7 }, (_, i) => this.add.star(Math.cos(i * Math.PI * 2 / 7) * 150, Math.sin(i * Math.PI * 2 / 7) * 150, 5, 6, 14, 0xffe07a))).setVisible(false);
    this.tweens.add({ targets: this.stars, angle: 360, duration: 9000, repeat: -1 });
    this.shield = this.add.graphics({ x: HERO_X, y: 340 }).setAlpha(0);
    this.shield.fillStyle(0xffd75a, 0.16).fillEllipse(0, 0, 330, 380).lineStyle(8, 0xffe9a8, 0.95).strokeEllipse(0, 0, 330, 380);

    drawFrame(this.add.graphics(), 20, 512, 1240, 192);
    drawFrame(this.add.graphics(), 20, 20, 420, 132);
    drawFrame(this.add.graphics(), 840, 20, 420, 132);
    this.bars = this.add.graphics().setDepth(0);
    addAvatar(this, 'boy', 34, 34, 104);
    addAvatar(this, id, 1142, 34, 104);
    drawBadge(this.add.graphics(), 348, 32, 76, 27);
    const row = (x: number, y: number, size: number, value = '', color = INK.text) => this.text(x, y, size, color).setOrigin(0, 0.5).setText(value).setStroke('#1d0f0d', 3);
    this.heroText = fit(row(152, 46, 25), 188);
    this.levelText = this.text(386, 45, 19, '#3a2310').setOrigin(0.5);
    fit(row(152, 84, 21, tr('體力')), BAR_X - 158); fit(row(152, 118, 21, tr('靈力')), BAR_X - 158); fit(row(858, 84, 21, tr('煞氣')), FOE_BAR_X - 864);
    this.hpText = row((BAR_X + 424) / 2, 84, 19, '', '#fff6e4').setOrigin(0.5);
    this.spText = row((BAR_X + 424) / 2, 118, 19, '', '#fff6e4').setOrigin(0.5);
    this.enemyText = row(858, 46, 25);
    this.intentText = row(858, 119, 22, '', '#ffb35c');
    this.message = this.text(64, 540, 32);
    this.layout(1130, 32, 540);
    this.again = this.text(MENU.x + MENU.w / 2, 490, 26, INK.gold).setOrigin(0.5).setText(tr('再點一下，就使用')).setStroke('#1d0f0d', 8).setVisible(false);

    this.tried.clear();
    this.question = fit(wrap(this.text(56, 534, 25, INK.gold), 380), 390, 92).setVisible(false);

    const kb = this.input.keyboard!;
    const bind = (keys: string[], fn: () => void) => keys.forEach((k) => kb.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) fn(); }));
    bind(['LEFT', 'A'], () => this.move(-1, 0));
    bind(['RIGHT', 'D'], () => this.move(1, 0));
    bind(['UP', 'W'], () => this.move(0, -1));
    bind(['DOWN', 'S'], () => this.move(0, 1));
    bind(['E', 'SPACE', 'ENTER'], () => this.confirm());
    bind(['X', 'ESC', 'BACKSPACE'], () => { if (!this.busy && this.menu !== 'root') this.openMenu('root'); });
    this.input.on('pointerdown', () => this.skip?.());
    // 開發版才有：按 V 直接獲勝；演出中按下，會等輪到玩家時生效
    this.winNow = false;
    if (import.meta.env.DEV) bind(['V'], () => { this.winNow = true; if (!this.busy) void this.play(this.battle.skipToWin()); });

    this.refresh();
    this.cameras.main.flash(260, 246, 241, 228);
    void this.intro();
  }

  private async intro(): Promise<void> {
    await this.say(tr('{0}出現了！', nameOf(this.enemyId)));
    const { open } = enemies[this.enemyId];
    if (this.battle.boss) await this.tell(open, isSpoken(open));
    else await this.say(open);
    if (this.winNow) { await this.play(this.battle.skipToWin()); return; }
    await this.teach();
    this.openMenu('root');
  }

  /** 教學：師父先說明這一課要做什麼 */
  private async teach(): Promise<void> {
    for (const line of this.battle.lesson?.before ?? []) await this.tell(line, true, 'master');
  }

  // ── 選單 ──
  private openMenu(menu: Menu): void {
    this.menu = menu;
    this.openedAt = this.time.now;
    this.busy = false;
    this.options = this.buildOptions(menu);
    const { lesson } = this.battle;
    if (lesson && menu === 'root') {
      const page: Menu = lesson.kind === 'item' ? 'bag' : 'fight';
      for (const o of this.options) if (o.open !== page) o.locked = tr('先照師父說的，用「{0}」試試看。', lesson.name);
    }
    const n = this.options.length;
    const rects = menu === 'root' ? grid(WIDE, 2, 2)
      : menu === 'fight' ? grid(MENU, 2, 2)
      : menu === 'summon' || menu === 'bag' ? grid(MENU, 3, 2)
      : menu === 'guess' && !this.battle.round!.ask ? grid(MENU, 2, 2)
      : grid(MENU, 1, n);
    if (menu !== 'root') {
      this.options.push({ label: tr('返回'), desc: tr('回到上一頁。'), open: 'root' });
      rects.push(SIDE);
    }
    this.showQuestion(menu === 'guess' ? this.battle.round?.ask : undefined);
    this.layout(380, 26, this.question.visible ? this.question.y + this.question.height + 6 : 536);
    this.showButtons(rects);
    this.select(0);
  }

  private layout(width: number, size: number, y: number): void {
    fit(wrap(this.message, width), width + 4, 694 - y).setFontSize(size).setPosition(56, y);
  }

  private clearButtons(): void {
    this.buttons.forEach(({ box }) => box.destroy());
    this.buttons = [];
    this.again.setVisible(false);
  }

  private showButtons(rects: Rect[]): void {
    this.clearButtons();
    this.armed = -1;
    this.buttons = this.options.map((o, i) => {
      const rect = rects[i], { x, y, w, h } = rect, plate = this.add.graphics(), label = this.text(x + w / 2, y + h / 2, 34).setText(o.label).setOrigin(0.5);
      const parts: Phaser.GameObjects.GameObject[] = [plate];
      if (o.general) {
        const shade = !!o.locked, { short, tag } = skills[o.general];
        parts.push(...addAvatar(this, o.general, x + 9, y + 9, h - 18, shade));
        label.setText(shade ? punct('？？？') : short).setFontSize(25).setOrigin(0, 0.5).setPosition(x + h, y + 26);
        parts.push(fit(this.text(x + h, y + 55, 19, INK.dim), w - h - 8).setOrigin(0, 0.5).setText(shade ? tr('尚未回應') : tr('{0}・靈力 {1}', tag, this.battle.cost(o.general))));
      }
      if (o.item) {
        const some = state.hero[o.item] > 0;
        parts.push(itemArt(this, o.item, x + 42, y + h / 2, 58).setAlpha(some ? 1 : 0.35), this.text(x + h, y + 57, 20, some ? INK.text : INK.off).setOrigin(0, 0.5).setText(`×${state.hero[o.item]}`));
        label.setOrigin(0, 0.5).setPosition(x + h, y + 26);
        // 外文名字比較長，可以排成兩行
        if (spaced()) fit(wrap(label.setLineSpacing(-6), w - h - 8), w - h - 4, 46).setFontSize(22); else label.setFontSize(25);
      }
      if (o.note) {
        label.setFontSize(30).setY(y + h / 2 - 13);
        parts.push(fit(this.text(x + w / 2, y + h / 2 + 20, 20, INK.dim), w - 24).setOrigin(0.5).setText(o.note));
      }
      label.setScale(Math.min(1, (o.general || o.item ? w - h - 10 : w - 28) / label.width));
      const zone = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true })
        .on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.wasTouch) this.select(i); })
        .on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { if (!this.busy) { e.stopPropagation(); this.tap(i, p.wasTouch); } });
      return { rect, plate, label, box: this.add.container(0, 0, [...parts, label, zone]) };
    });
  }

  /** 手指沒有停留：需要看說明的指令，第一下先顯示說明，第二下才使用 */
  private tap(i: number, touch: boolean): void {
    const o = this.options[i];
    if (!o) return;
    this.select(i);
    const instant = !touch || !!o.open || !!o.run || this.menu === 'fight';
    if (instant || o.locked || this.armed === i) { this.confirm(); return; }
    this.armed = i;
    sfx('select');
    this.again.setVisible(true);
  }

  /** 她的問話留在下方對話框左上角，依據寫在底下 */
  private showQuestion(ask?: string): void {
    this.question.setText(ask ? `${nameOf(this.enemyId)}${punct('：')}${ask}` : '').setVisible(!!ask);
  }

  private buildOptions(menu: Menu): Option[] {
    if (menu === 'guess') return this.battle.round!.options.map(({ label, desc }, pick) => ({ label, desc, action: { kind: 'guess', pick }, locked: this.tried.has(label) ? tr('這句話，剛才說過了。換一句吧。') : undefined }));
    if (menu === 'bag') return ITEM_IDS.map((id) => ({ label: ITEMS[id].name, desc: `${ITEMS[id].name}\n${ITEMS[id].desc.replace(tr('對戰用。'), '')}`, item: id, action: { kind: 'item', id } }));
    if (menu === 'fight') return (Object.keys(MOVES) as MoveId[]).map((id) => ({ label: MOVES[id].name, note: MOVES[id].cost ? tr('{0}・靈力 {1}', MOVES[id].note, MOVES[id].cost) : MOVES[id].note, desc: `${punct(`「${MOVES[id].name}」`)}\n${MOVES[id].desc}`, action: { kind: id } }));
    return menu === 'summon'
      ? SUMMONS.map((id) => ({ label: `${skills[id].tag}・${skills[id].short}`, desc: `${nameOf(id)}${spaced() ? ': ' : ''}${punct(`「${skills[id].name}」`)}\n${skills[id].desc}`, action: { kind: 'summon', id }, general: id, locked: unlockedSummons().includes(id) ? undefined : tr('這位官將還沒有回應召請。') }))
      : [
        { label: tr('戰鬥'), desc: tr('用自己的招式應戰。'), open: 'fight' },
        { label: tr('官將攻擊'), desc: tr('召請官將登場，每位各有專長。'), open: 'summon', locked: unlockedSummons().length ? undefined : tr('還沒有官將回應你的召請。') },
        { label: tr('道具'), desc: tr('打開背包，用道具補充體力或靈力。'), open: 'bag' },
        // 首領戰不能逃，問話時這一格改成回答她
        this.battle.round ? { ...this.battle.boss!.respond, open: 'guess' } : { label: tr('逃跑'), desc: this.battle.blocked({ kind: 'flee' }) ?? tr('離開對戰，一定會成功。'), action: { kind: 'flee' } },
      ];
  }

  private select(i: number): void {
    if (this.busy || !this.options[i]) return;
    this.cursor = i;
    this.again.setVisible(false);
    this.buttons.forEach(({ rect: { x, y, w, h }, plate, label }, n) => {
      const o = this.options[n], off = o.locked || (o.action && this.battle.blocked(o.action));
      drawLabel(plate.clear(), x, y, w, h, n === i ? (off ? 0x4a3338 : 0x9a4320) : undefined);
      label.setColor(off ? INK.off : n === i ? INK.gold : INK.text);
    });
    this.message.setText(this.options[i].desc);
    this.focusClone(this.menu === 'guess' && i < this.clones.length ? i : null);
  }

  /** 往指定方向找最近的按鈕；到底了就從另一頭繞回來 */
  private move(dx: number, dy: number): void {
    if (this.busy) return;
    const at = this.buttons.map(({ rect: { x, y, w, h } }) => ({ x: x + w / 2, y: y + h / 2 })), here = at[this.cursor];
    const near = at.map((p, i) => ({ i, along: (p.x - here.x) * dx + (p.y - here.y) * dy, side: Math.abs((p.x - here.x) * dy) + Math.abs((p.y - here.y) * dx) })).filter(({ i }) => i !== this.cursor);
    const ahead = near.filter((n) => n.along > 10).sort((a, b) => a.along + a.side * 3 - b.along - b.side * 3);
    const behind = near.filter((n) => n.along < -10 && n.side < 60).sort((a, b) => a.along - b.along);
    const next = ahead[0] ?? behind[0];
    if (next) { sfx('select'); this.select(next.i); }
  }

  private confirm(): void {
    if (this.busy) { this.skip?.(); return; }
    // 連按時不會誤選第一個回答
    if (this.menu === 'guess' && this.time.now - this.openedAt < 700) return;
    const o = this.options[this.cursor];
    const reason = o.locked ?? (o.action && this.battle.blocked(o.action));
    if (reason) { this.message.setText(reason); return; }
    sfx('confirm');
    if (o.open) { this.openMenu(o.open); return; }
    if (o.run) { o.run(); return; }
    if (o.action?.kind === 'guess') this.tried.add(o.label);
    const { lesson } = this.battle;
    void this.play(this.battle.act(o.action!), lesson?.after);
  }

  // ── 演出 ──
  private async play(events: BattleEvent[], taught?: string[]): Promise<void> {
    this.busy = true;
    this.showQuestion();
    this.clearButtons();
    this.layout(1130, 32, 540);
    this.intentText.setText('');
    // 首領最後那句話之前，她先倒下
    const last = events.at(-1), settle = this.battle.boss && last?.type === 'end' && last.result === 'win' ? events.at(-2) : null;
    for (const e of events) {
      if (e === settle) await this.collapse();
      if (e.type === 'say') await (e.story ? this.tell(e.text, !!e.voice) : this.say(e.text));
      else if (e.type === 'summon') await (e.line ? this.takeStage(e.id, e.line) : this.summon(e.id));
      else if (e.type === 'move') await this.perform(e.id);
      else if (e.type === 'guarded') await this.deflect();
      else if (e.type === 'hit') await this.hit(e.target, e.amount);
      else if (e.type === 'heal') { sfx('heal'); if (e.stat === 'hp') this.shownHp += e.amount; this.refresh(); this.pop(HERO_X, `+${e.amount}`, e.stat === 'hp' ? '#8ee69a' : '#86c5ff'); await this.wait(450); }
      else if (e.type === 'rage') await this.rage();
      else { await this.finish(e.result); return; }
    }
    this.refresh();
    this.tweens.add({ targets: this.shield, alpha: 0, duration: 200 });
    // 最後階段不用玩家操作，官將輪流上場結陣
    if (this.battle.phase === 3) { await this.play(this.battle.seal()); return; }
    if (this.winNow) { await this.play(this.battle.skipToWin()); return; }
    if (taught) {
      for (const line of taught) await this.tell(line, true, 'master');
      await this.teach();
    }
    // 她在問話時直接打開回答選單
    this.openMenu(this.battle.round ? 'guess' : 'root');
  }

  /** 結陣：官將輪流換上場，站到小男孩的位置出招 */
  private async takeStage(id: SkillId, line: string): Promise<void> {
    const old = this.onStage ?? this.heroArt;
    this.tweens.add({ targets: old, x: -280, duration: 260, ease: 'Cubic.easeIn', onComplete: () => { if (old !== this.heroArt) old.destroy(); } });
    await this.pause(240);
    const art = this.onStage = this.portrait(id, -280, 352).setDepth(-1);
    this.message.setText(line);
    this.tweens.add({ targets: art, x: HERO_X, duration: 300, ease: 'Back.easeOut' });
    await this.wait(Math.max(900, 300 + line.length * PER_CHAR));
    this.tweens.add({ targets: art, x: HERO_X + 110, duration: 130, yoyo: true, hold: 160, ease: 'Quad.easeOut' });
    await this.pause(110);
    this.signature(id);
    await this.pause(230);
  }

  /** 每位官將出招的樣子 */
  private signature(id: SkillId): void {
    const fx = this.add.graphics(), y = 330;
    const vanish = (ms: number, more: object = {}) => this.tweens.add({ targets: fx, alpha: 0, duration: ms, ...more, onComplete: () => fx.destroy() });
    const V = (px: number, py: number) => new Phaser.Math.Vector2(px, py);
    if (id === 'lantern_child') {
      // 燈光掃過去
      for (const [w, a] of [[190, 0.25], [120, 0.35], [55, 0.6]]) fx.fillStyle(0xffe08a, a).fillPoints([V(430, y), V(ENEMY_X + 120, y - w), V(ENEMY_X + 120, y + w)], true);
      vanish(600);
    } else if (id === 'general_red') {
      // 一道火焰刀氣飛過去
      for (const [w, c] of [[46, 0xd8381e], [28, 0xff8a2a], [12, 0xfff0a8]]) fx.lineStyle(w, c, 0.95).beginPath().arc(0, 0, 150, -1.15, 1.15).strokePath();
      fx.setPosition(380, y);
      vanish(260, { delay: 240 });
      this.tweens.add({ targets: fx, x: ENEMY_X - 90, duration: 260, ease: 'Quad.easeIn' });
    } else if (id === 'general_blue') {
      // 寒氣收緊成圈
      fx.setPosition(ENEMY_X, y).setScale(2);
      for (const [r, w] of [[190, 10], [160, 4]]) fx.lineStyle(w, 0xbfe6ff, 0.95).strokeCircle(0, 0, r);
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, c = Math.cos(a), s = Math.sin(a); fx.fillStyle(0xe8f7ff, 0.95).fillPoints([V(c * 215 - s * 13, s * 215 + c * 13), V(c * 215 + s * 13, s * 215 - c * 13), V(c * 130, s * 130)], true); }
      this.tweens.add({ targets: fx, scale: 0.95, duration: 240, ease: 'Cubic.easeIn' });
      vanish(320, { delay: 420 });
    } else if (id === 'tiger') {
      // 三道爪痕
      for (let k = -1; k <= 1; k++) for (const [w, c] of [[26, 0xe8962a], [10, 0xfff6d0]]) fx.fillStyle(c).fillPoints([V(ENEMY_X + 120 + k * 80, y - 170), V(ENEMY_X + k * 80 + w, y + w / 2), V(ENEMY_X - 120 + k * 80, y + 170), V(ENEMY_X + k * 80 - w, y - w / 2)], true);
      vanish(520, { delay: 120 });
    } else if (id === 'general_green') {
      // 三叉直刺，三道勁光
      for (const d of [-60, 0, 60]) for (const [w, c, a] of [[20, 0x3fae5a, 0.5], [7, 0xf4ffd8, 1]]) fx.fillStyle(c, a).fillPoints([V(430, y + d - w), V(ENEMY_X + 150, y + d * 0.7), V(430, y + d + w)], true);
      this.cameras.main.shake(220, 0.005);
      vanish(420, { delay: 80 });
    } else {
      // 判官落筆，蓋上朱印
      fx.fillStyle(0xa8231f, 0.92).fillRoundedRect(-125, -125, 250, 250, 22).lineStyle(8, 0xffe9c8).strokeRoundedRect(-108, -108, 216, 216, 14);
      const word = fit(this.text(0, 0, 150, '#ffe9c8'), 200).setOrigin(0.5).setText(skills.judge.tag), stamp = this.add.container(ENEMY_X, y, [fx, word]).setScale(2.4).setAlpha(0);
      this.tweens.add({ targets: stamp, scale: 1, alpha: 1, duration: 200, ease: 'Cubic.easeIn' });
      this.tweens.add({ targets: stamp, alpha: 0, duration: 380, delay: 620, onComplete: () => stamp.destroy() });
    }
  }

  /** 陣法完成：最後一位退場，她撐不住倒下 */
  private async collapse(): Promise<void> {
    const last = this.onStage;
    if (last) this.tweens.add({ targets: last, x: -300, duration: 320, ease: 'Cubic.easeIn' });
    this.enemyArt.setTint(0x8f8aa8);
    this.tweens.add({ targets: this.enemyArt, y: FLOOR + 90, angle: 4, duration: 900, ease: 'Bounce.easeOut' });
    await this.pause(1000);
  }

  /** 小男孩自己的四招 */
  private async perform(id: MoveId): Promise<void> {
    const fx = this.add.graphics();
    const fade = (ms: number) => this.tweens.add({ targets: fx, alpha: 0, duration: ms, onComplete: () => fx.destroy() });
    if (id === 'attack') {
      sfx('palm');
      this.tweens.add({ targets: this.heroArt, x: HERO_X + 70, duration: 110, yoyo: true, ease: 'Quad.easeOut' });
      // 五道雷光，從掌心竄向對方
      for (let k = 0; k < 5; k++) {
        const pts = Array.from({ length: 9 }, (_, i) => new Phaser.Math.Vector2(430 + i * 58, 330 + (i / 8) * (k - 2) * 52 + (i % 8 ? Phaser.Math.Between(-24, 24) : 0)));
        fx.lineStyle(12, 0xffc93a, 0.35).strokePoints(pts).lineStyle(4, 0xfffbe0, 1).strokePoints(pts);
      }
      fade(320);
      await this.wait(240);
    } else if (id === 'step') {
      this.tweens.add({ targets: this.heroArt, y: FLOOR - 24, duration: 100, yoyo: true, repeat: 2 });
      for (let k = 0; k < 3; k++) {
        this.time.delayedCall(90 + k * 200, () => {
          sfx('hit');
          this.cameras.main.shake(90, 0.003);
          const ring = this.add.ellipse(HERO_X + 120 + k * 190, FLOOR - 14, 120, 30).setStrokeStyle(7, 0xffd75a);
          this.tweens.add({ targets: ring, scale: 2.2, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
        });
      }
      fx.destroy();
      await this.wait(660);
      this.heroArt.setY(FLOOR + 6);
    } else if (id === 'guard') {
      sfx('confirm');
      fx.destroy();
      this.tweens.add({ targets: this.shield, alpha: 1, scale: { from: 0.7, to: 1 }, duration: 220, ease: 'Back.easeOut' });
      await this.wait(320);
    } else {
      sfx('formation');
      fx.destroy();
      this.stars.setVisible(true).setScale(0.3);
      this.tweens.add({ targets: this.stars, scale: 1, duration: 480, ease: 'Back.easeOut' });
      await this.wait(600);
    }
  }

  /** 防禦成功：光罩一閃，把煞氣彈開 */
  private async deflect(): Promise<void> {
    sfx('hit');
    this.pop(HERO_X, tr('擋下！'), '#ffe9a8');
    this.tweens.add({ targets: this.shield, scale: 1.12, duration: 90, yoyo: true, repeat: 1 });
    await this.wait(420);
  }

  private async summon(id: SkillId): Promise<void> {
    sfx('summon');
    const shade = this.add.rectangle(0, 0, VIEW.width, 512, 0x0b0d18, 0.6).setOrigin(0);
    const band = this.add.rectangle(VIEW.width / 2, 300, VIEW.width, 250, 0x7d2626, 0.95).setStrokeStyle(5, GOLD).setScale(1, 0);
    const art = this.portrait(id, -300, 500);
    const title = fit(this.text(900, 270, 48, '#ffd75a'), 640).setOrigin(0.5).setText(skills[id].name).setAlpha(0);
    const name = this.text(900, 330, 36).setOrigin(0.5).setText(nameOf(id)).setAlpha(0);
    this.message.setText(tr('召請{0}！', nameOf(id)));
    this.tweens.add({ targets: band, scaleY: 1, duration: 140 });
    this.tweens.add({ targets: art, x: 420, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: [title, name], alpha: 1, duration: 200, delay: 160 });
    await this.wait(1050);
    await new Promise<void>((done) => this.tweens.add({ targets: [shade, band, art, title, name], alpha: 0, duration: 180, onComplete: () => done() }));
    [shade, band, art, title, name].forEach((o) => o.destroy());
  }

  /** 答錯：畫面轉紅，她逼近過來 */
  private async rage(): Promise<void> {
    sfx('encounter');
    this.message.setText('');
    this.question.setVisible(false);
    const red = this.add.rectangle(0, 0, VIEW.width, 512, 0xb01818, 0).setOrigin(0);
    const { scaleX, scaleY } = this.enemyArt;
    this.enemyArt.setTint(0xff5a4a);
    this.cameras.main.shake(600, 0.004);
    this.tweens.add({ targets: red, fillAlpha: 0.45, duration: 160, yoyo: true, repeat: 1, onComplete: () => red.destroy() });
    this.tweens.add({ targets: this.enemyArt, scaleX: scaleX * 1.15, scaleY: scaleY * 1.15, duration: 320, yoyo: true, onComplete: () => this.enemyArt.setScale(scaleX, scaleY).clearTint() });
    this.pop(ENEMY_X, tr('暴怒！'), '#ff5a4a');
    await this.wait(750);
  }

  private async hit(target: 'hero' | 'enemy', amount: number): Promise<void> {
    const enemy = target === 'enemy';
    const art = enemy ? this.enemyArt : this.heroArt, x = enemy ? ENEMY_X : HERO_X;
    sfx(enemy ? 'hit' : 'hurt');
    if (enemy) this.shownQi -= amount; else this.shownHp -= amount;
    this.refresh();
    this.pop(x, `${amount}`, enemy ? '#ffd75a' : '#ff7a6a');
    if (!enemy) this.cameras.main.shake(130, 0.005);
    art.setTint(0xff8a7a);
    this.tweens.add({ targets: art, x: x + (enemy ? 22 : -22), duration: 55, yoyo: true, repeat: 2, onComplete: () => { art.setX(x).clearTint(); } });
    await this.wait(460);
  }

  private async finish(result: Result): Promise<void> {
    if (result === 'win') {
      const { boss } = this.battle;
      music(null);
      if (!boss) sfx('victory');
      if (!boss) this.tweens.add({ targets: this.enemyArt.setData('gone', true), alpha: 0, y: FLOOR - 50, duration: 700 });
      const { exp } = enemies[this.enemyId];
      const levels = gainExp(state.hero, exp);
      const first = record(state.progress, 'won', this.enemyId);
      if (!boss) await this.say(tr('鎮煞完成！獲得 {0} 點經驗。', exp));
      if (first && !boss) await this.say(tr('「{0}」記進圖鑑了。', nameOf(this.enemyId)));
      const rest = !boss && !levels && this.enemyId !== 'paper' ? catchBreath(state.hero) : { hp: 0, sp: 0 };
      if (rest.hp || rest.sp) {
        sfx('heal');
        this.shownHp = state.hero.hp;
        this.refresh();
        if (rest.hp) this.pop(HERO_X, `+${rest.hp}`, '#8ee69a');
        await this.say(tr('喘了口氣，{0}。', [rest.hp && tr('體力回復 {0} 點', rest.hp), rest.sp && tr('靈力回復 {0} 點', rest.sp)].filter(Boolean).join(punct('，'))));
      }
      if (levels && !boss) await this.say(tr('升到 {0} 級了！體力和靈力全部補滿了。', state.hero.level));
      if (this.enemyId.startsWith('ghost_') && !state.settled.includes(this.actorKey)) state.settled.push(this.actorKey);
    } else if (result === 'lose') {
      music(null);
      sfx('defeat');
      restore();
      await new Promise<void>((done) => { this.cameras.main.fadeOut(700, 0, 0, 0).once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => done()); });
      this.scene.launch('revive', { enemy: this.enemyId });
      this.scene.stop();
      return;
    }
    if (result === 'win' && this.battle.boss) await new Promise<void>((done) => { this.cameras.main.fadeOut(450, 0, 0, 0).once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => done()); });
    // 平時的傷會留著；首領戰後和練習時補滿
    if (this.battle.boss || this.enemyId === 'paper') restore();
    this.scene.resume('world', { result, enemy: this.enemyId });
    this.scene.stop();
  }

  private async say(text: string): Promise<void> {
    this.message.setText(withName(text, state.name));
    await this.wait(Math.max(850, 420 + text.length * PER_CHAR));
  }

  /** 故事台詞：逐字出現，沒說完不能跳過，說完要按一下才繼續 */
  private async tell(text: string, voice: boolean, who: string = this.enemyId): Promise<void> {
    const line = withName(text, state.name);
    if (voice) this.question.setText(nameOf(who)).setVisible(true);
    this.message.setText('');
    this.layout(1130, 32, voice ? 580 : 540);
    const laid = typeset(this.message, line, 1130, voice ? 100 : 120, 32), steps = Math.max(1, line.length);
    await new Promise<void>((done) => {
      let n = 0;
      this.time.addEvent({ delay: PER_CHAR, repeat: steps - 1, callback: () => { this.message.setText(laid.slice(0, Math.ceil(laid.length * ++n / steps))); if (n === steps) done(); } });
    });
    const next = addHint(this, 1150, 672, [key('E'), tr(' 繼續')]);
    const blink = this.tweens.add({ targets: next, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });
    await new Promise<void>((done) => { this.skip = () => { this.skip = null; done(); }; });
    blink.remove();
    next.destroy();
    this.showQuestion();
    this.layout(1130, 32, 540);
  }

  /** 等待一段時間，按確定鍵或點擊可提前跳過 */
  private wait(ms: number): Promise<void> {
    return new Promise((done) => {
      const finish = () => { timer.remove(); this.skip = null; done(); };
      const timer = this.time.delayedCall(ms, finish);
      this.skip = finish;
    });
  }

  /** 演出中的停頓，不能跳過 */
  private pause(ms: number): Promise<void> { return new Promise((done) => { this.time.delayedCall(ms, done); }); }

  private pop(x: number, text: string, color: string): void {
    const t = fit(this.text(x, 250, 72, color), 480).setOrigin(0.5).setText(text).setStroke('#1c1826', 12);
    this.tweens.add({ targets: t, y: 190, alpha: { from: 1, to: 0 }, duration: 850, ease: 'Cubic.easeIn', onComplete: () => t.destroy() });
  }

  private refresh(): void {
    const { hero } = this.battle, b = this.battle;
    const idle = !b.over;
    this.heroText.setText(state.name);
    this.levelText.setText(`Lv ${hero.level}`);
    this.hpText.setText(`${this.shownHp}/${hero.maxHp}`);
    this.spText.setText(`${hero.sp}/${hero.maxSp}`);
    const marks = [b.veil && tr('護煞'), b.hidden && tr('隱身'), b.exposed && tr('破綻'), b.covered && b.boss!.cover.mark, b.illusion && b.boss!.illusionMark].filter(Boolean).join('・');
    this.enemyText.setText(`${nameOf(this.enemyId)}${marks ? punct(`【${marks}】`) : ''}`).setScale(1);
    this.enemyText.setScale(Math.min(1, 274 / this.enemyText.width));
    this.intentText.setText(idle ? tr('意圖：{0}', b.intentText) : '').setScale(1);
    this.intentText.setScale(Math.min(1, 274 / this.intentText.width));
    // 打倒後正在淡出，不要再讓牠現形
    if (!this.enemyArt.getData('gone')) this.enemyArt.setAlpha(b.hidden ? 0.3 : !b.illusion ? 1 : b.boss!.clones ? 0 : 0.35);
    this.showClones(b.illusion ? b.boss!.clones ?? null : null);
    this.stars.setVisible(b.focused);
    this.bars.clear();
    drawBar(this.bars, BAR_X, 72, 424 - BAR_X, 24, this.shownHp / hero.maxHp, 0xc72f2b, 0xf0786a);
    drawBar(this.bars, BAR_X, 106, 424 - BAR_X, 24, hero.sp / hero.maxSp, 0x2f6fc4, 0x86b9f2);
    drawBar(this.bars, FOE_BAR_X, 72, 1130 - FOE_BAR_X, 24, this.shownQi / b.maxQi, 0x8240b4, 0xc793ec);
  }

  private showClones(notes: string[] | null): void {
    if (!!notes === this.clones.length > 0) return;
    [...this.clones, ...this.cloneNotes].forEach((c) => c.destroy());
    // 四個分身一樣大，不從外觀洩漏答案；頭上標出各自的歌詞
    const x = (i: number) => 590 + i * 190;
    this.clones = (notes ?? []).map((_, i) => this.portrait(this.enemyId, x(i), 250).setDepth(-1).setInteractive({ useHandCursor: true })
      .on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { if (!this.busy && this.menu === 'guess') { e.stopPropagation(); this.tap(i, p.wasTouch); } }));
    this.cloneNotes = (notes ?? []).map((note, i) => fit(this.text(x(i), 226, 28), 184).setOrigin(0.5).setText(note).setStroke('#1c1826', 8));
    this.focusClone(null);
  }

  /** 辨認時亮起目前選到的椅子 */
  private focusClone(chosen: number | null): void {
    this.clones.forEach((c, i) => c.setAlpha(chosen === null ? 0.8 : i === chosen ? 1 : 0.4));
    this.cloneNotes.forEach((t, i) => t.setColor(i === chosen ? '#ffd75a' : '#f6f1e4'));
  }

  private portrait(id: string, x: number, height: number): Phaser.GameObjects.Image {
    const image = this.add.image(x, FLOOR + 6, `portrait_${id}`).setOrigin(0.5, 1);
    return image.setScale(height / image.height);
  }

  private text(x: number, y: number, size: number, color = INK.text): Phaser.GameObjects.Text {
    return this.add.text(x, y, '', { ...TEXT, fontSize: `${size}px`, color });
  }
}
