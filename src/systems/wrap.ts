const NO_START = '，。、！？；：」』）】〉》…—　・ーぁぃぅぇぉっゃゅょァィゥェォッャュョ';
const NO_END = '「『（【〈《';

/** 中日文每個字都能斷，其他文字連同標點以空格分開的一段為單位，連字號後面也能斷 */
const TOKENS = /[^\s\-\p{Script=Han}\u3000-\u30ff\uff00-\uffef]+-?|[\s\S]/gu;

/** 換行：標點不放在行首，開頭引號不留在行尾，斷行處的空格省略 */
export function wrapLines(text: string, width: number, measure: (s: string) => number): string[] {
  return text.split('\n').flatMap((paragraph) => {
    const lines: string[] = [];
    let line: string[] = [];
    for (const token of paragraph.match(TOKENS) ?? []) {
      if (line.length && measure(line.join('') + token) > width) {
        if (token === ' ') continue;
        if (line[line.length - 1] === ' ') { lines.push(line.slice(0, -1).join('')); line = [token]; continue; }
        const carry: string[] = [];
        // 把不能分開的字一起帶到下一行
        while (line.length > 1 && (NO_START.includes((carry[0] ?? token)[0]) || NO_END.includes(line[line.length - 1]))) carry.unshift(line.pop()!);
        lines.push(line.join(''));
        line = carry;
      }
      line.push(token);
    }
    return [...lines, line.join('')];
  });
}
