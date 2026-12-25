import { tr } from '../i18n';
import clues from '../data/clues.json';

/** 全作進度，依序前進。n1_、n2_、n3_ 為第一到三夜；free 為全作結束後的練功狀態。 */
export const STAGES = [
  'arrive', 'look', 'judge', 'fight', 'report',
  'n1_rhyme', 'n1_note', 'n1_ask', 'n1_school', 'n1_chairs', 'n1_think', 'n1_boss', 'n1_dawn',
  'n2_ready', 'n2_path', 'n2_ask', 'n2_grove', 'n2_letters', 'n2_think', 'n2_boss', 'n2_dawn',
  'n3_ready', 'n3_ask', 'n3_house', 'n3_court', 'n3_case', 'n3_boss', 'n3_dawn', 'n3_end',
  'free',
] as const;
export type Stage = (typeof STAGES)[number];
export type ClueId = keyof typeof clues;
export interface ClueDef { name: string; place: string; text: string; fact: boolean; judged: Stage; stage: Stage; /** 有 map 才會擺在地圖上 */ map?: string; x?: number; y?: number }
export const CLUES = clues as Record<ClueId, ClueDef>;

/** 要踏過的腳印；ordered 表示一次只出現下一個 */
export const TRAILS: Partial<Record<Stage, { map: string; image: string; points: { x: number; y: number }[]; ordered: boolean; next: Stage }>> = {
  n2_path: { map: 'coast', image: 'prints', points: [{ x: 320, y: 230 }, { x: 250, y: 290 }, { x: 330, y: 350 }, { x: 400, y: 394 }], ordered: true, next: 'n2_ask' },
};
/** 椅背刻痕，由童謠第一句到第四句 */
export const NOTCHES = [3, 4, 5, 6];

/** 第三夜要打聽的四位街坊 */
export const NEIGHBORS = ['teaman', 'neighbor', 'watchman', 'teller'] as const;
export type Neighbor = (typeof NEIGHBORS)[number];

export interface Progress { stage: Stage; clues: ClueId[]; steps: number[]; flags: string[] }

export const newProgress = (): Progress => ({ stage: 'arrive', clues: [], steps: [], flags: [] });
const order = (s: Stage): number => STAGES.indexOf(s);
export const atLeast = (p: Progress, stage: Stage): boolean => order(p.stage) >= order(stage);
export const within = (p: Progress, from?: Stage, until?: Stage): boolean =>
  (!from || atLeast(p, from)) && (!until || order(p.stage) <= order(until));

/** 記下一個旗標；已經有就回傳 false */
export function mark(p: Progress, flag: string): boolean {
  if (p.flags.includes(flag)) return false;
  p.flags.push(flag);
  return true;
}

/** 踏上腳印；全部踏過就進入下一階段。回傳是否剛好完成 */
export function takeStep(p: Progress, index: number): boolean {
  const trail = TRAILS[p.stage];
  if (!trail || p.steps.includes(index) || (trail.ordered && index !== p.steps.length)) return false;
  p.steps.push(index);
  if (p.steps.length < trail.points.length) return false;
  p.stage = trail.next;
  p.steps = [];
  return true;
}

/** 目前地圖上看得到、還沒撿的線索 */
export function visibleClues(p: Progress, map: string): ClueId[] {
  return (Object.keys(CLUES) as ClueId[]).filter((id) => CLUES[id].map === map && CLUES[id].stage === p.stage && !p.clues.includes(id));
}

export function addClue(p: Progress, id: ClueId): void {
  if (!p.clues.includes(id)) p.clues.push(id);
}

const has = (p: Progress, ...ids: ClueId[]): boolean => ids.every((id) => p.clues.includes(id));

/** 條件湊齊時自動前進一階段，回傳是否前進。序章「學看」、第一夜「打聽」與「學堂」共用 */
export function tryAdvance(p: Progress): boolean {
  const next: Stage | null = p.stage === 'look' && has(p, 'oil', 'prints', 'note') ? 'judge'
    : p.stage === 'n1_note' && has(p, 'lyrics') ? 'n1_ask'
      : p.stage === 'n1_ask' && has(p, 'register', 'hearsay') ? 'n1_school'
        : p.stage === 'n1_school' && has(p, 'notches', 'mat') ? 'n1_chairs'
          : p.stage === 'n2_ask' && has(p, 'ledger', 'rumour') ? 'n2_grove'
            : p.stage === 'n2_grove' && has(p, 'letters') ? 'n2_letters'
              : p.stage === 'n3_ask' && has(p, 'script') && NEIGHBORS.every((n) => p.flags.includes(n)) ? 'n3_house'
                : p.stage === 'n3_house' && has(p, 'silver', 'bolt') ? 'n3_court'
                  : p.stage === 'n3_court' && has(p, 'petition', 'stones') ? 'n3_case'
                    : null;
  if (!next) return false;
  p.stage = next;
  return true;
}

/** 「她的故事」：查到對應的線索、問過對應的人或走到那個階段，才會知道那一段 */
export interface StoryPart { need: string; text: string }
export function tellStory(p: Progress, parts: StoryPart[]): { known: number; text: string } {
  const learned = ({ need }: StoryPart) => p.flags.includes(need) || (p.clues as string[]).includes(need) || ((STAGES as readonly string[]).includes(need) && atLeast(p, need as Stage));
  return { known: parts.filter(learned).length, text: parts.map((x) => (learned(x) ? x.text : '？？？')).join('\n') };
}

/** 四封信，依節日先後排列 */
export const LETTERS = [
  { month: tr('正月'), day: tr('元宵'), text: tr('他留下的錢、賣房子的錢，都交給你了。你說端午前加倍還我。') },
  { month: tr('五月'), day: tr('端午'), text: tr('端午到了。米缸空了，先還我一點，好嗎？') },
  { month: tr('八月'), day: tr('中秋'), text: tr('那筆錢，是他拿命換來的，要養大三個孩子的。') },
  { month: tr('十一月'), day: tr('冬至'), text: tr('家裡什麼都沒有了。你到底在哪裡？') },
];

export const chairsInOrder = (chairs: number[]): boolean => chairs.length === NOTCHES.length && chairs.every((n, i) => n === NOTCHES[i]);
