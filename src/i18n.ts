import { josa } from './systems/josa';

/** 遊戲原文是中文；其他語言各有一份「中文 → 譯文」的對照表，沒有對到的句子照樣顯示中文 */
export const LANGS = { zh: '中文', en: 'English', de: 'Deutsch', vi: 'Tiếng Việt', ja: '日本語', ko: '한국어' } as const;
export type Lang = keyof typeof LANGS;
export const LANG_IDS = Object.keys(LANGS) as Lang[];
export const HTML_LANG: Record<Lang, string> = { zh: 'zh-Hant', en: 'en', de: 'de', vi: 'vi', ja: 'ja', ko: 'ko' };

const PREF = 'guanjiang-boy-lang';
const isLang = (v: unknown): v is Lang => typeof v === 'string' && v in LANGS;

/** 依裝置的語言順序，選第一個有支援的；都沒有就用英文 */
export const detectLang = (preferred: readonly string[]): Lang => preferred.map((l) => l.toLowerCase().split(/[-_]/)[0]).find(isLang) ?? 'en';

let current: Lang = 'zh';
let table: Record<string, string> = {};
export const lang = (): Lang => current;
/** 以空格分開單字的語言；中文與日文每個字都能換行 */
export const spaced = (): boolean => current !== 'zh' && current !== 'ja';
/** 對戰訊息每秒讀幾個字，用來決定停留多久：拼音文字一句話的字母多，讀得快 */
export const readingSpeed = (): number => (current === 'zh' || current === 'ja' ? 32 : current === 'ko' ? 40 : 64);

/** 翻譯一句話；{0}、{1} 依序換成後面的值 */
export function tr(source: string, ...values: unknown[]): string {
  const text = table[source] ?? source;
  if (!values.length) return text;
  const filled = text.replace(/\{(\d+)\}/g, (all, i: string) => (Number(i) < values.length ? String(values[Number(i)]) : all));
  return current === 'ko' ? josa(filled) : filled;
}

const HALF: Record<string, string> = { '，': ', ', '：': ': ', '？': '?', '「': '“', '」': '”', '【': ' [', '】': ']', '　': '  ', '／': '/', '・': ' · ' };
/** 程式裡拼接用的全形標點，在以空格分詞的語言換成半形 */
export const punct = (s: string): string => (spaced() ? s.replace(/[，：？「」【】　／・]/g, (c) => (current === 'de' && c === '「' ? '„' : current === 'de' && c === '」' ? '“' : HALF[c])) : s);
/** 整句是角色說的話 */
export const isSpoken = (s: string): boolean => /^[「“„"]/.test(s);

/** 把資料檔裡的文字就地換成譯文 */
export function localize(data: unknown, dict: Record<string, string>): void {
  if (!data || typeof data !== 'object') return;
  const box = data as Record<string, unknown>;
  for (const [k, v] of Object.entries(box)) if (typeof v === 'string') box[k] = dict[v] ?? v; else localize(v, dict);
}

export function setTable(language: Lang, dict: Record<string, string>): void { current = language; table = dict; }

/** 玩家選過的語言優先，否則跟著裝置 */
function chosen(): Lang {
  try { const saved = window.localStorage.getItem(PREF); if (isLang(saved)) return saved; } catch { /* 跟著裝置 */ }
  return detectLang(navigator.languages ?? [navigator.language]);
}

/** 必須在載入其他遊戲程式之前完成：許多文字在載入時就會讀取 */
export async function initLang(): Promise<void> {
  const want = chosen();
  document.documentElement.lang = HTML_LANG[want];
  if (want === 'zh') return;
  const tables = import.meta.glob<Record<string, string>>('./locales/*.json', { import: 'default' });
  const dict = await tables[`./locales/${want}.json`]();
  setTable(want, dict);
  // 中文字型的引號是全形，拼音文字要用自己的字型
  if (want === 'en' || want === 'de' || want === 'vi') await import('@fontsource/noto-sans/500.css');
  if (want === 'ja') await import('@fontsource/noto-sans-jp/500.css');
  if (want === 'ko') await import('@fontsource/noto-sans-kr/500.css');
  for (const data of Object.values(import.meta.glob('./data/*.json', { eager: true, import: 'default' }))) localize(data, dict);
  document.title = tr('官將少年：夜行鎮煞');
  document.querySelector('#turn div')!.textContent = tr('請把手機轉成橫的\n這樣才看得清楚');
}

const RESUME = 'guanjiang-boy-resume';
type Place = 'welcome' | 'title' | 'world';
/** 換語言要重新載入，載入後直接回到剛才的地方：封面，或存檔的進度 */
export function changeLang(next: Lang, place: Place): void {
  try {
    window.localStorage.setItem(PREF, next);
    window.sessionStorage.setItem(RESUME, place);
  } catch { /* 不能儲存時，重新載入後會跟著裝置 */ }
  window.location.reload();
}
export function takeResume(): Place | null {
  try { const place = window.sessionStorage.getItem(RESUME) as Place | null; window.sessionStorage.removeItem(RESUME); return place; } catch { return null; }
}
