import { tr } from '../i18n';
import enemies from '../data/enemies.json';
import { gainExp } from './battle';
import { collect } from './items';
import { newGame, type GameState, type MapId } from './save';
import { CLUES, LETTERS, NEIGHBORS, NOTCHES, atLeast, type ClueId, type Stage } from './story';

interface Checkpoint { label: string; stage: Stage; map: MapId; pos?: { x: number; y: number } }

/** 測試選關的起點 */
export const CHECKPOINTS: Checkpoint[] = [
  { label: tr('序章：走進廟埕'), stage: 'arrive', map: 'courtyard' },
  { label: tr('序章：紙人對戰'), stage: 'fight', map: 'courtyard', pos: { x: 330, y: 220 } },
  { label: tr('第一夜：開頭'), stage: 'n1_rhyme', map: 'village' },
  { label: tr('第一夜：向村民打聽'), stage: 'n1_ask', map: 'village' },
  { label: tr('第一夜：進入舊學堂'), stage: 'n1_school', map: 'school' },
  { label: tr('第一夜：排竹椅'), stage: 'n1_chairs', map: 'school', pos: { x: 136, y: 86 } },
  { label: tr('第一夜：BOSS 椅仔姑'), stage: 'n1_boss', map: 'school', pos: { x: 136, y: 110 } },
  { label: tr('第一夜：清晨結尾'), stage: 'n1_dawn', map: 'village', pos: { x: 320, y: 356 } },
  { label: tr('第二夜：出發前'), stage: 'n2_ready', map: 'courtyard' },
  { label: tr('第二夜：海邊的腳印'), stage: 'n2_path', map: 'coast' },
  { label: tr('第二夜：向村民打聽'), stage: 'n2_ask', map: 'coast' },
  { label: tr('第二夜：林投樹徑'), stage: 'n2_grove', map: 'grove' },
  { label: tr('第二夜：排信'), stage: 'n2_letters', map: 'grove', pos: { x: 430, y: 172 } },
  { label: tr('第二夜：BOSS 林投姐'), stage: 'n2_boss', map: 'grove', pos: { x: 520, y: 182 } },
  { label: tr('第二夜：清晨結尾'), stage: 'n2_dawn', map: 'grove', pos: { x: 520, y: 196 } },
  { label: tr('第三夜：出發前'), stage: 'n3_ready', map: 'courtyard' },
  { label: tr('第三夜：向街坊打聽'), stage: 'n3_ask', map: 'alley' },
  { label: tr('第三夜：進入舊宅'), stage: 'n3_house', map: 'house' },
  { label: tr('第三夜：公堂舊址'), stage: 'n3_court', map: 'court' },
  { label: tr('第三夜：推翻假話'), stage: 'n3_case', map: 'court', pos: { x: 208, y: 132 } },
  { label: tr('第三夜：BOSS 陳守娘'), stage: 'n3_boss', map: 'house', pos: { x: 136, y: 130 } },
  { label: tr('第三夜：清晨結尾'), stage: 'n3_dawn', map: 'alley', pos: { x: 320, y: 270 } },
  { label: tr('全作結局'), stage: 'n3_end', map: 'courtyard' },
  { label: tr('全作完成後：練功'), stage: 'free', map: 'courtyard' },
];

/** 組出「正常玩到這裡」會有的線索與旗標；等級取只打必要戰鬥時的最低值 */
export function stateAt({ stage, map, pos }: Checkpoint, name: string): GameState {
  const g = newGame(), p = g.progress;
  p.stage = stage;
  if (atLeast(p, 'n1_rhyme')) { for (const id of ['cakes', 'zongzi', 'teas', 'blocks', 'lamps'] as const) { g.hero[id] = 2; p.flags.push(`found:${id}`); } }
  const past = (s: Stage) => stage !== s && atLeast(p, s);
  if (past('arrive')) p.flags.push('intro');
  if (past('n1_rhyme')) p.flags.push('village');
  if (past('n1_ask')) p.flags.push('granny', 'keeper');
  if (past('n1_school')) p.flags.push('blue', ...NOTCHES.map((n) => `chair_${n}`));
  p.clues = (Object.keys(CLUES) as ClueId[]).filter((id) => past(CLUES[id].stage));
  if (past('n2_path')) p.flags.push('coast');
  if (past('n2_grove')) p.flags.push('grove', 'auntie', 'vendor', ...LETTERS.map((_, i) => `letter_${i + 1}`));
  if (past('n3_ask')) p.flags.push('alley', ...NEIGHBORS);
  if (past('n3_house')) p.flags.push('house');
  if (past('n3_court')) p.flags.push('court');
  if (past('n1_boss')) p.flags.push('won:ghost_shroud', 'won:ghost_food', 'won:ghost_hair');
  if (past('n3_boss')) p.flags.push('won:ghost_redcap');
  if (past('fight')) gainExp(g.hero, enemies.paper.exp);
  if (past('n1_boss')) gainExp(g.hero, enemies.boss_chair.exp);
  if (past('n2_boss')) gainExp(g.hero, enemies.boss_lintou.exp);
  if (past('n3_boss')) gainExp(g.hero, enemies.boss_chen.exp);
  // 走過的地方，老物件都撿到了
  for (const [id, after] of [['sticks', 'arrive'], ['stool', 'arrive'], ['chair', 'n1_ask'], ['steamer', 'n2_ask'], ['censer', 'n3_ask'], ['lion', 'n3_court']] as const) if (past(after)) collect(g.hero, p, id);
  g.hero.hp = g.hero.maxHp;
  g.hero.sp = g.hero.maxSp;
  return { ...g, name, map, pos: pos ? { ...pos } : null };
}
