import alley from '../data/maps/alley.json';
import court from '../data/maps/court.json';
import courtyard from '../data/maps/courtyard.json';
import coast from '../data/maps/coast.json';
import grove from '../data/maps/grove.json';
import hall from '../data/maps/hall.json';
import house from '../data/maps/house.json';
import school from '../data/maps/school.json';
import village from '../data/maps/village.json';
import type { ItemId, RelicId } from './items';
import type { MapId } from './save';
import { within, type Progress, type Stage } from './story';

interface Point { x: number; y: number }
interface Rect extends Point { w: number; h: number }
interface Period { from?: Stage; until?: Stage }
export interface ActorDef extends Point, Period { id: string; key?: string; summon?: boolean; patrol?: [number, number]; once?: boolean; tidal?: boolean }
export interface ExitDef extends Rect { face: 'up' | 'down' | 'left' | 'right'; to: MapId; at: Point }
/** 四周的樹：上方在 x±half 留空；bottom 為 false 時下方不種；gapY 是兩側要留的出口 */
export interface Border { x: number; half: number; bottom?: boolean; gapY?: [number, number] }
export interface MapDef {
  cols: number; rows: number; base: 'grass' | 'wood' | 'sand'; tint: 'night' | 'indoor';
  spawn: Point; entrance?: Point; border?: Border; tide?: Rect & { period: number };
  blocks: Rect[]; areas: (Rect & { tile: number })[];
  props: (Point & { kind: string; bw: number; bh: number })[];
  walls: { x: number; y: number; n: number }[];
  actors: ActorDef[]; exits?: ExitDef[]; spots?: (Point & Period & { key: string })[]; items?: (Point & { id: ItemId | RelicId })[];
}

export const MAPS = { courtyard, village, school, coast, grove, alley, house, court, hall } as unknown as Record<MapId, MapDef>;
export const keyOf = (a: ActorDef): string => a.key ?? a.id;

/** 此刻該出現在地圖上的角色 */
export function visibleActors(map: MapDef, p: Progress, settled: string[], summons: string[]): ActorDef[] {
  return map.actors.filter((a) => within(p, a.from, a.until) && !settled.includes(keyOf(a)) 
    && (!a.once || !p.flags.includes(keyOf(a)))
    && (!a.summon || (['n2_ready', 'n3_ready', 'n3_end', 'free'].includes(p.stage) && summons.includes(a.id))));
}

/** 讓這張地圖上打倒過的煞影重新出現，回傳復活了哪些；圖鑑的紀錄另外記在 flags，不會消失 */
export function revive(map: MapDef, p: Progress, settled: string[], when: (a: ActorDef) => boolean = () => true): ActorDef[] {
  const back = map.actors.filter((a) => a.id.startsWith('ghost_') && settled.includes(keyOf(a)) && when(a));
  for (const a of back) {
    settled.splice(settled.indexOf(keyOf(a)), 1);
    if (!p.flags.includes(`won:${a.id}`)) p.flags.push(`won:${a.id}`);
  }
  return back;
}
