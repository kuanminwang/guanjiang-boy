import { punct, spaced, tr } from '../i18n';
import Phaser from 'phaser';
import objectives from '../data/objectives.json';
import { addAvatar, drawBadge, drawBar, drawCloud, drawGem, drawPlaque } from '../frame';
import { isTesting, state } from '../state';
import { expToNext } from '../systems/battle';
import { ITEM_IDS, RELIC_IDS, foundRelics } from '../systems/items';
import { CLUES, NEIGHBORS, TRAILS, atLeast, type ClueId } from '../systems/story';
import { INK, TEXT, VIEW, fit, itemArt, key, keyLine, uiCamera, type Token } from '../ui';
import { isTouch, onTouchChange } from '../touch';
import { autoRun } from '../settings';
import { TouchPad } from './TouchPad';
import type { WorldScene } from './WorldScene';

/** 左上角的角色面板 */
const PANEL = { x: 16, y: 14, w: 392, h: 158 };
const AVATAR = { x: 30, y: 41, size: 104 };
const BAR = spaced() ? { x: 236, w: 160, h: 23 } : { x: 194, w: 202, h: 23 };

export class HudScene extends Phaser.Scene {
  private panel!: Phaser.GameObjects.Container;
  private pad!: TouchPad;

  constructor() { super('hud'); }

