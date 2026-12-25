import { isSpoken, tr } from '../i18n';
import enemies from '../data/enemies.json';
import lessons from '../data/lessons.json';
import skills from '../data/skills.json';
import { ITEMS, cannotUse, useItem, type ItemId } from './items';
import { BOSSES, FORMATIONS, type Boss } from './bosses';

export type EnemyId = keyof typeof enemies;
export type SkillId = keyof typeof skills;
export type Intent = 'strike' | 'double' | 'charge' | 'heavy' | 'veil' | 'hide' | 'plead' | 'lure' | 'cover' | 'wail' | 'idle' | 'calm';
export type MoveId = 'attack' | 'step' | 'guard' | 'focus';
export type Action = { kind: MoveId } | { kind: 'summon'; id: SkillId } | { kind: 'charm' } | { kind: 'item'; id: ItemId } | { kind: 'flee' } | { kind: 'guess'; pick: number };
export type Result = 'win' | 'lose' | 'flee';
export type BattleEvent =
  /** story：一定要讀完、按一下才會繼續；voice：由對手親口說出 */
  | { type: 'say'; text: string; story?: boolean; voice?: boolean }
  /** line：陣法時由這位官將帶來的一句話 */
  | { type: 'summon'; id: SkillId; line?: string }
  | { type: 'move'; id: MoveId }
  | { type: 'guarded' }
  | { type: 'hit'; target: 'hero' | 'enemy'; amount: number }
  | { type: 'heal'; amount: number; stat: 'hp' | 'sp' }
  | { type: 'rage' }
  | { type: 'end'; result: Result };

export interface Hero { hp: number; maxHp: number; sp: number; maxSp: number; atk: number; charms: number; cakes: number; zongzi: number; teas: number; blocks: number; lamps: number; level: number; exp: number }

/** 小男孩自己的四招 */
export const MOVES: Record<MoveId, { name: string; cost: number; note: string; desc: string }> = {
  attack: { name: tr('五雷掌'), cost: 0, note: tr('基本攻擊'), desc: tr('以自身陽氣，一掌擊出。\n還能回復少許靈力。') },
  step: { name: tr('三步贊'), cost: 3, note: tr('打斷蓄力'), desc: tr('三步踏地，震動煞氣。\n對方蓄力或要重擊時，可以打斷。') },
  guard: { name: tr('防禦'), cost: 0, note: tr('這回合不受傷'), desc: tr('站穩腳步，擋下對方這回合的攻擊。\n不能連續使用。') },
  focus: { name: tr('踏七星'), cost: 2, note: tr('下一擊加倍'), desc: tr('腳踏七星步，聚集陽氣。\n下一擊威力加倍，官將的招式也算。') },
};
export const SEAL_RATIO = 0.35;

export const INTENT_TEXT: Record<Intent, string> = {
  strike: tr('準備攻擊'), double: tr('準備連續抓擊'), charge: tr('正在蓄力…'), heavy: tr('即將重擊！'),
  veil: tr('想張開護煞'), hide: tr('想隱去身形'), plead: tr('看起來很可憐…'), lure: tr('想奪走靈力'),
  cover: tr('想擋住自己'), wail: tr('深深吸了一口氣…'), idle: tr('觀望'), calm: tr('安靜下來'),
};

export function newHero(): Hero {
  return { hp: 40, maxHp: 40, sp: 12, maxSp: 12, atk: 8, charms: 3, cakes: 0, zongzi: 0, teas: 0, blocks: 0, lamps: 0, level: 1, exp: 0 };
}

/** 防禦擋得下來的動作 */
const GUARDABLE: Intent[] = ['strike', 'double', 'heavy', 'wail', 'lure'];
/** 答錯首領的問題時，扣掉最大體力的比例；練高等級也一樣痛 */
const RAGE_DAMAGE = 0.35;
/** 玩家每升一級，煞影的煞氣與攻擊增加的比例 */
const GHOST_GROWTH = 0.1;
export const expToNext = (level: number): number => 12 + (level - 1) * 10;

