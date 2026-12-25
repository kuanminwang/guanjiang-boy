import bestiary from '../data/bestiary.json';
import type { EnemyId } from './battle';
import { atLeast, type Progress, type Stage } from './story';

export const BESTIARY = bestiary;
export const BESTIARY_IDS = Object.keys(bestiary) as EnemyId[];
/** 0 還沒遇過、1 遇過、2 已鎮煞 */
export type Rank = 0 | 1 | 2;

/** 劇情必經的對手，走過這個階段就一定打贏了；圖鑑推出前的舊存檔也適用 */
const BEATEN_BY: Partial<Record<EnemyId, Stage>> = { paper: 'report', boss_chair: 'n1_dawn', boss_lintou: 'n2_dawn', boss_chen: 'n3_dawn' };

export function rankOf(id: EnemyId, p: Progress, settled: string[] = []): Rank {
  const by = BEATEN_BY[id], tail = id.replace('ghost', '');
  if (p.flags.includes(`won:${id}`) || (by && atLeast(p, by)) || (id.startsWith('ghost_') && settled.some((k) => k.endsWith(tail)))) return 2;
  return p.flags.includes(`met:${id}`) ? 1 : 0;
}

/** 記進圖鑑；第一次才回傳 true */
export function record(p: Progress, what: 'met' | 'won', id: EnemyId): boolean {
  const flag = `${what}:${id}`;
  if (p.flags.includes(flag)) return false;
  p.flags.push(flag);
  return true;
}
