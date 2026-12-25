import Phaser from 'phaser';
import { tr } from './i18n';
import { FONT } from './ui';

type OldDocument = Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type OldElement = HTMLElement & { webkitRequestFullscreen?: () => void };
const doc = document as OldDocument, page = document.documentElement as OldElement;

/** 從主畫面圖示打開時本來就沒有網址列；進全螢幕後 display-mode 也會變，所以只在開頭判斷一次 */
const installed = window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const allowed = !!(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled);
const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** 這台裝置要放哪一種按鈕：全螢幕、教玩家加入主畫面，或都不用 */
export const screenMode: 'full' | 'home' | null = installed ? null : allowed ? 'full' : apple ? 'home' : null;
export const isFull = (): boolean => !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);
export const screenLabel = (): string => (screenMode === 'home' ? tr('加到主畫面') : tr('全螢幕：{0}', isFull() ? tr('開') : tr('關')));

async function toggleFull(): Promise<void> {
  if (isFull()) { if (doc.exitFullscreen) await doc.exitFullscreen(); else doc.webkitExitFullscreen?.(); return; }
  if (page.requestFullscreen) await page.requestFullscreen({ navigationUI: 'hide' }); else page.webkitRequestFullscreen?.();
  // 兩項都不是每個瀏覽器都有：手機鎖定橫向；電腦的 Esc 留給遊戲選單，長按才退出全螢幕
  const { orientation } = window.screen as Screen & { orientation?: { lock?: (o: string) => Promise<void> } };
  const { keyboard } = navigator as Navigator & { keyboard?: { lock?: (keys: string[]) => Promise<void> } };
  await Promise.allSettled([orientation?.lock?.('landscape'), keyboard?.lock?.(['Escape'])]);
}

/** iPhone 的瀏覽器不讓網頁遊戲進全螢幕，改教玩家放到主畫面 */
function showHomeGuide(): void {
  if (document.querySelector('.home-guide')) return;
  const cover = document.createElement('div'), card = document.createElement('div');
  cover.className = 'home-guide';
  card.className = 'name-form';
  card.style.fontFamily = FONT;
  for (const [tag, text] of [['label', tr('加到主畫面')], ['p', tr('用 Safari 開啟這一頁，點「分享」按鈕，再選「加入主畫面」。之後從圖示打開，就是全螢幕。')], ['p', tr('從圖示打開會另外存進度，建議一開始就先加入。')], ['button', tr('知道了')]] as const) card.appendChild(document.createElement(tag)).textContent = text;
  cover.append(card);
  // 不讓這一下點到後面的遊戲畫面
  for (const e of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup']) cover.addEventListener(e, (x) => x.stopPropagation());
  cover.addEventListener('click', (e) => { if (e.target === cover || e.target instanceof HTMLButtonElement) cover.remove(); });
  document.body.append(cover);
}

export function switchScreen(): void {
  if (screenMode === 'home') showHomeGuide(); else if (screenMode === 'full') toggleFull().catch(() => { /* 瀏覽器不准時維持原狀 */ });
}

/** 手機瀏覽器要等手指放開才算玩家的動作，所以全螢幕按鈕在放開時才觸發 */
export function onTap(target: Phaser.GameObjects.GameObject, run: () => void): void {
  let down = false;
  target.on('pointerdown', () => { down = true; }).on('pointerout', () => { down = false; }).on('pointerup', () => { if (down) run(); down = false; });
}

/** 用 Esc 或系統手勢離開全螢幕時，按鈕文字也要跟著變 */
export function onScreenChange(scene: Phaser.Scene, update: () => void): void {
  const events = ['fullscreenchange', 'webkitfullscreenchange'];
  events.forEach((e) => document.addEventListener(e, update));
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => events.forEach((e) => document.removeEventListener(e, update)));
}

/** 任何畫面都能按 F 切換 */
export function initFullscreen(): void {
  if (screenMode === 'full') window.addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) switchScreen(); });
}
