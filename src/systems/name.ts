import { lang, tr } from '../i18n';
import { josa } from './josa';
export const DEFAULT_NAME = tr('小男孩');
export const MAX_NAME = 6;

const WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Extended_Pictographic}]/u;
/** 去掉控制字元與大括號；只保留拼音文字單字之間的空格 */
const tidy = (raw: string): string => raw.normalize('NFC').replace(/[\t\r\n]/g, ' ').replace(/[\p{C}{}[\]]/gu, '').replace(/\s+/g, ' ').trim().replace(/(?<!\p{Script=Latin}) | (?!\p{Script=Latin})/gu, '');
/** 整理玩家輸入的名字：最多六個方塊字或十二個字母；沒有內容回傳空字串 */
export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let room = MAX_NAME * 2, name = '';
  for (const ch of tidy(raw)) { room -= WIDE.test(ch) ? 2 : 1; if (room < 0) break; name += ch; }
  return name.trim();
}
export const isTooLong = (raw: string): boolean => cleanName(raw) !== tidy(raw);

/** 把台詞裡的 {name} 換成玩家的名字 */
export const withName = (text: string, name: string): string => {
  const line = text.split('{name}').join(name);
  return lang() === 'ko' ? josa(line) : line;
};