/** 取得經驗並處理連續升級，回傳升了幾級 */
export function gainExp(hero: Hero, amount: number): number {
  let gained = 0;
  hero.exp += amount;
  while (hero.exp >= expToNext(hero.level)) {
    hero.exp -= expToNext(hero.level);
    hero.level++; gained++;
    hero.maxHp += 6; hero.maxSp += 1; hero.atk += 1;
  }
  // 升級時全部補滿
  if (gained) { hero.hp = hero.maxHp; hero.sp = hero.maxSp; }
  return gained;
}

/** 打贏一般煞影後喘口氣，回復兩成體力與靈力；回傳實際回復的量 */
export function catchBreath(hero: Hero): { hp: number; sp: number } {
  const hp = Math.min(Math.round(hero.maxHp * 0.2), hero.maxHp - hero.hp), sp = Math.min(Math.round(hero.maxSp * 0.2), hero.maxSp - hero.sp);
  hero.hp += hp;
  hero.sp += sp;
  return { hp, sp };
}

/** 回合制對戰規則。只算結果並回傳事件，演出由 BattleScene 負責。 */
export class Battle {
  readonly maxQi: number;
  qi: number;
  veil = false;
  hidden = false;
  exposed = false;
  over = false;
  /** 有東西擋在前面，傷害減半 */
  covered = false;
  /** 幻象中打不到，要先答對題目 */
  illusion = false;
  phase = 1;
  /** 踏過七星，下一擊加倍 */
  focused = false;
  /** 上一回合用過防禦 */
  private guarded = false;
  private guarding = false;
  private script: Intent[];
  readonly boss: Boss | null;
  private roundIndex = 0;
  private turn = 0;
  private stunned = false;
  private events: BattleEvent[] = [];
  /** 師父教學上到第幾課；null 表示一般對戰 */
  private lessonIndex: number | null;
  private readonly data: { qi: number; atk: number; script: Intent[]; win: string };

  constructor(readonly hero: Hero, id: EnemyId, private readonly random: () => number = Math.random, teach = false) {
    this.lessonIndex = teach ? 0 : null;
    const base = enemies[id] as typeof this.data;
    // 煞影會跟著玩家變強，練高等級後才不會毫無威脅；首領與紙人固定
    const scale = id.startsWith('ghost_') ? 1 + GHOST_GROWTH * (hero.level - 1) : 1;
    this.data = { ...base, qi: Math.round(base.qi * scale), atk: base.atk * scale };
    this.qi = this.maxQi = this.data.qi;
    this.script = this.data.script;
    this.boss = BOSSES[id] ?? null;
  }

  /** 目前這一課：只能用指定的招式 */
  get lesson() { return this.lessonIndex === null ? null : lessons[this.lessonIndex] ?? null; }

  get intent(): Intent {
    if (this.lesson) return this.lesson.intent as Intent;
    return this.script[this.turn % this.script.length];
  }

  get intentText(): string {
    const { boss, intent } = this;
    if (boss && intent === 'cover') return boss.cover.intent;
    if (boss && (intent === 'idle' || intent === 'calm')) return boss[intent].intent;
    return INTENT_TEXT[intent];
  }

  /** 目前要回答的題目 */
  get round() { return this.illusion ? this.boss!.rounds[this.roundIndex] : null; }

  cost(id: SkillId): number { return skills[id].cost; }

  /** 無法使用時回傳原因，可以使用則為 null */
  blocked(action: Action): string | null {
    const { lesson } = this;
    if (lesson && (action.kind !== lesson.kind || (action.kind === 'item' && action.id !== 'charms'))) return tr('先照師父說的，用「{0}」試試看。', lesson.name);
    const cost = action.kind === 'summon' ? this.cost(action.id) : action.kind in MOVES ? MOVES[action.kind as MoveId].cost : 0;
    if (this.hero.sp < cost) return tr('靈力不足。五雷掌可以回復靈力。');
    if (action.kind === 'guard' && this.guarded) return tr('剛剛才防禦過，這回合來不及再擋。');
    if (action.kind === 'focus' && this.focused) return tr('陽氣已經聚滿了，出手吧！');
    if (action.kind === 'charm' || action.kind === 'item') return cannotUse(this.hero, action.kind === 'charm' ? 'charms' : action.id, true);
    if (action.kind === 'flee' && this.boss) return tr('這一戰不能逃。先聽她把話說完吧。');
    if (action.kind === 'guess' && !this.illusion) return tr('現在不需要辨認。');
    return null;
  }

