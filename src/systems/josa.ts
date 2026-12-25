const HANGUL = /[가-힣]/;
/** 最後一個音有沒有收尾子音；數字照韓文讀音，外文字母取近似 */
function closed(ch: string): boolean {
  if (HANGUL.test(ch)) return (ch.charCodeAt(0) - 0xac00) % 28 > 0;
  if (/\d/.test(ch)) return '013678'.includes(ch);
  return /[lmnLMN]/.test(ch);
}
/** 韓文助詞要看前一個字決定，譯文寫成 [은/는]；還沒換成名字的 {name} 先留著 */
export const josa = (text: string): string =>
  text.replace(/([^\s}\]])([’”"')]*)\[([가-힣]+)\/([가-힣]+)\]/g, (_all, ch: string, close: string, a: string, b: string) => ch + close + (closed(ch) ? a : b));
