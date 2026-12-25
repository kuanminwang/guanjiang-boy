import { describe, expect, it } from 'vitest';
import characters from '../src/data/characters.json';
import dialogues from '../src/data/dialogues.json';
import night1 from '../src/data/night1.json';
import night2 from '../src/data/night2.json';
import night3 from '../src/data/night3.json';
import objectives from '../src/data/objectives.json';
import opening from '../src/data/opening.json';
import prologue from '../src/data/prologue.json';
import { Dialogue, type Line } from '../src/systems/dialogue';
import { CARRIED, RELICS, RELIC_IDS, spoken } from '../src/systems/items';
import { MAPS, keyOf, visibleActors, revive } from '../src/systems/maps';
import { CHECKPOINTS, stateAt } from '../src/systems/checkpoints';
import { MAP_IDS, newGame, readSave, writeSave } from '../src/systems/save';
import { DEFAULT_NAME, MAX_NAME, cleanName, withName } from '../src/systems/name';
import { CLUES, STAGES, TRAILS, addClue, atLeast, chairsInOrder, mark, newProgress, takeStep, tellStory, tryAdvance, visibleClues, type ClueId, type Stage } from '../src/systems/story';

const store = () => { let v: string | null = null; return { getItem: () => v, setItem: (_k: string, x: string) => { v = x; } }; };
const at = (stage: Stage) => ({ ...newProgress(), stage });

describe('流程', () => {
  it('每個蒐證階段都要線索齊全才前進，順序不拘', () => {
    const cases: [Stage, ClueId[], Stage][] = [
      ['look', ['note', 'prints', 'oil'], 'judge'], ['n1_note', ['lyrics'], 'n1_ask'],
      ['n1_ask', ['hearsay', 'register'], 'n1_school'], ['n2_ask', ['rumour', 'ledger'], 'n2_grove'], ['n2_grove', ['letters'], 'n2_letters'], ['n1_school', ['mat', 'notches'], 'n1_chairs'],
      ['n3_house', ['bolt', 'silver'], 'n3_court'], ['n3_court', ['stones', 'petition'], 'n3_case'],
    ];
    for (const [from, ids, to] of cases) {
      const p = at(from);
      ids.forEach((id, i) => { addClue(p, id); expect(tryAdvance(p)).toBe(i === ids.length - 1); });
      expect(p.stage).toBe(to);
    }
  });
  it('第二夜的腳印要照順序', () => {
    const p = at('n2_path');
    expect([1, 0, 2, 1, 2, 3].map((i) => takeStep(p, i))).toEqual([false, false, false, false, false, true]);
    expect(p).toMatchObject({ stage: 'n2_ask', steps: [] });
  });
  it('旗標只記一次；椅子要照刻痕順序', () => {
    const p = newProgress();
    expect([mark(p, 'a'), mark(p, 'a')]).toEqual([true, false]);
    expect(chairsInOrder([3, 4, 5, 6])).toBe(true);
    expect(chairsInOrder([5, 3, 6, 4])).toBe(false);
  });
  it('序章推理的正解是唯一的傳聞', () => {
    const list = Object.values(CLUES).filter((c) => c.stage === 'look');
    expect(list.filter((c) => !c.fact)).toHaveLength(1);
    expect(list.findIndex((c) => !c.fact)).toBe(prologue.judgeAnswer);
  });
});

describe('她的故事', () => {
  it('一開始都不知道，隨著打聽逐段揭曉，過完那一夜就完整', () => {
    for (const [parts, start, first, end] of [[night1.story, 'n1_ask', 'granny', 'n2_ready'], [night2.story, 'n2_ask', 'auntie', 'free'], [night3.story, 'n3_ask', 'teaman', 'free']] as const) {
      const at = (stage: Stage) => stateAt(CHECKPOINTS.find((c) => c.stage === stage)!, '小寶').progress;
      const p = { ...at(start), flags: [] as string[] };
      expect(tellStory(p, parts).known).toBe(0);
      p.flags.push(first);
      expect(tellStory(p, parts).text.startsWith(parts[0].text)).toBe(true);
      expect(tellStory(p, parts).text).toContain('？？？');
      expect(tellStory(at(end), parts).known).toBe(parts.length);
    }
  });
});

