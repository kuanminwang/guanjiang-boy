import night3 from './data/night3.json';
import { restore, save, state } from './state';
import { onClue } from './story';
import { meet, to, type World } from './storyKit';
import type { Line } from './systems/dialogue';
import type { MapId } from './systems/save';
import { NEIGHBORS, atLeast, mark, type Neighbor, type Stage } from './systems/story';

/** 第三夜：陳守娘，與全作結局 */
export function depart(w: World): void {
  state.hero.charms = Math.max(state.hero.charms, 3);
  w.talk(night3.ready, (choice) => {
    if (choice !== 0) { w.checkpoint(); return; }
    state.progress.stage = 'n3_ask';
    restore();
    w.travel('alley', null, 'night3');
  }, night3.readyChoices);
}

export function onEnter(w: World, map: MapId): void {
  const p = state.progress;
  if (map === 'alley' && p.stage === 'n3_ask' && mark(p, 'alley')) w.talk(night3.enter, () => w.checkpoint());
  else if (map === 'house' && p.stage === 'n3_house' && !p.flags.includes('house')) breakIn(w);
  else if (map === 'court' && p.stage === 'n3_court' && mark(p, 'court')) meet(w, 'judge', night3.court, () => w.checkpoint());
  else if (map === 'alley' && p.stage === 'n3_dawn') {
    // 送進節孝祠之後，回到巷子裡，演她後來點燈的故事
    if (p.flags.includes('enshrined')) w.talk(night3.after, () => { p.stage = 'n3_end'; state.settled = []; restore(); w.travel('courtyard', null, 'night3_end'); });
    else w.talk(night3.dawn, () => w.street(() => w.talk(night3.escort, () => w.travel('hall', null))));
  } else if (map === 'hall' && p.stage === 'n3_dawn') {
    w.shrine('enter', () => w.talk(night3.hall, () =>
      w.shrine('place', () => w.talk(night3.placed, () =>
        w.shrine('worship', () => w.talk([...night3.worship, ...night3.verdict], () => { mark(p, 'enshrined'); w.travel('alley', { x: 320, y: 270 }); }))))));
  } else if (map === 'courtyard' && p.stage === 'n3_end') {
    w.talk(night3.epilogue, () => { p.stage = 'free'; w.travel('courtyard', null, 'ending'); });
  }
}

/** 紅帽擋住內房，損將軍破門，並回應召請 */
function breakIn(w: World): void {
  w.gate('block', () => w.talk(night3.gateBlock, () =>
    w.gate('arrive', () => w.talk(night3.gateArrive, () =>
      w.gate('strike', () => w.talk(night3.gateOpen, () =>
        w.gate('leave', () => { mark(state.progress, 'house'); w.checkpoint(); })))))));
}

export function canLeave(w: World, target: 'house' | 'court'): boolean {
  if (atLeast(state.progress, target === 'house' ? 'n3_house' : 'n3_court')) return true;
  w.talk(target === 'house' || !atLeast(state.progress, 'n3_house') ? night3.houseLocked : night3.courtLocked);
  return false;
}

export function followUp(stage: Stage): Line[] {
  if (stage === 'n3_house') return night3.asked;
  if (stage === 'n3_court') return night3.searched;
  if (stage === 'n3_case') return night3.collected;
  return [];
}

/** 處理第三夜的互動；不是這一夜的對象就回傳 false */
export function onTalk(w: World, name: string): boolean {
  if ((NEIGHBORS as readonly string[]).includes(name)) askNeighbor(w, name as Neighbor);
  else if (name === 'bench') bench(w);
  else if (name === 'boss_chen') w.talk(night3.boss, () => w.battle('boss_chen'));
  else return false;
  return true;
}

function askNeighbor(w: World, who: Neighbor): void {
  const p = state.progress;
  if (p.flags.includes(who)) { w.talk(night3[`${who}Again`]); return; }
  w.talk(night3[who], () => {
    mark(p, who);
    // 四位都問過，才整理出「話本」這條傳聞
    if (NEIGHBORS.every((n) => p.flags.includes(n))) onClue(w, 'script');
    else w.checkpoint();
  });
}

function bench(w: World): void {
  if (state.progress.stage === 'n3_court') { w.talk(night3.benchEarly); return; }
  w.puzzle('case', (solved) => { if (solved) meet(w, 'judge', night3.solved, to(w, 'n3_boss')); });
}

export function onBoss(w: World, won: boolean): void {
  if (!won) { state.hero.charms = Math.max(state.hero.charms, 2); w.checkpoint(); w.talk(night3.bossLost); return; }
  state.progress.stage = 'n3_dawn';
  save();
  w.muster('boss_chen', () => w.talk([...night3.muster, ...night3.named], () => w.farewell('boss_chen', () => w.travel('alley', { x: 320, y: 270 }))));
}
