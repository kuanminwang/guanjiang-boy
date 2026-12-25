import { MAPS } from '../src/systems/maps';
import { newProgress } from '../src/systems/story';
import { CARRIED, RELIC_IDS, collect, known, pickUp, useItem } from '../src/systems/items';
import { describe, expect, it } from 'vitest';
import enemies from '../src/data/enemies.json';
import { BOSSES, CHAIR_SONG } from '../src/systems/bosses';
import { Battle, expToNext, catchBreath, gainExp, newHero, type Action, type EnemyId } from '../src/systems/battle';

const mid = () => 0.5;
const attack: Action = { kind: 'attack' };
const summon = (id: 'lantern_child' | 'tiger' | 'general_green' | 'general_red' | 'general_blue' | 'judge'): Action => ({ kind: 'summon', id });
const texts = (e: ReturnType<Battle['act']>) => e.flatMap((x) => (x.type === 'say' ? [x.text] : [])).join();

/** 看懂意圖的玩家：打斷重擊、破護煞、照隱身，其餘普攻 */
function sensible(b: Battle): Action {
  const pick: Action = b.hero.hp < 16 && b.hero.charms ? { kind: 'charm' }
    : b.hidden ? summon('lantern_child') : b.veil ? summon('general_red') : b.intent === 'heavy' ? { kind: 'step' } : attack;
  return b.blocked(pick) ? attack : pick;
}
function fight(id: EnemyId, choose: (b: Battle) => Action, random: () => number) {
  const b = new Battle(newHero(), id, random);
  let turns = 0;
  while (!b.over && turns < 100) { b.act(choose(b)); turns++; }
  return { won: b.qi === 0, turns };
}

describe('對戰平衡', () => {
  for (const id of (Object.keys(enemies) as EnemyId[]).filter((e) => !e.startsWith('boss_'))) {
    it(`${id}：看懂意圖就能在 15 回合內獲勝，運氣最差也一樣`, () => {
      for (const luck of [0, 0.5]) expect(fight(id, sensible, () => luck)).toMatchObject({ won: true });
      expect(fight(id, sensible, mid).turns).toBeLessThanOrEqual(15);
    });
  }
  it('只會普攻也打得贏訓練紙人', () => { expect(fight('paper', () => attack, mid).won).toBe(true); });
});

describe('對策', () => {
  it('官步打斷重擊', () => {
    const b = new Battle(newHero(), 'paper', mid);
    b.act(attack); b.act(attack);
    expect(b.intent).toBe('heavy');
    const hp = b.hero.hp;
    b.act({ kind: 'step' });
    expect(b.hero.hp).toBe(hp);
    expect(b.intent).toBe('veil');
  });
  it('隱身時打不到，照路後現形且傷害提高', () => {
    const b = new Battle(newHero(), 'ghost_shroud', mid);
    b.act(attack);
    expect(b.hidden).toBe(true);
    const qi = b.qi;
    b.hero.sp = 12;
    b.act(summon('lantern_child'));
    expect(b.hidden).toBe(false);
    b.act(attack);
    expect(qi - b.qi).toBe(12);
  });
  it('護煞減傷，紅臉可打碎', () => {
    const b = new Battle(newHero(), 'paper', mid);
    b.veil = true;
    b.act(attack);
    expect(b.maxQi - b.qi).toBe(2);
    b.act(summon('general_red'));
    expect(b.veil).toBe(false);
  });
  it('判官只在煞氣低時封印', () => {
    const b = new Battle(newHero(), 'ghost_hair', mid);
    expect(texts(b.act(summon('judge')))).toContain('煞氣仍盛');
    b.qi = Math.floor(b.maxQi * 0.35);
    b.hero.sp = 12;
    expect(b.act(summon('judge')).at(-1)).toEqual({ type: 'end', result: 'win' });
  });
  it('定身跳過對方回合；損將軍打得最重', () => {
    const b = new Battle(newHero(), 'ghost_hair', mid);
    b.act(summon('general_blue'));
    expect(b.hero.hp).toBe(40);
    const dealt = (id: Parameters<typeof summon>[0]) => { const e = new Battle(newHero(), 'boss_chen', mid); e.act(summon(id)); return e.maxQi - e.qi; };
    for (const id of ['general_red', 'tiger', 'judge'] as const) expect(dealt('general_green')).toBeGreaterThan(dealt(id));
  });
});