  act(action: Action): BattleEvent[] {
    if (this.over) throw new Error('對戰已結束');
    const reason = this.blocked(action);
    if (reason) throw new Error(reason);
    this.events = [];
    this.guarding = action.kind === 'guard';
    const focused = this.focused;
    // 她在問話時會停下來聽，答對不會挨打；答錯的代價在 guess 裡處理
    const talking = action.kind === 'guess' && (!!this.round?.ask || action.pick !== this.round?.answer);
    this.heroTurn(action);
    // 打中了才會用掉聚集的陽氣
    if (focused && this.events.some((e) => e.type === 'hit' && e.target === 'enemy')) this.focused = false;
    if (!this.over && !talking) this.enemyTurn();
    this.guarded = this.guarding;
    this.guarding = false;
    if (!this.over) this.recover(1);
    if (this.lessonIndex !== null) this.lessonIndex++;
    return this.events;
  }

  private heroTurn(action: Action): void {
    const hero = this.hero;
    switch (action.kind) {
      case 'attack':
        this.say(tr('{name}使出五雷掌！'));
        this.events.push({ type: 'move', id: 'attack' });
        this.strike(1);
        this.recover(1);
        return;
      case 'step':
        hero.sp -= MOVES.step.cost;
        this.say(tr('三步贊！腳步聲震動了地面。'));
        this.events.push({ type: 'move', id: 'step' });
        this.strike(1.25);
        if (this.over || this.phase === 3) return;
        if (this.intent === 'heavy') { this.stunned = true; this.say(tr('重擊被打斷了！')); }
        else if (this.intent === 'charge') { this.stunned = true; this.turn++; this.say(tr('凝聚的煞氣，被震散了！')); }
        return;
      case 'guard':
        this.say(tr('{name}站穩腳步，擺出防禦的架勢！'));
        this.events.push({ type: 'move', id: 'guard' });
        return;
      case 'focus':
        hero.sp -= MOVES.focus.cost;
        this.focused = true;
        this.say(tr('{name}腳踏七星，陽氣聚到了掌心！'));
        this.events.push({ type: 'move', id: 'focus' });
        return;
      case 'charm': case 'item': {
        const id = action.kind === 'charm' ? 'charms' : action.id;
        this.say(ITEMS[id].use);
        for (const gain of useItem(hero, id)) this.events.push({ type: 'heal', ...gain });
        if (this.lesson) hero.charms++; // 教學用掉的，師父補回來
        if (id === 'lamps') this.shine();
        if (id === 'blocks') this.castBlocks();
        return;
      }
      case 'flee':
        this.say(tr('{name}拔腿就跑！'));
        this.end('flee');
        return;
      case 'summon':
        hero.sp -= this.cost(action.id);
        this.events.push({ type: 'summon', id: action.id });
        this.summon(action.id);
        return;
      case 'guess':
        this.guess(action.pick);
    }
  }

  private guess(pick: number): void {
    const round = this.round!;
    if (pick !== round.answer) {
      const [reaction, ...hints] = round.options[pick].wrong;
      this.tell(reaction, !!round.ask);
      this.events.push({ type: 'rage' });
      this.tell(this.boss!.rage);
      this.wound(this.hero.maxHp * RAGE_DAMAGE);
      if (!this.over) hints.forEach((t) => this.tell(t, !!round.ask));
      return;
    }
    round.right.forEach((t) => this.tell(t));
    const next = this.boss!.rounds[++this.roundIndex];
    if (next) { this.tell(next.ask!); return; }
    this.illusion = false;
    this.exposed = true;
  }

