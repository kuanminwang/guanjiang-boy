/** 自動奔跑：預設打開，平常就用跑的，按住 Shift 是走路；關掉後反過來 */
const KEY = 'guanjiang-boy-autorun';
let auto = true;
try { auto = window.localStorage.getItem(KEY) !== '0'; } catch { /* 用預設值 */ }

export const autoRun = (): boolean => auto;
export function toggleAutoRun(): void {
  auto = !auto;
  try { window.localStorage.setItem(KEY, auto ? '1' : '0'); } catch { /* 不能儲存時，只在這次有效 */ }
}
