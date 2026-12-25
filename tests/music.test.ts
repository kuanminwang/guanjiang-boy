import { describe, expect, it } from 'vitest';
import { EFFECTS, MAP_SONGS, SONGS, mapSong } from '../src/systems/music';

const files = Object.keys(import.meta.glob('../public/assets/audio/*')).join();

describe('音樂', () => {
  it('每首曲子與音效都有兩種格式的檔案', () => {
    for (const k of [...SONGS, ...MAP_SONGS]) for (const ext of ['opus', 'mp3']) expect(files).toContain(`/${k}.${ext}`);
    for (const k of EFFECTS) for (const ext of ['ogg', 'mp3']) expect(files).toContain(`/${k}.${ext}`);
  });
  it('每張地圖播對曲子，清晨都播同一首', () => {
    expect((['courtyard', 'village', 'school', 'coast', 'grove', 'alley', 'house', 'court', 'hall'] as const).map((m) => mapSong(m, false))).toEqual(['courtyard', 'night1', 'night1', 'night2', 'night2', 'night3', 'night3', 'night3', 'dawn']);
    expect(mapSong('village', true)).toBe('dawn');
  });
});
