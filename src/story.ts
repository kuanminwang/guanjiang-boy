import { tr } from './i18n';
import dialogues from './data/dialogues.json';
import night1 from './data/night1.json';
import prologue from './data/prologue.json';
import { knock, sfx } from './sound';
import { restore, save, state } from './state';
import type { EnemyId, SkillId } from './systems/battle';
import * as night2 from './story2';
import * as night3 from './story3';
import { ask, join, meet, say, to, type World } from './storyKit';
import type { Line } from './systems/dialogue';
import type { MapId } from './systems/save';
import { CLUES, addClue, atLeast, mark, tryAdvance, type ClueId, type Stage } from './systems/story';

/** 進入地圖時的劇情 */
export function onEnter(w: World, map: MapId): void {
  const p = state.progress;
  if (p.stage === 'arrive' && mark(p, 'intro')) w.talk(prologue.intro);
  else if (map === 'village' && p.stage === 'n1_rhyme' && mark(p, 'village')) w.talk(night1.enter, () => w.depart(() => w.checkpoint()));
  else if (map === 'village' && p.stage === 'n1_dawn') {
    meet(w, 'judge', [...night1.dawn, ...night1.verdict], () => { p.stage = 'n2_ready'; state.settled = []; restore(); w.travel('courtyard', null, 'night1_end'); });
  } else if (map === 'school' && p.stage === 'n1_school' && !p.flags.includes('blue')) {
    meet(w, 'general_blue', night1.school, () => { mark(p, 'blue'); w.checkpoint(); });
  } else if (atLeast(p, 'n3_ready')) night3.onEnter(w, map);
  else night2.onEnter(w, map);
}

/** 一路陪著走過來的官將，進地圖時就站在主角身邊 */
export function escort(map: MapId): SkillId | null {
  const p = state.progress;
  return map === 'village' && p.stage === 'n1_rhyme' && !p.flags.includes('village') ? 'lantern_child' : null;
}

/** 出口是否放行；不放行時顯示原因 */
export function canLeave(w: World, target: MapId): boolean {
  if (target === 'house' || target === 'court') return night3.canLeave(w, target);
  if (target === 'grove') return night2.canLeave(w);
  if (target !== 'school' || atLeast(state.progress, 'n1_school')) return true;
  w.talk(night1.schoolLocked);
  return false;
}

export function onSteps(w: World): void {
  if (state.progress.stage === 'n2_ask') night2.onTrail(w);
}

export function onClue(w: World, id: ClueId): void {
  const p = state.progress;
  addClue(p, id);
  const advanced = tryAdvance(p);
  const lines = [say('narrator', tr('發現線索：{0}', CLUES[id].name)), say('boy', CLUES[id].text)];
  if (advanced) lines.push(...followUp(p.stage));
  const done = () => { w.checkpoint(); if (id === 'lyrics') askChair(w); };
  if (advanced && p.stage === 'n1_ask') meet(w, 'lantern_child', lines, done); else w.talk(lines, done);
}

/** 線索剛好找齊時接著說的話 */
function followUp(stage: Stage): Line[] {
  if (stage === 'judge') return prologue.looked;
  if (stage === 'n1_ask') return night1.note;
  if (stage === 'n1_school') return night1.asked;
  if (stage === 'n1_chairs') return night1.found;
  return [...night2.followUp(stage), ...night3.followUp(stage)];
}

export function onTalk(w: World, name: string): void {
  const p = state.progress;
  if (name === 'tea') { drinkTea(w); return; }
  if (name === 'master') { talkToMaster(w); return; }
  if (night2.onTalk(w, name) || night3.onTalk(w, name)) return;
  if (name === 'paper') { w.battle('paper'); return; }
  if (name === 'granny' || name === 'keeper') { askVillager(w, name); return; }
  if (name === 'kid_a' || name === 'kid_b' || name === 'song_chair') {
    if (p.stage === 'n1_rhyme') w.talk(night1.rhyme, to(w, 'n1_note'));
    else if (name === 'song_chair' && atLeast(p, 'n1_dawn')) w.talk(night1.chairAfter);
    else if (name === 'song_chair') askChair(w);
    return;
  }
  if (name.startsWith('chair_')) { inspectChair(w, name); return; }
  if (name.startsWith('mover_')) { w.talk([say('boy', tr('抓到你了……咦？椅腳在發抖。'))]); return; }
  if (name === 'board') { board(w); return; }
  if (name === 'boss_chair') { w.talk(night1.boss, () => w.battle('boss_chair')); return; }
  const lines = dialogues[name as keyof typeof dialogues];
  if (lines) w.talk(lines);
}