describe('規則', () => {
  it('測試鍵：煞影直接鎮煞，首領跳到結陣', () => {
    expect(new Battle(newHero(), 'ghost_hair', mid).skipToWin().at(-1)).toEqual({ type: 'end', result: 'win' });
    const b = new Battle(newHero(), 'boss_chen', mid);
    b.skipToWin();
    expect(b.seal().at(-1)).toEqual({ type: 'end', result: 'win' });
  });
  it('靈力不足或沒有平安符時不能使用', () => {
    const b = new Battle(newHero(), 'paper', mid);
    b.hero.sp = 0; b.hero.charms = 0;
    expect(b.blocked({ kind: 'step' })).toContain('靈力');
    expect(b.blocked({ kind: 'charm' })).toContain('平安符');
    expect(b.blocked(attack)).toBeNull();
  });
  it('體力歸零即落敗，逃走必定成功', () => {
    const b = new Battle(newHero(), 'ghost_hair', mid);
    b.hero.hp = 1;
    expect(b.act(attack).at(-1)).toEqual({ type: 'end', result: 'lose' });
    expect(new Battle(newHero(), 'paper', mid).act({ kind: 'flee' }).at(-1)).toEqual({ type: 'end', result: 'flee' });
    for (const id of ['boss_chair', 'boss_lintou', 'boss_chen'] as const) expect(() => new Battle(newHero(), id, mid).act({ kind: 'flee' })).toThrow('不能逃');
  });
  it('一次大量經驗可連續升級', () => {
    const h = newHero();
    expect(gainExp(h, expToNext(1) + expToNext(2) + 3)).toBe(2);
    expect(h).toMatchObject({ level: 3, exp: 3, maxHp: 52 });
  });
});

describe('小男孩的四招', () => {
  const guard: Action = { kind: 'guard' }, focus: Action = { kind: 'focus' }, step: Action = { kind: 'step' };
  it('三步贊打散蓄力，重擊就不會來', () => {
    const b = new Battle(newHero(), 'paper', mid);
    b.act(attack);
    expect(b.intent).toBe('charge');
    const hp = b.hero.hp;
    b.act(step);
    expect(b.intent).toBe('veil');
    expect(b.hero.hp).toBe(hp);
  });
  it('防禦擋下所有攻擊與奪靈，但不能連續使用', () => {
    for (const intent of ['strike', 'double', 'heavy', 'wail', 'lure'] as const) {
      const b = new Battle(newHero(), 'boss_chair', mid);
      while (b.intent !== intent && intent !== 'double' && intent !== 'lure') { b.hero.hp = 40; b.act(attack); }
      if (b.intent !== intent) continue;
      b.hero.hp = 30; b.hero.sp = 5;
      const events = b.act(guard);
      expect(events.some((e) => e.type === 'guarded'), intent).toBe(true);
      expect([b.hero.hp, b.hero.sp]).toEqual([30, 6]);
      expect(b.blocked(guard)).toContain('剛才防禦過');
      b.act(attack);
      if (!b.over) expect(b.blocked(guard)).toBeNull();
    }
    const lure = new Battle(newHero(), 'ghost_food', mid);
    lure.hero.sp = 5; lure.act(guard);
    expect(lure.hero.sp).toBe(6);
    const claws = new Battle(newHero(), 'ghost_hair', mid);
    claws.act(guard);
    expect(claws.hero.hp).toBe(40);
  });
  it('踏七星讓下一擊加倍，打中才會用掉，也不能重複聚氣', () => {
    const b = new Battle(newHero(), 'ghost_hair', mid);
    b.act(focus);
    expect(b.blocked(focus)).not.toBeNull();
    b.act(guard);
    expect(b.focused).toBe(true);
    const qi = b.qi;
    b.act(attack);
    expect(qi - b.qi).toBe(16);
    expect(b.focused).toBe(false);
    b.act(focus);
    const before = b.qi;
    b.act(summon('general_green'));
    expect(before - b.qi).toBe(Math.min(before, 42));
  });
});

