import type { MapId } from './save';

/** 使用者提供的成品音樂，由 npm run music 從 assets/music/ 匯入；沒有列出的場景保持安靜 */
export const SONGS = ['title', 'battle'] as const;
/** 地圖音樂較長，走到那裡才載入 */
export const MAP_SONGS = ['courtyard', 'night1', 'night2', 'night3', 'dawn'] as const;
export type MapSong = (typeof MAP_SONGS)[number];
export type Song = (typeof SONGS)[number] | MapSong;
const BY_MAP: Partial<Record<MapId, MapSong>> = { courtyard: 'courtyard', village: 'night1', school: 'night1', coast: 'night2', grove: 'night2', alley: 'night3', house: 'night3', court: 'night3', hall: 'dawn' };
/** 這張地圖的背景音樂；清晨都播同一首 */
export const mapSong = (map: MapId, dawn: boolean): MapSong | null => (dawn ? 'dawn' : BY_MAP[map] ?? null);
export const isMapSong = (key: Song): key is MapSong => (MAP_SONGS as readonly string[]).includes(key);
export const EFFECTS = ['select', 'confirm', 'pickup', 'palm', 'clue', 'hit', 'hurt', 'heal', 'encounter', 'summon', 'formation', 'victory', 'defeat', 'thread', 'door'] as const;
export type Effect = (typeof EFFECTS)[number];