  /** 測試用：煞影直接鎮煞；首領跳到最後階段，照樣看得到結陣與劇情 */
  skipToWin(): BattleEvent[] {
    this.events = [];
    this.veil = this.hidden = this.covered = this.illusion = this.focused = false;
    if (this.boss) { this.phase = 3; return this.events; }
    this.events.push({ type: 'hit', target: 'enemy', amount: this.qi });
    this.qi = 0;
    this.win();
    return this.events;
  }

  /** 首領的最後階段：官將輪流換上場出招，自動結成陣法 */
  seal(): BattleEvent[] {
    const boss = this.boss;
    if (!boss || this.phase !== 3 || this.over) throw new Error('還不到結陣的時候');
    const { name, seq } = FORMATIONS[boss.formation];
    this.events = [];
    this.tell(boss.gather);
    seq.forEach((id, i) => {
      const amount = Math.ceil(this.qi / (seq.length - i));
      this.qi -= amount;
      this.events.push({ type: 'summon', id, line: boss.accompany[id] }, { type: 'hit', target: 'enemy', amount });
    });
    this.say(tr('陣法「{0}」，成！', name));
    this.win();
    return this.events;
  }

  /** 燈光照出隱身與破綻 */
  private shine(): void {
    this.say(this.hidden ? tr('燈光一照，隱去的身影現形了！') : tr('燈光照出了破綻。'));
    this.hidden = false;
    this.exposed = true;
  }

  /** 擲筊：一半機會聖筊，另外一半是笑筊或陰筊 */
  private castBlocks(): void {
    const { hero } = this, r = this.random();
    if (r >= 0.75) { this.say(tr('兩面都凸，是陰筊。神明說，這次先靠自己。')); return; }
    this.say(r < 0.5 ? tr('一正一反，是聖筊！神明答應了。') : tr('兩面都平，是笑筊。神明笑了笑，拍拍你的肩。'));
    const amount = Math.min(r < 0.5 ? hero.maxSp : 4, hero.maxSp - hero.sp);
    hero.sp += amount;
    if (amount) this.events.push({ type: 'heal', stat: 'sp', amount });
  }

  private summon(id: SkillId): void {
    const cleared = this.covered && this.boss?.cover.by === id;
    if (cleared) { this.covered = false; this.say(this.boss!.cover.off); }
    switch (id) {
      case 'lantern_child':
        this.shine();
        if (this.round) this.say(this.round.hint);
        return;
      case 'tiger':
        this.strike(0.9);
        if (!this.over) this.strike(0.9);
        return;
      case 'general_green':
        this.say(tr('損將軍舉起三叉，直直刺出！'));
        this.strike(2.6);
        return;
      case 'general_red':
        if (this.veil) { this.veil = false; this.say(tr('護煞應聲碎裂！')); }
        this.strike(1.9);
        return;
      case 'general_blue':
        this.stunned = true;
        if (!cleared) this.say(tr('寒氣纏住了對方的腳步。'));
        return;
      case 'judge':
        if (!this.boss && this.qi <= this.maxQi * SEAL_RATIO) {
          this.say(tr('判官落筆，封印完成。'));
          this.events.push({ type: 'hit', target: 'enemy', amount: this.qi });
          this.qi = 0;
          this.win();
        } else {
          this.say(tr('煞氣仍盛，還無法落筆。'));
          this.strike(0.7);
        }
    }
  }

  private strike(power: number): void {
    if (this.illusion) { this.say(this.boss!.miss); return; }
    if (this.hidden) { this.say(tr('撲了個空……看不見對方在哪裡。')); return; }
    let amount = this.hero.atk * power * this.variance();
    if (this.focused) amount *= 2;
    if (this.exposed) { amount *= 1.5; this.exposed = false; }
    if (this.veil) amount *= 0.3;
    if (this.covered) amount *= 0.5;
    const teaching = this.lessonIndex !== null, last = this.lessonIndex === lessons.length - 1;
    const floor = this.boss ? Math.ceil(this.maxQi * this.boss.floors[this.phase - 1]) : teaching && !last ? 1 : 0;
    // 教學的最後一擊一定打倒紙人
    const dealt = Math.min(this.qi - floor, teaching && last ? this.qi : Math.max(1, Math.round(amount)));
    this.qi -= dealt;
    this.events.push({ type: 'hit', target: 'enemy', amount: dealt });
    if (this.veil && this.qi > 0) this.say(tr('護煞擋掉了大部分傷害。召請紅臉將軍，可以打碎它。'));
    if (this.covered) this.say(this.boss!.cover.block);
    if (this.qi === 0) this.win();
    else if (this.boss && this.qi === floor) this.nextPhase();
  }