describe('椅仔姑', () => {
  const boss = (luck = 0.5) => new Battle(newHero(), 'boss_chair', () => luck);
  /** 只用第一夜已加入的官將 */
  const play = (b: Battle): Action => {
    const pick: Action = b.illusion ? { kind: 'guess', pick: 3 }
        : b.hero.hp < 16 && b.hero.charms ? { kind: 'charm' }
          : b.covered ? summon('general_blue') : b.intent === 'heavy' ? { kind: 'step' } : attack;
    return b.blocked(pick) ? attack : pick;
  };
  it('等級 1 照著線索打，運氣最差也能完成', () => {
    for (const luck of [0, 0.5, 1]) {
      const b = boss(luck);
      let turns = 0;
      while (!b.over && turns++ < 60) { if (b.phase === 3) b.seal(); else b.act(play(b)); }
      expect(b.qi, `運氣 ${luck}`).toBe(0);
      expect(turns).toBeLessThan(30);
    }
  });
  it('不理解故事就無法獲勝：只靠攻擊會停在第二階段', () => {
    const b = boss();
    for (let i = 0; i < 80; i++) { b.hero.hp = 40; b.act(attack); }
    expect(b.phase).toBe(2);
    expect(b.illusion).toBe(true);
    expect(b.over).toBe(false);
  });
  it('猜錯椅子不會破除幻影，猜六道才對', () => {
    const b = boss();
    while (b.phase === 1) { b.hero.hp = 40; b.act(attack); }
    b.hero.hp = 40;
    for (const n of [0, 1, 2]) { b.hero.hp = 40; b.act({ kind: 'guess', pick: n }); expect(b.illusion).toBe(true); }
    b.act({ kind: 'guess', pick: 3 });
    expect(b.illusion).toBe(false);
    expect(b.blocked({ kind: 'guess', pick: 3 })).not.toBeNull();
  });
  it('第三階段官將自動到場結陣，不用玩家操作', () => {
    const b = boss();
    expect(() => b.seal()).toThrow();
    while (b.phase < 3) { b.hero.hp = 40; b.act(play(b)); }
    b.hero.hp = 20;
    const events = b.seal();
    expect(events.flatMap((e) => (e.type === 'summon' ? [e.id] : []))).toEqual(['lantern_child', 'general_blue', 'judge']);
    expect(events.at(-1)).toEqual({ type: 'end', result: 'win' });
    expect([b.qi, b.hero.hp]).toEqual([0, 20]);
  });
  it('判官不能跳過故事直接封印', () => {
    const b = boss();
    b.qi = Math.ceil(b.maxQi * 0.61);
    b.act(summon('judge'));
    expect(b.over).toBe(false);
  });
});

it('椅仔姑的辨認有唯一解，而且從畫面資訊就推得出來', () => {
  const unfinished = CHAIR_SONG.filter((c) => c.beats < c.notches);
  expect(unfinished.map((c) => c.notches)).toEqual([6]);
  for (const c of CHAIR_SONG) expect([...c.lyric]).toHaveLength(c.beats);
});

describe('林投姐', () => {
  const hero3 = () => { const h = newHero(); gainExp(h, 34); h.hp = h.maxHp; h.sp = h.maxSp; return h; };
  const boss = (luck = 0.5) => new Battle(hero3(), 'boss_lintou', () => luck);
  const play = (b: Battle): Action => {
    const pick: Action = b.round ? { kind: 'guess', pick: b.round.answer }
        : b.hero.hp < 20 && b.hero.charms ? { kind: 'charm' }
          : b.covered ? summon('tiger') : b.intent === 'heavy' ? { kind: 'step' } : attack;
    return b.blocked(pick) ? attack : pick;
  };
  const reach = (phase: number) => { const b = boss(); while (b.phase < phase) { b.hero.hp = 50; b.act(play(b)); } b.hero.hp = 50; return b; };
  it('只打必要戰鬥的等級，運氣最差也能完成', () => {
    expect(hero3().level).toBe(3);
    for (const luck of [0, 0.5, 1]) {
      const b = boss(luck);
      let turns = 0;
      while (!b.over && turns++ < 60) { if (b.phase === 3) b.seal(); else b.act(play(b)); }
      expect(b.qi, `運氣 ${luck}`).toBe(0);
      expect(turns).toBeLessThan(30);
    }
  });
  it('虎爺能咬斷藤蔓', () => {
    const b = boss();
    b.act(attack);
    expect(b.covered).toBe(true);
    b.act(summon('tiger'));
    expect(b.covered).toBe(false);
  });
  it('每個問題都有依據可答；答錯她會暴怒重擊，並指出該看哪裡', () => {
    const b = reach(2);
    for (const round of BOSSES.boss_lintou!.rounds) {
      expect(b.round).toBe(round);
      round.options.forEach((o, i) => {
        if (i === round.answer) return;
        expect(o.wrong.length).toBeGreaterThan(0);
        const max = b.hero.hp = b.hero.maxHp;
        const events = b.act({ kind: 'guess', pick: i });
        expect(b.round).toBe(round);
        expect(events.some((e) => e.type === 'rage')).toBe(true);
        expect(b.hero.hp).toBe(max - Math.round(max * 0.35));
      });
      expect(round.options[round.answer].desc).toMatch(/^依據：(?!沒有|海邊的傳言)/);
      const before = b.hero.hp;
      b.act({ kind: 'guess', pick: round.answer });
      expect(b.hero.hp).toBe(before);
    }
    expect(b.illusion).toBe(false);
  });
  it('第三階段自動結成「引・破・追」', () => {
    const b = reach(3);
    expect(b.seal().flatMap((e) => (e.type === 'summon' ? [e.id] : []))).toEqual(['lantern_child', 'general_red', 'tiger']);
    expect(b.over).toBe(true);
  });
});

