import { punct, tr } from '../i18n';
import Phaser from 'phaser';
import characters from '../data/characters.json';
import generals from '../data/generals.json';
import skills from '../data/skills.json';
import { sfx } from '../sound';
import { state, unlockedSummons } from '../state';
import type { SkillId } from '../systems/battle';
import { BESTIARY, BESTIARY_IDS, rankOf } from '../systems/bestiary';
import { CARRIED, ITEMS, ITEM_IDS, RELICS, RELIC_HP, RELIC_IDS, SET_SP, isRelic, known } from '../systems/items';
import { GOLD, drawFrame, drawLabel } from '../frame';
import { CALM, type FinaleBoss } from './FinaleScene';
import { INK, TEXT, VIEW, addHighlight, addHint, fit, key, shrink, uiCamera, wrap } from '../ui';

const LIST = { x: 104, y: 164, row: 56 };
const ART = { x: 456, y: 146, w: 270, h: 366 };
const BODY = 752;

interface Row { id: string; known: boolean; name: string; mark: string; kind: string; body: string; note: string; tipTitle: string; tip: string; item?: boolean; art?: string }
interface Page { title: string; count: string; rows: Row[] }

const nameOf = (id: string) => characters[id as keyof typeof characters].name;

/** 還沒遇過的只看得到剪影，鎮煞後才有完整介紹 */
function foes(all: boolean): Page {
  const ranks = BESTIARY_IDS.map((id) => (all ? 2 : rankOf(id, state.progress, state.settled)));
  const rows = BESTIARY_IDS.map((id, i): Row => {
    const entry = BESTIARY[id], rank = ranks[i];
    if (!rank) return { id, known: false, name: punct('？？？'), mark: '', kind: tr('還沒遇過'), body: tr('夜裡走走，也許就會遇見。'), note: '', tipTitle: tr('對策'), tip: punct('？？？') };
    const done = rank === 2;
    return { id, known: true, name: nameOf(id), mark: done ? '　◆' : '', kind: tr('{0}　出沒：{1}', entry.kind, entry.place), body: done ? entry.story : entry.seen, note: done ? entry.origin : tr('鎮煞之後，會記下完整的介紹。'), tipTitle: tr('對策'), tip: entry.tip, art: done && id in CALM ? CALM[id as FinaleBoss] : id };
  });
  return { title: tr('鬼怪'), count: tr('遇見 {0}／{1}　鎮煞 {2}／{3}', ranks.filter((r) => r > 0).length, ranks.length, ranks.filter((r) => r === 2).length, ranks.length), rows };
}

/** 回應召請後才看得到介紹 */
function allies(all: boolean): Page {
  const ids = Object.keys(generals) as SkillId[], open = all ? ids : unlockedSummons();
  const rows = ids.map((id): Row => {
    const entry = generals[id], skill = skills[id];
    if (!open.includes(id)) return { id, known: false, name: punct('？？？'), mark: '', kind: tr('還沒回應召請'), body: tr('繼續走下去，{0}就會遇見。', entry.join), note: '', tipTitle: tr('召請'), tip: punct('？？？') };
    return { id, known: true, name: nameOf(id), mark: '', kind: tr('{0}\n手持：{1}', entry.role, entry.tool), body: entry.story, note: entry.note, tipTitle: tr('召請「{0}・{1}」　靈力 {2}', skill.tag, skill.name, skill.cost), tip: skill.desc };
  });
  return { title: tr('官將'), count: tr('回應召請 {0}／{1}', open.length, ids.length), rows };
}

/** 撿到過的道具與老物件 */
function things(all: boolean): Page {
  const ids = [...ITEM_IDS, ...RELIC_IDS], open = ids.filter((id) => all || known(state.progress, id));
  const rows = ids.map((id): Row => {
    const { name, place, story } = isRelic(id) ? RELICS[id] : ITEMS[id], kind = isRelic(id) ? (CARRIED.includes(id) ? tr('隨身物') : tr('老物件')) : ITEMS[id].kind;
    if (!open.includes(id)) return { id, known: false, name: punct('？？？'), mark: '', kind: tr('還沒找到'), body: tr('仔細看看地上，也許就在路邊。'), note: '', tipTitle: tr('在哪裡'), tip: isRelic(id) ? place : punct('？？？'), item: true };
    return { id, known: true, name, mark: isRelic(id) ? '　◆' : '', kind: tr('{0}\n地點：{1}', kind, place), body: story, note: isRelic(id) ? tr('有人說：「{0}」\n其實：{1}', RELICS[id].rumour, RELICS[id].truth) : '', tipTitle: isRelic(id) ? tr('收藏') : tr('用途'), tip: !isRelic(id) ? ITEMS[id].desc : id === 'bag' ? tr('每種道具最多可以裝 5 個。') : id === 'amulet' ? tr('師父的心意，陪你走過每一夜。') : tr('體力上限 +{0}。全部找齊，靈力上限再 +{1}。', RELIC_HP, SET_SP), item: true };
  });
  return { title: tr('道具'), count: tr('收集 {0}／{1}', open.length, ids.length), rows };
}

/** 圖鑑：鬼怪、官將與道具三頁 */
export class BestiaryScene extends Phaser.Scene {
  constructor() { super('bestiary'); }

