import { lang, spaced } from '../i18n';

/** 把一句歌詞拆成拍子：中文、日文、韓文一個字一拍，其他語言一個單字一拍 */
export const beatsOf = (line: string): string[] =>
  spaced() && lang() !== 'ko' ? line.split(/\s+/) : [...line.replace(/\s/g, '')];