it('BOSS 的話都標成必讀，童謠的字數提示不會被當成她說的', () => {
  for (const id of ['boss_chair', 'boss_lintou', 'boss_chen'] as const) {
    const b = new Battle(newHero(), id, mid);
    let events: ReturnType<Battle['act']> = [];
    while (b.phase === 1) { b.hero.hp = 40; events = b.act(attack); }
    const told = events.flatMap((e) => (e.type === 'say' && e.story ? [e.text] : []));
    expect(told).toEqual([...BOSSES[id]!.phase2, ...(b.round!.ask ? [b.round!.ask] : [])]);
    const wrong = b.act({ kind: 'guess', pick: b.round!.answer === 0 ? 1 : 0 })[0];
    expect(wrong).toMatchObject({ story: true });
    if (id === 'boss_chair') expect(wrong).toMatchObject({ voice: false });
  }
});

describe('陳守娘', () => {
  const hero = () => { const h = newHero(); gainExp(h, 79); h.hp = h.maxHp; h.sp = h.maxSp; return h; };
  const boss = (luck = 0.5) => new Battle(hero(), 'boss_chen', () => luck);
  const play = (b: Battle): Action => {
    const pick: Action = b.round ? { kind: 'guess', pick: b.round.answer }
        : b.hero.hp < 24 && b.hero.charms ? { kind: 'charm' }
          : b.covered ? summon('general_red') : b.intent === 'heavy' ? { kind: 'step' } : attack;
    return b.blocked(pick) ? attack : pick;
  };
  it('只打必要戰鬥的等級，運氣最差也能完成', () => {
    for (const luck of [0, 0.5, 1]) {
      const b = boss(luck);
      let turns = 0;
      while (!b.over && turns++ < 60) { if (b.phase === 3) b.seal(); else b.act(play(b)); }
      expect(b.qi, `運氣 ${luck}`).toBe(0);
      expect(turns).toBeLessThan(35);
    }
  });
  it('紅臉能打碎護煞', () => {
    const b = boss();
    b.act(attack);
    expect(b.covered).toBe(true);
    b.act(summon('general_red'));
    expect(b.covered).toBe(false);
  });
  it('總封陣六位依序到齊，每一位都有話對她說', () => {
    const b = boss();
    while (b.phase < 3) { b.hero.hp = 50; b.act(play(b)); }
    const came = b.seal().flatMap((e) => (e.type === 'summon' ? [e] : []));
    expect(new Set(came.map((e) => e.id)).size).toBe(6);
    expect(came.every((e) => e.line)).toBe(true);
    expect(b.over).toBe(true);
  });
  it('每題只有一個答案，答錯都有提示', () => {
    for (const round of BOSSES.boss_chen!.rounds) round.options.forEach((o, i) => expect(o.wrong.length > 0).toBe(i !== round.answer));
  });
});

describe('難度', () => {
  const at = (level: number) => { const h = newHero(); while (h.level < level) gainExp(h, 1); h.hp = h.maxHp; h.sp = h.maxSp; return h; };
  it('只按普攻、不看意圖也不用符，在首領面前撐不住', () => {
    for (const [id, level] of [['boss_chair', 2], ['boss_lintou', 3], ['boss_chen', 4]] as const) {
      const b = new Battle(at(level), id, mid);
      for (let i = 0; !b.over && b.phase < 3 && i < 60; i++) b.act(b.round ? { kind: 'guess', pick: b.round.answer } : attack);
      expect(b.hero.hp, id).toBeLessThan(b.hero.maxHp * 0.1);
    }
  });
  it('煞影跟著等級變強，但看懂意圖一樣打得贏', () => {
    expect(new Battle(at(6), 'ghost_hair', mid).maxQi).toBeGreaterThan(new Battle(at(1), 'ghost_hair', mid).maxQi);
    for (const id of ['ghost_food', 'ghost_hair', 'ghost_redcap', 'ghost_shroud'] as const) for (const level of [2, 4, 8]) {
      const b = new Battle(at(level), id, () => 0.5);
      for (let i = 0; !b.over && i < 60; i++) b.act(sensible(b));
      expect(b.qi, `${id} Lv${level}`).toBe(0);
    }
  });
});

