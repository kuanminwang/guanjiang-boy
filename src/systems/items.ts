import { tr } from '../i18n';
import items from '../data/items.json';
import relics from '../data/relics.json';
import type { Hero } from './battle';
import { atLeast, type Progress } from './story';

export type ItemId = keyof typeof items;
export type RelicId = keyof typeof relics;
interface Item { name: string; desc: string; use: string; kind: string; place: string; story: string; battle?: boolean }
export const ITEMS: Record<ItemId, Item> = items;
export const ITEM_IDS = Object.keys(items) as ItemId[];
export const RELICS = relics;
export const RELIC_IDS = Object.keys(relics) as RelicId[];
/** 一直帶在身上、不用在地圖上找的 */
export const CARRIED: RelicId[] = ['bag', 'amulet'];
export const isRelic = (id: string): id is RelicId => id in relics;
/** 每種道具最多帶幾個 */
export const MAX_ITEMS = 5;
/** 每件老物件增加的體力上限；全部找齊再加靈力上限 */
export const RELIC_HP = 2;
export const SET_SP = 3;

type Gain = { stat: 'hp' | 'sp'; amount: number };
function heals(hero: Hero, id: ItemId): Gain[] {
  const hp = (n: number): Gain => ({ stat: 'hp', amount: Math.min(Math.round(n), hero.maxHp - hero.hp) });
  const sp = (n: number): Gain => ({ stat: 'sp', amount: Math.min(Math.round(n), hero.maxSp - hero.sp) });
  switch (id) {
    case 'charms': return [hp(20)];
    case 'cakes': return [hp(hero.maxHp / 2)];
    case 'zongzi': return [hp(hero.maxHp * 0.3), sp(hero.maxSp * 0.3)];
    case 'teas': return [sp(8)];
    default: return [];
  }
}

/** 不能使用時回傳原因 */
export function cannotUse(hero: Hero, id: ItemId, fighting = false): string | null {
  if (hero[id] <= 0) return id === 'charms' ? tr('平安符用完了，可以找師父補充。') : tr('沒有{0}了，在地圖上可以撿到。', ITEMS[id].name);
  if (ITEMS[id].battle) return fighting ? null : tr('{0}要在對戰的時候用。', ITEMS[id].name);
  const gains = heals(hero, id);
  if (gains.some((g) => g.amount > 0)) return null;
  return gains.length > 1 ? tr('體力和靈力都是滿的。') : gains[0].stat === 'hp' ? tr('體力還是滿的。') : tr('靈力還是滿的。');
}

export function useItem(hero: Hero, id: ItemId): Gain[] {
  const done = heals(hero, id).filter((g) => g.amount > 0);
  hero[id]--;
  for (const { stat, amount } of done) hero[stat] += amount;
  return done;
}

/** 撿起道具並記進圖鑑；帶滿了就回傳 null，first 代表第一次撿到 */
export function pickUp(hero: Hero, p: Progress, id: ItemId): { first: boolean } | null {
  if (hero[id] >= MAX_ITEMS) return null;
  hero[id]++;
  return { first: discover(p, id) };
}

/** 茄芷袋與平安符一開始就有，護身符是序章見到師父時給的 */
export const known = (p: Progress, id: ItemId | RelicId): boolean => id === 'bag' || id === 'charms' || (id === 'amulet' && atLeast(p, 'look')) || p.flags.includes(`found:${id}`);
function discover(p: Progress, id: ItemId | RelicId): boolean {
  if (known(p, id)) return false;
  p.flags.push(`found:${id}`);
  return true;
}
export const foundRelics = (p: Progress): number => RELIC_IDS.filter((id) => known(p, id)).length;

/** 去掉還沒找到的老物件才會說的台詞 */
export const spoken = <T extends { relic?: string }>(p: Progress, lines: T[]): T[] =>
  lines.filter(({ relic }) => !relic || (relic === 'all' ? foundRelics(p) === RELIC_IDS.length : known(p, relic as RelicId)));

/** 找到老物件：體力上限增加，全部找齊時靈力上限也增加。complete 代表剛好找齊 */
export function collect(hero: Hero, p: Progress, id: RelicId): { complete: boolean } {
  if (!discover(p, id)) return { complete: false };
  hero.maxHp += RELIC_HP;
  hero.hp += RELIC_HP;
  const complete = foundRelics(p) === RELIC_IDS.length;
  if (complete) { hero.maxSp += SET_SP; hero.sp += SET_SP; }
  return { complete };
}
