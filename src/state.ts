import { tr } from './i18n';
import type { SkillId } from './systems/battle';
import { stateAt, type CHECKPOINTS } from './systems/checkpoints';
import { newGame, readSave, writeSave } from './systems/save';
import { atLeast } from './systems/story';

/** 本次遊玩的進度，內容可整份替換（讀檔、重新開始） */
export const state = newGame();

function storage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

/** 測試選關時為 true：不寫入存檔 */
let testing = false;
export const isTesting = (): boolean => testing;
/** 開發伺服器一律提供選關；正式版要在網址加上 ?test */
export const canTest = (): boolean => import.meta.env.DEV || new URLSearchParams(window.location.search).has('test');

export function startTest(point: (typeof CHECKPOINTS)[number]): void {
  const s = storage(), saved = s && readSave(s);
  testing = true;
  Object.assign(state, stateAt(point, saved?.name ?? tr('測試員')));
}

export function save(): void { if (testing) return; const s = storage(); if (s) writeSave(state, s); }
export function hasSave(): boolean { const s = storage(); return !!s && readSave(s) !== null; }
export function startNew(): void { testing = false; Object.assign(state, newGame()); }
export function loadGame(): boolean {
  testing = false;
  const s = storage(), data = s && readSave(s);
  if (data) Object.assign(state, data);
  return !!data;
}

export function restore(): void {
  state.hero.hp = state.hero.maxHp;
  state.hero.sp = state.hero.maxSp;
}

/** 已回應召請的官將，隨劇情加入 */
export function unlockedSummons(): SkillId[] {
  const p = state.progress, list: SkillId[] = [];
  if (atLeast(p, 'n1_ask')) list.push('lantern_child');
  if (p.flags.includes('blue')) list.push('general_blue');
  if (atLeast(p, 'n1_boss')) list.push('judge');
  if (atLeast(p, 'n2_ask')) list.push('tiger');
  if (atLeast(p, 'n2_boss')) list.push('general_red');
  // 損將軍在舊宅破門後加入
  if (atLeast(p, 'n3_court') || (p.stage === 'n3_house' && p.flags.includes('house'))) list.push('general_green');
  return list;
}
