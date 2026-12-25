import type Phaser from 'phaser';
import { isMapSong, type Effect, type MapSong, type Song } from './systems/music';

const LEVEL = 0.6, FADE = 700;
const PREF = 'guanjiang-boy-sound';
const prefs = { music: true, effects: true };
try { Object.assign(prefs, JSON.parse(window.localStorage.getItem(PREF) ?? '{}')); } catch { /* 用預設值 */ }

type Playing = { key: Song; sound: Phaser.Sound.WebAudioSound; level: number };
let manager: Phaser.Sound.BaseSoundManager | null = null;
let wanted: Song | null = null;
/** 正在播放或淡出中的曲子 */
let playing: Playing[] = [];
/** 地圖音樂停下的位置，對戰後從那裡接著播 */
const paused = new Map<Song, number>();
const loading = new Set<Song>();

export function initSound(game: Phaser.Game): void {
  manager = game.sound;
  game.events.on('step', (_time: number, delta: number) => {
    playing = playing.filter((p) => {
      const target = p.key === wanted && prefs.music ? LEVEL : 0, step = (delta / FADE) * LEVEL;
      p.level = target > p.level ? Math.min(target, p.level + step) : Math.max(target, p.level - step);
      p.sound.setVolume(p.level);
      if (p.level > 0 || target > 0) return true;
      // 清晨的曲子每一夜都從頭播
      if (isMapSong(p.key) && p.key !== 'dawn') paused.set(p.key, p.sound.seek);
      p.sound.destroy();
      return false;
    });
  });
}

/** 換背景音樂，前一首淡出；同一首會接著播，不會重頭來。null 為安靜 */
export function music(key: Song | null): void {
  wanted = key;
  if (!key || !prefs.music || !manager || playing.some((p) => p.key === key)) return;
  if (!manager.game.cache.audio.exists(key)) { if (isMapSong(key)) void fetchSong(manager, key); return; }
  const sound = manager.add(key, { loop: true, volume: 0 }) as Phaser.Sound.WebAudioSound;
  sound.play({ seek: paused.get(key) ?? 0 });
  playing.push({ key, sound, level: 0 });
}

/** 載入地圖音樂；載好時如果人還在那張地圖，就開始播 */
async function fetchSong(m: Phaser.Sound.BaseSoundManager, key: MapSong): Promise<void> {
  if (loading.has(key) || !('context' in m)) return;
  loading.add(key);
  for (const ext of ['opus', 'mp3']) {
    try {
      const file = await fetch(`assets/audio/${key}.${ext}`);
      if (!file.ok) continue;
      m.game.cache.audio.add(key, await (m.context as AudioContext).decodeAudioData(await file.arrayBuffer()));
      break;
    } catch { /* 瀏覽器不支援這個格式，換下一個 */ }
  }
  loading.delete(key);
  if (wanted === key && m.game.cache.audio.exists(key)) music(key);
}

export function sfx(key: Effect, volume = 0.7): void {
  if (prefs.effects && manager && !manager.locked && manager.game.cache.audio.exists(key)) manager.play(key, { volume });
}

export const isOn = (kind: keyof typeof prefs): boolean => prefs[kind];
export function toggle(kind: keyof typeof prefs): void {
  prefs[kind] = !prefs[kind];
  try { window.localStorage.setItem(PREF, JSON.stringify(prefs)); } catch { /* 這次有效即可 */ }
  if (kind === 'music') music(wanted);
}

let ctx: AudioContext | null = null;

/** 木頭敲擊聲，音高可調，所以即時合成而不用音檔 */
export function knock(pitch = 1): void {
  if (!prefs.effects) return;
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const t = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(180 * pitch, t + 0.08);
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.18);
  } catch { /* 沒有音效仍可遊玩 */ }
}