describe('道具', () => {
  it('紅龜粿補一半體力，青草茶補靈力，用掉就少一個', () => {
    const h = newHero(), b = new Battle(h, 'ghost_food', mid);
    expect(b.blocked({ kind: 'item', id: 'cakes' })).toContain('沒有紅龜粿');
    h.cakes = 1; h.teas = 1;
    expect(b.blocked({ kind: 'item', id: 'cakes' })).toContain('滿的');
    h.hp = 5; h.sp = 0;
    expect(b.act({ kind: 'item', id: 'cakes' })).toContainEqual({ type: 'heal', stat: 'hp', amount: 20 });
    h.sp = 0;
    expect(b.act({ kind: 'item', id: 'teas' })).toContainEqual({ type: 'heal', stat: 'sp', amount: 8 });
    expect([h.cakes, h.teas]).toEqual([0, 0]);
  });
  it('打贏後回復兩成體力與靈力，不會超過上限', () => {
    const h = newHero();
    h.hp = 10; h.sp = 0;
    expect(catchBreath(h)).toEqual({ hp: 8, sp: 2 });
    h.hp = 38; h.sp = 11;
    expect(catchBreath(h)).toEqual({ hp: 2, sp: 1 });
    expect([h.hp, h.sp]).toEqual([40, 12]);
  });
  it('每種最多帶五個；升級時全部補滿', () => {
    const h = newHero(), p = newProgress();
    for (let i = 0; i < 5; i++) expect(pickUp(h, p, 'teas')).toEqual({ first: i === 0 });
    expect(pickUp(h, p, 'teas')).toBeNull();
    expect(known(p, 'teas')).toBe(true);
    h.hp = 1; h.sp = 0; gainExp(h, 12);
    expect([h.hp, h.sp]).toEqual([h.maxHp, h.maxSp]);
  });
  it('粽子體力靈力都補；燈籠照出隱身；筊杯看手氣', () => {
    const h = { ...newHero(), hp: 10, sp: 0, zongzi: 1, lamps: 1, blocks: 3 };
    expect(useItem(h, 'zongzi')).toEqual([{ stat: 'hp', amount: 12 }, { stat: 'sp', amount: 4 }]);
    h.hp = 40;
    const b = new Battle(h, 'ghost_shroud', mid);
    b.hidden = true;
    b.act({ kind: 'item', id: 'lamps' });
    expect(b.exposed).toBe(true);
    for (const [roll, sp] of [[0.2, 12], [0.6, 4], [0.9, 0]]) {
      h.sp = 0; h.hp = 40;
      const gain = new Battle(h, 'paper', () => roll).act({ kind: 'item', id: 'blocks' }).flatMap((e) => (e.type === 'heal' ? [e.amount] : []));
      expect(gain).toEqual(sp ? [sp] : []);
    }
  });
  it('老物件只算一次，找齊有獎勵，而且每一件地圖上都有', () => {
    const h = newHero(), p = newProgress(), placed = Object.values(MAPS).flatMap((m) => (m.items ?? []).map((i) => i.id));
    const rest = RELIC_IDS.filter((id) => !CARRIED.includes(id));
    expect(known(p, 'amulet')).toBe(false);
    p.stage = 'look';
    expect(known(p, 'amulet')).toBe(true);
    for (const id of rest) expect(placed.filter((x) => x === id), id).toHaveLength(1);
    expect(rest.map((id) => collect(h, p, id).complete)).toEqual([false, false, false, false, false, true]);
    expect([h.maxHp, h.maxSp]).toEqual([52, 15]);
    collect(h, p, 'lion');
    expect(h.maxHp).toBe(52);
  });
});

describe('紙人教學', () => {
  it('每一課只能用指定的招式，照著做一定學完四招和道具，而且打得贏', () => {
    for (const roll of [0, 0.5, 0.999]) {
      const h = newHero(), charms = h.charms, b = new Battle(h, 'paper', () => roll, true);
      const all: Action[] = [...(['attack', 'step', 'guard', 'focus'] as const).map((kind) => ({ kind })), { kind: 'item', id: 'charms' }, { kind: 'flee' }];
      const used: string[] = [];
      while (!b.over) {
        const open = all.filter((a) => !b.blocked(a));
        expect(open).toHaveLength(1);
        const hp = h.hp, act = open[0];
        used.push(act.kind);
        b.act(act);
        if (act.kind === 'guard' || act.kind === 'step') expect(h.hp).toBe(hp);
      }
      expect(used).toEqual(['attack', 'item', 'guard', 'step', 'focus', 'attack']);
      expect([b.qi, h.charms]).toEqual([0, charms]);
    }
  });
});