/** 陪她說話：是就敲一下，不是就不動；問過的不再列出 */
function askChair(w: World, lines: Line[] = night1.hold, left = night1.questions): void {
  w.talk(lines, (choice = left.length) => {
    const asked = left[choice];
    if (!asked) { w.talk(night1.letGo, () => w.checkpoint()); return; }
    if (asked.yes) knock();
    askChair(w, asked.answer, left.filter((q) => q !== asked));
  }, [...left.map((q) => q.ask), night1.askDone]);
}

function askVillager(w: World, who: 'granny' | 'keeper'): void {
  const p = state.progress;
  if (p.flags.includes(who)) { w.talk(who === 'granny' ? night1.grannyAgain : night1.keeperAgain); return; }
  w.talk(night1[who], () => {
    mark(p, who);
    if (p.flags.includes('granny') && p.flags.includes('keeper')) onClue(w, 'hearsay');
    else w.checkpoint();
  });
}

function inspectChair(w: World, key: string): void {
  const p = state.progress, n = Number(key.slice(-1));
  const seen = say('boy', tr('椅背上刻了 {0} 道痕。', n));
  mark(p, key);
  const all = [3, 4, 5, 6].every((i) => p.flags.includes(`chair_${i}`));
  if (all && !p.clues.includes('notches')) w.talk([seen], () => onClue(w, 'notches'));
  else w.talk([seen], () => w.checkpoint());
}

function board(w: World): void {
  const p = state.progress;
  if (p.stage === 'n1_school') w.talk(night1.boardEarly);
  else if (p.stage === 'n1_think') think(w);
  else w.puzzle('chairs', (solved) => {
    if (!solved) return;
    p.stage = 'n1_think';
    w.checkpoint();
    w.talk(night1.solved, () => think(w));
  });
}

function think(w: World): void {
  // 判官先現身，再開口問
  w.arrive('judge', () => ask(w, night1.think, night1.thinkChoices, night1.thinkAnswer, (i) => night1.thinkWrong[i], () => w.talk(night1.thinkRight, () => w.depart(to(w, 'n1_boss')))));
}

/** 路邊的奉茶：體力和靈力補滿，不限次數 */
function drinkTea(w: World): void {
  const full = state.hero.hp === state.hero.maxHp && state.hero.sp === state.hero.maxSp;
  const lines = mark(state.progress, 'tea') ? [...dialogues.tea_first] : [];
  if (!full || lines.length) lines.push(...dialogues.tea);
  else lines.push(...dialogues.tea_full);
  restore();
  sfx('heal');
  w.talk(lines, () => w.checkpoint());
}

function talkToMaster(w: World): void {
  const p = state.progress;
  switch (p.stage) {
    case 'arrive': w.talk(prologue.arrive, () => { to(w, 'look')(); w.found('amulet', [tr('貼身帶著，陪你走過每一夜。')]); }); break;
    case 'look': case 'fight': w.talk(prologue.remind[p.stage]); break;
    case 'judge': ask(w, prologue.judge, prologue.judgeChoices, prologue.judgeAnswer, () => prologue.judgeWrong, () => w.talk(prologue.judgeRight, to(w, 'fight'))); break;
    case 'report': join(w, 'lantern_child', prologue.report, () => { p.stage = 'n1_rhyme'; restore(); w.travel('village', null, 'night1'); }); break;
    case 'n2_ready': night2.depart(w); break;
    case 'n3_ready': night3.depart(w); break;
    default: state.hero.charms = Math.max(state.hero.charms, 3); restore(); w.talk(dialogues.master, () => w.checkpoint());
  }
}

/** 對戰結束後的劇情；一般戰鬥只存檔 */
export function onBattle(w: World, enemy: EnemyId, won: boolean): void {
  const p = state.progress;
  if (won && enemy === 'paper' && p.stage === 'fight') p.stage = 'report';
  if (enemy === 'boss_lintou') { night2.onBoss(w, won); return; }
  if (enemy === 'boss_chen') { night3.onBoss(w, won); return; }
  if (enemy !== 'boss_chair') { w.checkpoint(); return; }
  if (!won) { state.hero.charms = Math.max(state.hero.charms, 2); w.checkpoint(); w.talk(night1.bossLost); return; }
  p.stage = 'n1_dawn';
  save();
  w.muster('boss_chair', () => w.talk([...night1.muster, ...night1.named], () => {
    // 兩下敲擊，剛好補上歌裡空著的兩拍，就是她的名字
    knock();
    window.setTimeout(() => knock(), 620);
    w.talk(night1.heard, () => w.farewell('boss_chair', () => w.travel('village', { x: 320, y: 356 })));
  }));
}
