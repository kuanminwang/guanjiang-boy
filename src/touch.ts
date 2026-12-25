/** 玩家目前用手指還是鍵盤操作；用哪個就顯示哪一種介面 */
let touch = window.matchMedia('(pointer: coarse)').matches;
const watchers = new Set<() => void>();
const set = (value: boolean) => { if (touch !== value) { touch = value; watchers.forEach((f) => f()); } };
window.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') set(true); }, true);
window.addEventListener('keydown', () => set(false));

export const isTouch = (): boolean => touch;
/** 操作方式改變時通知；回傳取消通知的函式 */
export function onTouchChange(f: () => void): () => void {
  watchers.add(f);
  return () => { watchers.delete(f); };
}
