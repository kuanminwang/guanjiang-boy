import { tr } from './i18n';
import night2 from './data/night2.json';
import { restore, save, state } from './state';
import { onClue } from './story';
import { ask, meet, say, to, type World } from './storyKit';
import type { Line } from './systems/dialogue';
import type { MapId } from './systems/save';
import { LETTERS, addClue, atLeast, mark, type Stage } from './systems/story';

/** 第二夜：林投姐 */
export function depart(w: World): void {
  const p = state.progress;
  state.hero.charms = Math.max(state.hero.charms, 3);
  w.talk(night2.ready, (choice) => {
    if (choice !== 0) { w.checkpoint(); return; }
    p.stage = 'n2_path';
    p.steps = [];
    restore();
    w.travel('coast', null, 'night2');
  }, night2.readyChoices);
}

export function onEnter(w: World, map: MapId): void {
  const p = state.progress;
  if (map === 'coast' && p.stage === 'n2_path' && !p.flags.includes('coast')) {
    const at = night2.enter.findIndex((l) => l.who === 'tiger');
    w.talk(night2.enter.slice(0, at), () => w.arrive('tiger', () => w.talk(night2.enter.slice(at), () => { mark(p, 'coast'); w.checkpoint(); w.guide('tiger'); })));
  } else if (map === 'coast' && p.stage === 'n2_path') w.guide('tiger');
  else if (map === 'grove' && p.stage === 'n2_grove' && mark(p, 'grove')) w.talk(night2.grove, () => w.checkpoint());
  else if (map === 'grove' && p.stage === 'n2_dawn') {
    meet(w, 'judge', [...night2.dawn, ...night2.verdict], () => w.talk(night2.next, () => { p.stage = 'n3_ready'; state.settled = []; restore(); w.travel('courtyard', null, 'night2_end'); }));
  }
}

export function canLeave(w: World): boolean {
  if (atLeast(state.progress, 'n2_grove')) return true;
  w.talk(night2.groveLocked);
  return false;
}

export function onTrail(w: World): void {
  addClue(state.progress, 'cloth');
  w.talk(night2.trail, () => w.depart(() => w.checkpoint()));
}

export function followUp(stage: Stage): Line[] {
  if (stage === 'n2_grove') return night2.asked;
  if (stage === 'n2_letters') return night2.found;
  return [];
}

/** 處理第二夜的互動；不是這一夜的對象就回傳 false */
export function onTalk(w: World, name: string): boolean {
  const p = state.progress;
  if (name === 'friend_yard') depart(w);
  else if (name === 'friend_coast') w.talk(p.stage === 'n2_path' || p.stage === 'n2_ask' ? night2.friend[p.stage] : night2.friend.later);
  else if (name === 'boatman') w.talk(atLeast(p, 'n2_grove') ? night2.boatmanAgain : night2.boatman);
  else if (name === 'auntie' || name === 'vendor') askVillager(w, name);
  else if (name.startsWith('letter_')) pickLetter(w, name);
  else if (name === 'table') table(w);
  else if (name === 'boss_lintou') w.talk(night2.boss, () => w.battle('boss_lintou'));
  else return false;
  return true;
}

function askVillager(w: World, who: 'auntie' | 'vendor'): void {
  const p = state.progress;
  if (p.flags.includes(who)) { w.talk(who === 'auntie' && !p.clues.includes('ledger') ? night2.auntie : night2[`${who}Again`]); return; }
  w.talk(night2[who], () => {
    if (p.stage === 'n2_ask') mark(p, who);
    if (p.flags.includes('auntie') && p.flags.includes('vendor') && !p.clues.includes('rumour')) onClue(w, 'rumour');
    else w.checkpoint();
  });
}

function pickLetter(w: World, key: string): void {
  const p = state.progress, { month, day, text } = LETTERS[Number(key.slice(-1)) - 1];
  mark(p, key);
  const count = LETTERS.filter((_, i) => p.flags.includes(`letter_${i + 1}`)).length;
  const lines = [say('narrator', tr('找到一封信（{0}／{1}）：{2}・{3}', count, LETTERS.length, month, day)), say('boy', `「${text}」`)];
  w.talk(lines, () => { if (count === LETTERS.length) onClue(w, 'letters'); else w.checkpoint(); });
}

function table(w: World): void {
  const p = state.progress;
  if (p.stage === 'n2_grove') w.talk(night2.tableEarly);
  else if (p.stage === 'n2_think') think(w);
  else w.puzzle('letters', (solved) => {
    if (!solved) return;
    p.stage = 'n2_think';
    w.checkpoint();
    w.talk(night2.solved, () => think(w));
  });
}

function think(w: World): void {
  w.arrive('general_red', () => ask(w, night2.think, night2.thinkChoices, night2.thinkAnswer, (i) => night2.thinkWrong[i], () => w.talk(night2.thinkRight, () => w.depart(to(w, 'n2_boss')))));
}

export function onBoss(w: World, won: boolean): void {
  if (!won) { state.hero.charms = Math.max(state.hero.charms, 2); w.checkpoint(); w.talk(night2.bossLost); return; }
  state.progress.stage = 'n2_dawn';
  save();
  w.muster('boss_lintou', () => meet(w, 'judge', [...night2.muster, ...night2.read], () => w.farewell('boss_lintou', () => w.travel('grove', { x: 520, y: 200 }))));
}