  create(): void {
    uiCamera(this);
    const world = this.scene.get('world') as WorldScene;
    const label = (x: number, y: number, size: number, value = '', color = INK.text) => this.add.text(x, y, value, { ...TEXT, fontSize: `${size}px`, color, stroke: '#1d0f0d', strokeThickness: 3 }).setOrigin(0, 0.5);

    const frame = drawPlaque(this.add.graphics(), PANEL.x, PANEL.y, PANEL.w, PANEL.h, 0.9);
    drawCloud(frame, 236, 26);
    drawBadge(frame, 322, 25, 74, 27);
    const avatar = addAvatar(this, 'boy', AVATAR.x, AVATAR.y, AVATAR.size), bars = this.add.graphics();
    const middle = BAR.x + BAR.w / 2;
    const name = fit(label(146, 39, 25), 170), level = this.add.text(359, 38, '', { ...TEXT, fontSize: '19px', color: '#3a2310' }).setOrigin(0.5);
    const hp = label(middle, 69, 19, '', '#fff6e4').setOrigin(0.5), sp = label(middle, 95, 19, '', '#fff6e4').setOrigin(0.5), exp = label(middle, 121, 19, '', '#fff6e4').setOrigin(0.5);
    const bagArt = itemArt(this, 'bag', 158, 149, 28), bag = fit(label(180, 149, 19), 218);
    const stat = (y: number, value: string) => fit(label(146, y, 21, value), BAR.x - 152);
    this.panel = this.add.container(0, 0, [frame, ...avatar, bars, name, level, stat(69, tr('體力')), stat(95, tr('靈力')), stat(121, tr('經驗')), hp, sp, exp, bagArt, bag]);
    // 點角色面板就打開背包
    frame.setInteractive(new Phaser.Geom.Rectangle(PANEL.x, PANEL.y, PANEL.w, PANEL.h), Phaser.Geom.Rectangle.Contains).on('pointerdown', () => world.openBag());
    frame.input!.cursor = 'pointer';

    const goalArt = this.add.graphics(), goal = fit(label(VIEW.width - 42, 38, 25), 740).setOrigin(1, 0.5);
    /** 牌匾墊在一行內容底下 */
    const plaque = (x: number, w: number) => drawPlaque(this.add.graphics(), x, 660, w, 46, 0.8);
    const esc = keyLine(this, 0, 683, [key('Esc'), tr(' 選單')]), menuWidth = esc.width + 52, menuX = VIEW.width - 16 - menuWidth;
    const menuPlate = plaque(menuX, menuWidth);
    const escKey = this.add.container(menuX + 26, 0, esc.items);
    menuPlate.setInteractive(new Phaser.Geom.Rectangle(menuX, 660, menuWidth, 46), Phaser.Geom.Rectangle.Contains).on('pointerdown', () => world.openMenu());
    menuPlate.input!.cursor = 'pointer';

    let help: Phaser.GameObjects.GameObject[] = [], shown = '';
    const showHelp = (tokens: Token[]) => {
      if (JSON.stringify(tokens) === shown) return;
      shown = JSON.stringify(tokens);
      help.forEach((o) => o.destroy());
      help = [];
      if (!tokens.length) return;
      const { items, width } = keyLine(this, 0, 0, tokens), k = Math.min(1, (menuX - 90) / width);
      const plate = plaque(16, width * k + 52);
      help = [plate, this.add.container(42, 683, items).setScale(k)];
    };

    const update = () => {
      const h = state.hero, p = state.progress;
      const next = expToNext(h.level);
      name.setText(state.name);
      level.setText(`Lv ${h.level}`);
      hp.setText(`${h.hp}/${h.maxHp}`);
      exp.setText(`${h.exp}/${next}`);
      sp.setText(`${h.sp}/${h.maxSp}`);
      bag.setText(tr('道具 ×{0}　老物件 {1}/{2}', ITEM_IDS.reduce((n, id) => n + h[id], 0), foundRelics(p), RELIC_IDS.length));
      bars.clear();
      drawBar(bars, BAR.x, 69 - BAR.h / 2, BAR.w, BAR.h, h.hp / h.maxHp, 0xc72f2b, 0xf0786a);
      drawBar(bars, BAR.x, 95 - BAR.h / 2, BAR.w, BAR.h, h.sp / h.maxSp, 0x2f6fc4, 0x86b9f2);
      drawBar(bars, BAR.x, 121 - BAR.h / 2, BAR.w, BAR.h, h.exp / next, 0xc98d22, 0xffd766);
      const count = p.stage === 'n3_house' || p.stage === 'n3_court' ? punct('　') + `${Object.entries(CLUES).filter(([id, c]) => c.stage === p.stage && p.clues.includes(id as ClueId)).length}/2` : p.stage === 'n3_ask' ? `　${NEIGHBORS.filter((n) => p.flags.includes(n)).length}/4` : p.stage === 'n2_grove' ? `　${p.flags.filter((f) => f.startsWith('letter_')).length}/4` : TRAILS[p.stage] ? `　${p.steps.length}/${TRAILS[p.stage]!.points.length}` : p.stage === 'look' ? `　${p.clues.length}/${Object.values(CLUES).filter((c) => c.stage === 'look').length}` : '';
      goal.setText(`${objectives[p.stage]}${count}`);
      const left = goal.x - goal.width - 34;
      drawGem(drawPlaque(goalArt.clear(), left - 26, 14, VIEW.width - 16 - (left - 26), 48, 0.85), left + 14, 38);
      // 用手指操作時，鍵盤說明換成搖桿與按鈕
      this.pad.refresh();
      menuPlate.setVisible(!isTouch());
      escKey.setVisible(!isTouch());
      showHelp(isTouch() ? [] : [
        ...(isTesting() ? [tr('【測試，不存檔】 ')] : []), key('W'), key('A'), key('S'), key('D'), tr('／方向鍵 移動　'), key('Shift'), tr(autoRun() ? ' 走路　' : ' 奔跑　'), key('E'), tr('／空白鍵 互動'),
        ...(atLeast(p, 'look') ? ['　', key('Tab'), tr(' 線索簿')] : []), ...(atLeast(p, 'fight') ? ['　', key('Q'), tr(' 圖鑑　'), key('B'), tr(' 背包')] : []),
      ]);
    };
    this.pad = new TouchPad(this, world);
    update();
    const off = onTouchChange(update);
    world.events.on('progress', update);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { off(); world.events.off('progress', update); });
  }

  /** 小男孩走到面板底下時，面板變淡，免得擋住人 */
  update(): void {
    this.pad.update();
    const spot = (this.scene.get('world') as WorldScene).playerOnScreen();
    const under = spot.x < PANEL.x + PANEL.w + 30 && spot.y < PANEL.y + PANEL.h + 60;
    this.panel.setAlpha(Phaser.Math.Linear(this.panel.alpha, under ? 0.3 : 1, 0.2));
  }
}