describe('劇本', () => {
  const all = (o: unknown): Line[] => (Array.isArray(o) ? o.flatMap(all) : o && typeof o === 'object' ? ('who' in o ? [o as Line] : Object.values(o).flatMap(all)) : []);
  const lines = [...all(prologue), ...all(night1), ...all(night2), ...all(night3), ...all(dialogues), ...all(opening)];
  it('每個階段都有目標，說話者都存在', () => {
    for (const s of STAGES) expect(objectives).toHaveProperty(s);
    for (const l of lines) expect(l.who === 'narrator' || l.who in characters, l.who).toBe(true);
  });
  it('第一夜不出現禁忌字', () => {
    expect(JSON.stringify(night1)).not.toContain('嫂');
    expect(Object.values(CLUES).map((c) => c.text).join()).not.toContain('嫂');
  });
  it('第一夜不教請椅仔姑的做法，並提醒不要模仿', () => {
    expect(JSON.stringify([night1, prologue])).not.toMatch(/飯匙|袖子|未婚|沒嫁人|扶著竹椅|椅子變重/);
    expect(night1.codex).toContain('請勿模仿');
  });
  it('第二夜不描述輕生，也不替她取名', () => {
    expect(JSON.stringify(night2)).not.toMatch(/自殺|自縊|上吊|投海|招娘|昭娘/);
  });
  it('第三夜不描述凌虐手法，不寫宮廟與官員名稱', () => {
    expect(JSON.stringify({ ...night3, codex: '' })).not.toMatch(/錐|陰部|王廷幹|永華宮|德化堂|廣澤|林壽|張氏/);
    expect(night3.codex).not.toMatch(/錐|王廷幹|永華宮|德化堂/);
  });
  it('案卷的每句假話，都有一件物證可以推翻', () => {
    const used = night3.case.map((c) => c.answer as ClueId);
    expect(new Set(used).size).toBe(3);
    for (const id of used) expect(CLUES[id].fact).toBe(true);
  });
  it('台詞放得進對話框（兩行內）', () => {
    for (const l of lines) expect([...withName(l.text, '六'.repeat(MAX_NAME))].length, l.text).toBeLessThanOrEqual(58);
  });
  it('主角說傷心話的前後，聽別人講時也不笑', () => {
    const d = new Dialogue([{ who: 'boy', text: '甲' }, { who: 'granny', text: '乙' }, { who: 'boy', text: '丙', mood: 'sad' }, { who: 'granny', text: '丁' }, { who: 'boy', text: '戊' }, { who: 'granny', text: '己' }]);
    const seen: boolean[] = [];
    do { d.tick(99); seen.push(d.view().heroSad); } while (d.advance());
    expect(seen).toEqual([false, true, true, true, false, false]);
  });  it('對方的表情停在他最後說話的樣子，輪到別人說話也不會變回去', () => {
    const d = new Dialogue([{ who: 'narrator', text: '喀喀。' }, { who: 'boss_chair', text: '我好累。', mood: 'sad' }, { who: 'boy', text: '嗯！' }, { who: 'narrator', text: '竹椅變輕了。' }, { who: 'judge', text: '好。' }, { who: 'boy', text: '走吧。' }]);
    const seen: [string | null, boolean][] = [];
    do { d.tick(99); const v = d.view(); seen.push([v.right, v.upset]); } while (d.advance());
    expect(seen).toEqual([['boss_chair', true], ['boss_chair', true], ['boss_chair', true], ['boss_chair', true], ['judge', false], ['judge', false]]);
  });

  it('純旁白不顯示立繪；換人說話時右側跟著換', () => {
    expect(new Dialogue(prologue.intro.filter((l) => l.who === 'narrator')).view()).toMatchObject({ left: null, right: null });
    const d = new Dialogue(prologue.report);
    for (let i = 0; i < 4; i++) { d.tick(99); d.advance(); }
    expect(d.view()).toMatchObject({ speaker: 'lantern_child', right: 'lantern_child' });
  });
});