  private nextPhase(): void {
    const boss = this.boss!;
    this.phase++;
    this.turn = 0;
    this.script = boss.scripts[this.phase - 2];
    this.covered = this.stunned = this.exposed = this.focused = false;
    if (this.phase === 2) {
      this.illusion = true;
      boss.phase2.forEach((t) => this.tell(t));
      if (boss.rounds[0].ask) this.tell(boss.rounds[0].ask);
    } else {
      this.hero.sp = this.hero.maxSp;
      boss.phase3.forEach((t) => this.tell(t));
    }
  }

  private enemyTurn(): void {
    const intent = this.intent;
    this.turn++;
    if (this.stunned) { this.stunned = false; this.say(tr('對方動彈不得。')); return; }
    if (this.guarding && GUARDABLE.includes(intent)) {
      this.hidden = false;
      this.say(intent === 'heavy' ? tr('凝聚的煞氣猛然爆發！') : tr('對方出手了！'));
      this.events.push({ type: 'guarded' });
      this.say(tr('擋下來了！{name}毫髮無傷。'));
      return;
    }
    switch (intent) {
      case 'strike': this.say(tr('對方撲了過來！')); this.hurt(1); break;
      case 'double': this.say(tr('利爪接連揮下！')); this.hurt(0.7); if (!this.over) this.hurt(0.7); break;
      case 'heavy': this.say(tr('凝聚的煞氣猛然爆發！')); this.hurt(2.2); break;
      case 'charge': this.say(tr('對方正在凝聚煞氣……下回合要小心！')); break;
      case 'veil': this.veil = true; this.say(tr('對方張開了護煞！這是一層保護罩，會擋掉大部分傷害。')); this.say(tr('召請紅臉將軍，可以把它打碎。')); break;
      case 'hide': this.hidden = true; this.say(tr('對方的身影融進了黑暗。')); break;
      case 'cover': this.covered = true; this.say(this.boss!.cover.on); break;
      case 'idle': case 'calm': this.say(this.boss![intent].say); break;
      case 'wail': {
        const lost = Math.min(2, this.hero.sp);
        this.hero.sp -= lost;
        this.say(tr('{0}失去了 {1} 點靈力。', this.boss!.wail, lost));
        this.hurt(0.6);
        break;
      }
      case 'plead': this.say(tr('對方伸出手，好像需要幫忙……')); break;
      case 'lure': {
        const lost = Math.min(3, this.hero.sp);
        this.hero.sp -= lost;
        this.say(tr('一陣恍惚，失去了 {0} 點靈力。', lost));
      }
    }
  }

  private hurt(power: number): void {
    this.hidden = false; // 出手就會現形
    this.wound(this.data.atk * power * this.variance());
  }

  private wound(amount: number): void {
    const dealt = Math.min(this.hero.hp, Math.max(1, Math.round(amount)));
    this.hero.hp -= dealt;
    this.events.push({ type: 'hit', target: 'hero', amount: dealt });
    if (this.hero.hp === 0) { this.say(tr('{name}眼前一黑……')); this.end('lose'); return; }
  }

  private win(): void { this.say(this.data.win); this.end('win'); }
  private end(result: Result): void { this.over = true; this.events.push({ type: 'end', result }); }
  private say(text: string): void { this.events.push({ type: 'say', text }); }
  private tell(text: string, spoken = true): void { this.events.push({ type: 'say', text, story: true, voice: spoken && isSpoken(text) }); }
  private recover(n: number): void { this.hero.sp = Math.min(this.hero.maxSp, this.hero.sp + n); }
  private variance(): number { return 0.9 + this.random() * 0.2; }
}
