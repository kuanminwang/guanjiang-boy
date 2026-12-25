import type { ShrineStep } from './scenes/ShrineAct';
import { state } from './state';
import type { EnemyId, SkillId } from './systems/battle';
import type { ItemId, RelicId } from './systems/items';
import type { Line } from './systems/dialogue';
import type { MapId } from './systems/save';
import type { Stage } from './systems/story';

/** 劇情對場景的要求；場景負責畫面，劇情只決定接下來發生什麼 */
export interface World {
  talk(lines: Line[], after?: (choice?: number) => void, choices?: string[]): void;
  checkpoint(): void;
  /** 跳出得到東西的大圖 */
  found(id: ItemId | RelicId, lines: string[]): void;
  battle(enemy: EnemyId, key?: string): void;
  puzzle(scene: 'chairs' | 'letters' | 'case', done: (solved: boolean) => void): void;
  /** 首領戰後，出陣的官將聚到她身邊 */
  muster(boss: 'boss_chair' | 'boss_lintou' | 'boss_chen', after: () => void): void;
  /** 官將第一次現身，走到主角身邊 */
  arrive(id: SkillId, after: () => void): void;
  /** 現身的官將化成光離開 */
  depart(after: () => void): void;
  /** 官將跳在前面，帶主角走完地上的記號；讀檔後沒有現身過，就直接就位 */
  guide(id: SkillId): void;
  farewell(boss: 'boss_chair' | 'boss_lintou' | 'boss_chen', after: () => void): void;
  /** 在地圖上演出舊宅破門的一個段落 */
  gate(step: 'block' | 'arrive' | 'strike' | 'leave', after: () => void): void;
  /** 第三夜結尾：街上亮燈，送牌位去節孝祠 */
  street(after: () => void): void;
  /** 節孝祠：進門、安放牌位、上香 */
  shrine(step: ShrineStep, after: () => void): void;
  travel(map: MapId, pos: { x: number; y: number } | null, card?: 'night1' | 'night1_end' | 'night2' | 'night2_end' | 'night3' | 'night3_end' | 'ending'): void;
}

export const say = (who: string, text: string): Line => ({ who, text });

export function to(w: World, stage: Stage): () => void {
  return () => { state.progress.stage = stage; w.checkpoint(); };
}

/** 官將加入的那段劇情：說到他開口之前先現身，全部說完再離開 */
export function meet(w: World, id: SkillId, lines: Line[], after: () => void): void {
  join(w, id, lines, () => w.depart(after));
}

/** 同 meet，但說完後留在主角身邊 */
export function join(w: World, id: SkillId, lines: Line[], after: () => void): void {
  const at = Math.max(0, lines.findIndex((l) => l.who === id));
  const enter = () => w.arrive(id, () => w.talk(lines.slice(at), after));
  if (at) w.talk(lines.slice(0, at), enter); else enter();
}

/** 問到答對為止；wrong 可為每個選項準備不同提示 */
export function ask(w: World, lines: Line[], choices: string[], answer: number, wrong: (i: number) => Line[], right: () => void): void {
  w.talk(lines, (choice) => {
    if (choice === answer) right();
    else ask(w, wrong(choice ?? 0), choices, answer, wrong, right);
  }, choices);
}