describe('地圖', () => {
  const T = 16;
  for (const id of MAP_IDS) {
    const m = MAPS[id];
    const solid = (x: number, y: number) => {
      // 以腳底 14×8 的範圍檢查
      const hit = (r: { x: number; y: number; w: number; h: number }) => x + 7 > r.x && x - 7 < r.x + r.w && y > r.y && y - 8 < r.y + r.h;
      if (x < 0 || y < 0 || x > m.cols * T || y > m.rows * T) return true;
      return m.blocks.some(hit) || m.props.some((p) => hit({ x: p.x - p.bw / 2, y: p.y - p.bh, w: p.bw, h: p.bh })) || m.walls.some((w) => hit({ x: w.x * T, y: w.y * T, w: w.n * T, h: T }));
    };
    it(`${id}：重生點、角色、線索都能走到`, () => {
      const seen = new Set<string>(), queue = [m.spawn];
      expect(solid(m.spawn.x, m.spawn.y)).toBe(false);
      // 靜止的角色也會擋路
      const still = m.actors.filter((a) => !a.patrol && !a.id.startsWith('ghost_') && !a.until && !a.summon);
      while (queue.length) {
        const { x, y } = queue.pop()!;
        if (seen.has(`${x},${y}`) || solid(x, y) || still.some((a) => Math.abs(a.x - x) < 14 && Math.abs(a.y - y) < 8)) continue;
        seen.add(`${x},${y}`);
        for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) queue.push({ x: x + dx, y: y + dy });
      }
      const spots = [...seen].map((s) => s.split(',').map(Number));
      const near = (x: number, y: number, r: number) => spots.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < r);
      for (const a of m.actors) expect(near(a.x, a.y, 30), keyOf(a)).toBe(true);
      for (const [cid, c] of Object.entries(CLUES)) if (c.map === id) expect(near(c.x!, c.y!, 26), cid).toBe(true);
      for (const s of m.spots ?? []) expect(near(s.x, s.y, 26), s.key).toBe(true);
      for (const s of m.items ?? []) expect(near(s.x, s.y, 8), `${s.id} ${s.x},${s.y}`).toBe(true);
      for (const e of m.exits ?? []) {
        expect(spots.some(([x, y]) => x > e.x && x < e.x + e.w && y >= e.y && y <= e.y + e.h), `往 ${e.to} 的出口`).toBe(true);
        expect(MAPS[e.to]).toBeDefined();
      }
      for (const t of Object.values(TRAILS)) if (t.map === id) for (const s of t.points) expect(near(s.x, s.y, 8)).toBe(true);
    });
  }
  it('角色隨劇情出現與離開', () => {
    const keys = (stage: Stage, settled: string[] = []) => visibleActors(MAPS.village, at(stage), settled, []).map(keyOf);
    expect(keys('n1_rhyme')).toEqual(['song_chair', 'kid_a', 'kid_b']);
    expect(keys('n1_ask')).toContain('granny');
    expect(keys('n1_ask', ['village_shroud'])).not.toContain('village_shroud');
    expect(keys('n1_dawn')).toContain('kid_a_dawn');
  });
  it('可見線索只在對應的地圖與階段出現', () => {
    expect(visibleClues(at('n1_ask'), 'village')).toEqual(['register']);
    expect(visibleClues(at('n1_ask'), 'school')).toEqual([]);
  });
});

describe('存檔', () => {
  it('存讀一致', () => {
    const s = store(), g = newGame();
    g.progress = { stage: 'n1_school', clues: ['lyrics'], steps: [0, 1, 2], flags: ['blue'] };
    g.name = '阿勇'; g.hero.level = 3; g.settled = ['village_food']; g.map = 'grove'; g.pos = { x: 10, y: 20 };
    expect(writeSave(g, s)).toBe(true);
    expect(readSave(s)).toEqual(g);
  });
  it('停在踏腳印的舊存檔，接到找線索', () => {
    const s = store(), g = newGame();
    s.setItem('', JSON.stringify({ version: 4, ...g, progress: { ...g.progress, stage: 'walk', steps: [0, 1] } }));
    expect(readSave(s)).toMatchObject({ progress: { stage: 'look', steps: [] } });
  });
  it('序章已完成的舊存檔，保留等級並接到第一夜', () => {
    const s = store(), g = newGame();
    s.setItem('', JSON.stringify({ version: 1, hero: { ...g.hero, level: 2 }, progress: { stage: 'free', clues: ['note'], steps: [0, 1, 2] }, settled: ['ghost_hair'], pos: { x: 1, y: 1 } }));
    const loaded = readSave(s)!;
    expect(loaded).toMatchObject({ name: DEFAULT_NAME, map: 'village', pos: null, settled: [], hero: { level: 2 }, progress: { stage: 'n1_rhyme', clues: ['note'] } });
    expect(atLeast(loaded.progress, 'n1_rhyme')).toBe(true);
  });
  it('第一夜已完成的舊存檔，接到第二夜出發前；進行中的不變', () => {
    const s = store(), g = newGame();
    const old = (stage: string) => JSON.stringify({ ...g, version: 2, name: '阿勇', map: 'courtyard', settled: ['ghost_hair'], progress: { ...g.progress, stage } });
    s.setItem('', old('free'));
    expect(readSave(s)).toMatchObject({ name: '阿勇', settled: [], progress: { stage: 'n2_ready' } });
    s.setItem('', old('fight'));
    expect(readSave(s)).toMatchObject({ settled: ['ghost_hair'], progress: { stage: 'fight' } });
  });
  it('第二夜已完成的舊存檔，接到第三夜出發前', () => {
    const s = store(), g = newGame();
    s.setItem('', JSON.stringify({ ...g, version: 3, name: '阿勇', progress: { ...g.progress, stage: 'free' } }));
    expect(readSave(s)).toMatchObject({ name: '阿勇', map: 'courtyard', progress: { stage: 'n3_ready' } });
  });
  it('沒有存檔、損壞或版本不符時回傳 null，不會當掉', () => {
    const s = store();
    expect(readSave(s)).toBeNull();
    for (const bad of ['{', '{}', '{"version":99}', '{"version":1}', '{"version":2,"map":"village","progress":{"stage":"look"},"hero":{}}']) { s.setItem('', bad); expect(readSave(s)).toBeNull(); }
  });
  it('瀏覽器禁止儲存時不會中斷', () => {
    expect(writeSave(newGame(), { getItem: () => null, setItem: () => { throw new Error('denied'); } })).toBe(false);
  });
});

