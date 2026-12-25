import clues from '../data/clues.json';
import { newHero, type Hero } from './battle';
import { ITEM_IDS, type ItemId } from './items';
import { DEFAULT_NAME, cleanName } from './name';
import { STAGES, newProgress, type Progress } from './story';

const KEY = 'guanjiang-boy-save';
const VERSION = 4;
export const MAP_IDS = ['courtyard', 'village', 'school', 'coast', 'grove', 'alley', 'house', 'court', 'hall'] as const;
export type MapId = (typeof MAP_IDS)[number];

export interface GameState { name: string; hero: Hero; progress: Progress; settled: string[]; map: MapId; pos: { x: number; y: number } | null }
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export const newGame = (): GameState => ({ name: DEFAULT_NAME, hero: newHero(), progress: newProgress(), settled: [], map: 'courtyard', pos: null });

/** 沒取名字時存成空的，換語言後才會跟著換成那個語言的預設名。
 * 瀏覽器可能禁止儲存（例如無痕模式），失敗時回傳 false，不中斷遊戲 */
export function writeSave(state: GameState, store: Store): boolean {
  try { store.setItem(KEY, JSON.stringify({ version: VERSION, ...state, name: state.name === DEFAULT_NAME ? '' : state.name })); return true; } catch { return false; }
}

/** 舊版存檔升級：free 代表「當時的內容都玩完了」，接到新增章節的開頭 */
function upgrade(d: any): any {
  if (d?.version === 2 || d?.version === 3) {
    const played = d.progress?.stage === 'free', next = d.version === 2 ? 'n2_ready' : 'n3_ready';
    return { ...d, version: VERSION, ...(played && { settled: [], map: 'courtyard', pos: null, progress: { ...d.progress, stage: next } }) };
  }
  if (d?.version !== 1) return d;
  const done = d.progress?.stage === 'free';
  return {
    ...d, version: VERSION, settled: [], map: done ? 'village' : 'courtyard', pos: done ? null : d.pos,
    progress: { ...d.progress, stage: done ? 'n1_rhyme' : d.progress?.stage, flags: [] },
  };
}

/** 讀檔；沒有存檔、版本不符或內容損壞都回傳 null */
export function readSave(store: Store): GameState | null {
  try {
    const d = upgrade(JSON.parse(store.getItem(KEY) ?? 'null'));
    if (d?.progress?.stage === 'walk') { d.progress.stage = 'look'; d.progress.steps = []; } // 舊存檔：踏腳印的階段已取消
    if (d?.version !== VERSION || !STAGES.includes(d.progress?.stage) || !MAP_IDS.includes(d.map)) return null;
    const hero = newHero();
    for (const k of Object.keys(hero) as (keyof Hero)[]) {
      if (d.hero && d.hero[k] === undefined && ITEM_IDS.includes(k as ItemId)) continue; // 舊存檔還沒有這些道具
      if (!Number.isFinite(d.hero?.[k]) || d.hero[k] < 0) return null;
      hero[k] = d.hero[k];
    }
    if (![d.progress.clues, d.progress.steps, d.progress.flags, d.settled].every(Array.isArray)) return null;
    const isText = (s: unknown): s is string => typeof s === 'string';
    const pos = Number.isFinite(d.pos?.x) && Number.isFinite(d.pos?.y) ? { x: d.pos.x, y: d.pos.y } : null;
    return {
      name: (d.name !== '小男孩' && cleanName(d.name)) || DEFAULT_NAME, hero, pos, map: d.map,
      progress: { stage: d.progress.stage, clues: d.progress.clues.map((c: string) => (c === 'mallet' ? 'oil' : c)).filter((c: string) => c in clues), steps: d.progress.steps.filter(Number.isInteger), flags: d.progress.flags.filter(isText) },
      settled: d.settled.filter(isText),
    };
  } catch { return null; }
}