  /** all：測試用，直接看全部內容，不更動進度 */
  create({ all = false }: { all?: boolean }): void {
    this.sys.settings.data = {}; // Phaser 會沿用上次的參數，先清掉
    uiCamera(this);
    this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b0d18, 0.6).setOrigin(0);
    drawFrame(this.add.graphics(), 60, 24, 1160, 672);
    const text = (x: number, y: number, size: number, value = '', color = INK.text) => this.add.text(x, y, value, { ...TEXT, fontSize: `${size}px`, color, lineSpacing: 4 });
    const pages = [foes(all), allies(all), things(all)], cursors = pages.map((p) => Math.max(0, p.rows.findIndex((r) => r.known)));
    let page = 0;

    text(VIEW.width / 2, 78, 44, tr('圖鑑'), INK.gold).setOrigin(0.5);
    const tabLight = addHighlight(this, 132, 46).setY(80);
    const tabs = pages.map((p, i) => fit(text(158 + i * 136, 80, 30, p.title), 122).setOrigin(0.5).setPadding(12, 6).setInteractive({ useHandCursor: true }).on('pointerdown', () => turn(i)));
    const count = fit(text(1140, 78, 24, '', INK.dim), 330).setOrigin(1, 0.5);
    addHint(this, VIEW.width / 2, 664, [key('←'), key('→'), tr(' 換頁　'), key('↑'), key('↓'), tr(' 選擇　'), key('X'), tr(' 關閉')]);
    this.add.rectangle(428, 146, 3, 490, GOLD).setOrigin(0.5, 0);
    drawLabel(this.add.graphics(), ART.x, ART.y, ART.w, ART.h, 0x3a3f68);
    drawLabel(this.add.graphics(), ART.x, 532, 712, 104, 0x3a262c);

    const art = this.add.image(ART.x + ART.w / 2, ART.y + ART.h - 14, 'portrait_paper').setOrigin(0.5, 1);
    const unknown = text(ART.x + ART.w / 2, ART.y + ART.h / 2, 96, '?', INK.dim).setOrigin(0.5);
    const name = fit(text(BODY, 144, 36, '', INK.gold), 420, 54), kind = fit(wrap(text(BODY, 194, 22, '', INK.dim), 420), 424, 62);
    const body = wrap(text(BODY, 234, 24), 420), note = wrap(text(BODY, 380, 21, '', '#e2c79a'), 420);
    const tipTitle = fit(text(ART.x + 18, 544, 22, '', INK.gold), 676), tip = fit(wrap(text(ART.x + 18, 575, 24), 676), 680, 58);

    const highlight = addHighlight(this, 320, 46).setX(254);
    const list = Array.from({ length: Math.max(...pages.map((p) => p.rows.length)) }, (_, i) => fit(text(LIST.x, LIST.y, 24), 316, 40).setInteractive({ useHandCursor: true })
      .on('pointerdown', () => { cursors[page] = i; sfx('select'); show(); }));
    const show = () => {
      const { rows } = pages[page], cursor = cursors[page], row = rows[cursor];
      count.setText(pages[page].count);
      tabLight.setX(tabs[page].x);
      tabs.forEach((t, i) => t.setColor(i === page ? INK.gold : INK.off));
      const step = rows.length > 9 ? 35 : LIST.row; // 項目多時排緊一點
      highlight.setY(LIST.y + cursor * step + 17).setScale(1, step === LIST.row ? 1 : 0.8);
      list.forEach((t, i) => {
        const r = rows[i];
        t.setVisible(!!r).setY(LIST.y + i * step);
        if (r) t.setText(`${String(i + 1).padStart(2, '0')}${punct(`　${r.name}${r.mark}`)}`).setColor(i === cursor ? INK.gold : r.known ? INK.text : INK.off);
      });
      const drawn = this.textures.exists(`art_${row.id}`);
      art.setTexture(row.item ? (drawn ? `art_${row.id}` : `item_${row.id}`) : `portrait_${row.art ?? row.id}`).setScale(1);
      art.setOrigin(0.5, row.item ? 0.5 : 1).setY(row.item ? ART.y + ART.h / 2 + (drawn ? 0 : -30) : ART.y + ART.h - 14);
      art.setScale(Math.min((ART.w - 24) / art.width, (ART.h - 32) / art.height)).setTint(row.known ? 0xffffff : 0x10121f);
      unknown.setVisible(!row.known);
      name.setText(row.name);
      kind.setText(row.kind);
      body.setText(row.body);
      note.setText(row.note);
      shrink([body, note], [24, 21], () => { body.setY(kind.y + kind.height + 10); note.setY(body.y + body.height + 14); return row.note ? note.y + note.height : body.y + body.height; }, 530);
      tipTitle.setText(row.tipTitle);
      tip.setText(row.tip);
    };
    const turn = (to: number) => { if (to === page) return; page = to; sfx('select'); show(); };
    show();

    const kb = this.input.keyboard!;
    const bind = (keys: string[], fn: () => void) => keys.forEach((k) => kb.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) fn(); }));
    const move = (d: number) => { const n = pages[page].rows.length; cursors[page] = (cursors[page] + d + n) % n; sfx('select'); show(); };
    bind(['UP', 'W'], () => move(-1));
    bind(['DOWN', 'S'], () => move(1));
    bind(['LEFT', 'A'], () => turn((page + pages.length - 1) % pages.length));
    bind(['RIGHT', 'D'], () => turn((page + 1) % pages.length));
    bind(['Q', 'X', 'ESC'], () => { if (all) { this.scene.start('test'); return; } this.scene.resume('world'); this.scene.stop(); });
  }
}
