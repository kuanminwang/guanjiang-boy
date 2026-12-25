import { describe, expect, it } from 'vitest';
import generals from '../src/data/generals.json';
import skills from '../src/data/skills.json';
import enemies from '../src/data/enemies.json';
import { BESTIARY_IDS, rankOf, record } from '../src/systems/bestiary';
import { newProgress } from '../src/systems/story';

describe('圖鑑', () => {
  it('收錄所有敵人', () => expect([...BESTIARY_IDS].sort()).toEqual(Object.keys(enemies).sort()));
  it('收錄所有官將', () => expect(Object.keys(generals).sort()).toEqual(Object.keys(skills).sort()));
  it('由未知、遇見到鎮煞，重複遇見不會重複記錄', () => {
    const p = newProgress();
    expect(rankOf('ghost_hair', p)).toBe(0);
    expect([record(p, 'met', 'ghost_hair'), record(p, 'met', 'ghost_hair')]).toEqual([true, false]);
    expect(rankOf('ghost_hair', p)).toBe(1);
    record(p, 'won', 'ghost_hair');
    expect(rankOf('ghost_hair', p)).toBe(2);
  });
  it('舊存檔依劇情與已鎮煞的煞影補登', () => {
    const p = { ...newProgress(), stage: 'n2_ready' as const };
    expect(['paper', 'boss_chair', 'boss_lintou', 'ghost_food', 'ghost_hair'].map((id) => rankOf(id as 'paper', p, ['village_food']))).toEqual([2, 2, 0, 2, 0]);
  });
});