describe('取名', () => {
  it('去掉空白與符號，最多六個字，空的不算', () => {
    expect(cleanName('  阿 勇 ')).toBe('阿勇');
    expect(cleanName('一二三四五六七八')).toBe('一二三四五六');
    expect(cleanName('𠮷😀a')).toBe('𠮷😀a');
    for (const bad of ['', '　 ', '{}', null, 3]) expect(cleanName(bad)).toBe('');
  });
  it('台詞帶入名字，特殊字元也照原樣', () => {
    expect(withName('{name}。好，{name}', '$&')).toBe('$&。好，$&');
  });
});

describe('測試選關', () => {
  it('線索與正常遊玩一致：蒐證階段不會提早或漏給', () => {
    const at = (stage: Stage) => stateAt(CHECKPOINTS.find((c) => c.stage === stage)!, '測試員').progress;
    expect(at('arrive')).toEqual(newProgress());
    expect(at('n1_rhyme').clues).toEqual(['oil', 'prints', 'note']);
    expect(at('n1_ask').clues).toEqual(['oil', 'prints', 'note', 'lyrics']);
    expect(at('n1_school').flags).not.toContain('blue');
    expect(at('n1_boss').clues).toHaveLength(8);
    expect(at('n2_grove').clues).toEqual(expect.arrayContaining(['cloth', 'ledger', 'rumour']));
    expect(at('n2_grove').clues).not.toContain('letters');
    expect(at('n2_boss').clues).toHaveLength(12);
    expect(at('n3_house').flags).not.toContain('house');
    expect(at('n3_boss').clues).toHaveLength(Object.keys(CLUES).length);
    expect(at('n1_boss').flags).toContain('blue');
  });
});

it('打倒的煞影會重新出現，圖鑑紀錄保留，別張地圖不受影響', () => {
  const p = at('n1_ask'), settled = ['village_food', 'school_hair'];
  expect(revive(MAPS.village, p, settled).map(keyOf)).toEqual(['village_food']);
  expect(settled).toEqual(['school_hair']);
  expect(p.flags).toContain('won:ghost_food');
  expect(revive(MAPS.school, p, settled, () => false)).toEqual([]);
});

describe('老物件', () => {
  it('每一件都有傳言與真相，長度放得進圖鑑', () => {
    for (const { rumour, truth } of Object.values(RELICS)) {
      expect(rumour.length).toBeLessThanOrEqual(20);
      expect(truth.length).toBeGreaterThan(20);
      expect(truth.length).toBeLessThanOrEqual(50);
    }
  });
  it('每一件都會在劇情裡派上用場；沒撿到就不會提到，也不影響其他台詞', () => {
    const scenes: Line[][] = [prologue.judgeRight, night1.dawn, night2.dawn, night3.verdict, night3.placed, night3.epilogue];
    const used = new Set(scenes.flat().flatMap((l) => (l.relic ? [l.relic] : [])));
    expect([...used].sort()).toEqual(['all', ...RELIC_IDS.filter((id) => !CARRIED.includes(id))].sort());
    const none = at('n3_dawn'), all = stateAt(CHECKPOINTS.find((c) => c.stage === 'n3_end')!, DEFAULT_NAME).progress;
    for (const lines of scenes) {
      expect(spoken(none, lines)).toEqual(lines.filter((l) => !l.relic));
      expect(spoken(all, lines)).toEqual(lines);
    }
  });
});
