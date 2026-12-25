import { afterEach, describe, expect, it } from 'vitest';
import { LANG_IDS, detectLang, localize, setTable, tr, type Lang } from '../src/i18n';
import { josa } from '../src/systems/josa';
import { beatsOf } from '../src/systems/lyrics';
import { DEFAULT_NAME, cleanName, withName } from '../src/systems/name';
import { newGame, readSave, writeSave } from '../src/systems/save';
import { NOTCHES } from '../src/systems/story';
import { wrapLines } from '../src/systems/wrap';

const OTHERS = LANG_IDS.filter((l) => l !== 'zh');
const tables = import.meta.glob<Record<string, string>>('../src/locales/*.json', { eager: true, import: 'default' });
const table = (l: Lang) => tables[`../src/locales/${l}.json`];
const han = /[\u3400-\u9fff]/;
/** 只有開發者會看到的文字，不翻譯 */
const DEV = ['src/scenes/TestMenuScene.ts', 'src/systems/checkpoints.ts', 'src/scenes/BootScene.ts'];

const code = import.meta.glob<string>('../src/**/*.ts', { eager: true, query: '?raw', import: 'default' });
const texts = (v: unknown): string[] => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : []);
const inCode = Object.entries(code).filter(([f]) => !DEV.some((d) => f.endsWith(d))).flatMap(([, text]) => [...text.matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\n/g, '\n').replace(/\\'/g, "'")));
const inData = texts(import.meta.glob('../src/data/*.json', { eager: true, import: 'default' }));
const sources = [...new Set([...inCode, ...inData])].filter((s) => han.test(s));

afterEach(() => setTable('zh', {}));

describe('多國語言', () => {
  it.each(OTHERS)('%s：每一句都有翻譯，而且代換的位置一致', (l) => {
    const t = table(l), slots = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort();
    expect(sources.length).toBeGreaterThan(1000);
    expect(sources.filter((s) => !t[s])).toEqual([]);
    for (const s of sources) if (!s.startsWith('找到一封信')) expect(slots(t[s]), s).toEqual(slots(s));
  });
  it.each(['en', 'de', 'vi'] as const)('%s：譯文裡沒有漏掉的中文', (l) => {
    expect(Object.values(table(l)).filter((s) => han.test(s) && !/《|椅仔姑|林投|臺灣/.test(s))).toEqual([]);
  });
  it('依裝置語言選擇，不支援的用英文', () => {
    expect(detectLang(['zh-TW'])).toBe('zh');
    expect(detectLang(['de-AT', 'en'])).toBe('de');
    expect(detectLang(['fr-FR', 'vi-VN'])).toBe('vi');
    expect(detectLang(['ja'])).toBe('ja');
    expect(detectLang(['ko-KR'])).toBe('ko');
    expect(detectLang(['fr'])).toBe('en');
    expect(detectLang([])).toBe('en');
  });
  it.each(OTHERS)('%s：歌詞的拍數和竹椅的刻痕對得上，謎題才解得開', (l) => {
    setTable(l, table(l));
    const beats = ['月光光', '竹椅排排', '你坐我也坐', '還有一個'].map((s) => beatsOf(tr(s)).length);
    expect(beats).toEqual([NOTCHES[0], NOTCHES[1], NOTCHES[2], NOTCHES[3] - 2]);
  });
  it('資料檔的文字會就地換成譯文，沒有翻譯的照舊', () => {
    const data = { a: '甲', list: [{ b: '乙', n: 3 }] };
    localize(data, { 甲: 'A' });
    expect(data).toEqual({ a: 'A', list: [{ b: '乙', n: 3 }] });
  });
  it('韓文助詞跟著前一個字變化', () => {
    expect(josa('민준[은/는]')).toBe('민준은');
    expect(josa('철수[이/가] ‘방어’[을/를]')).toBe('철수가 ‘방어’를');
    expect(josa('경험치 10[을/를], 12[을/를]')).toBe('경험치 10을, 12를');
    expect(josa('{name}[은/는]')).toBe('{name}[은/는]');
    setTable('ko', {});
    expect(withName('{name}[은/는] 웃었다', '용이')).toBe('용이는 웃었다');
  });
  it('外文以單字換行，行首不留空格；日文標點不放行首', () => {
    const w = (s: string) => s.length;
    expect(wrapLines('Hello little brave boy', 12, w)).toEqual(['Hello little', 'brave boy']);
    expect(wrapLines('너는 누구니', 4, w)).toEqual(['너는', '누구니']);
    for (const line of wrapLines('月明り、竹の椅子。君と僕。', 5, w)) expect('、。').not.toContain(line[0]);
  });
  it('外文名字可以有空格，長度依字母計算', () => {
    expect(cleanName(' Minh  Anh ')).toBe('Minh Anh');
    expect(cleanName('Maximilian der Große')).toBe('Maximilian d');
    expect(cleanName('さくら')).toBe('さくら');
  });
  it('沒取名字時不存預設名，換語言後才會跟著換', () => {
    let kept = '';
    const store = { getItem: () => kept, setItem: (_: string, v: string) => { kept = v; } };
    writeSave(newGame(), store);
    expect(JSON.parse(kept).name).toBe('');
    expect(readSave(store)?.name).toBe(DEFAULT_NAME);
    writeSave({ ...newGame(), name: '阿勇' }, store);
    expect(readSave(store)?.name).toBe('阿勇');
  });
});
