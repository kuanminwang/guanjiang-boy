// 把 assets/music/ 的成品音樂裁切、調整音量後放進遊戲；原檔不會被更動。用法：npm run music（需要 ffmpeg）
import { spawnSync } from 'node:child_process';

const TRACKS = [
  // 進場：整首播放，只去掉尾端的靜音，再從輕柔的開頭重來
  { from: 'incense_and_steel', to: 'title', start: 0, end: 176.2, lufs: -17 },
  // 戰鬥：從鼓全部加入的地方開始，到尾奏之前剛好 79 小節（130 拍），循環時拍子不會斷
  { from: 'blade_of_the_mountain_gate', to: 'battle', start: 14.841, end: 160.687, lufs: -17 },
  // 地圖：去掉頭尾靜音，結尾淡出後從頭循環；比戰鬥小聲，邊走邊聽才不吵
  { from: 'scene0', to: 'courtyard', start: 1.7, end: 178.2, lufs: -20, fade: 1 },
  { from: 'scene1', to: 'night1', start: 1.5, end: 170.5, lufs: -20, fade: 1 },
  { from: 'scene2', to: 'night2', start: 0.9, end: 169.2, lufs: -20, fade: 2 },
  { from: 'scene3', to: 'night3', start: 0, end: 119, lufs: -20, fade: 1.5 },
  // 清晨、節孝祠與結局；起伏大，平均音量略高，安靜的笛聲才聽得見
  { from: 'before_the_mountain_wakes', to: 'dawn', start: 0, end: 119.2, lufs: -19, fade: 1.5 },
];
// 只匯入指定的曲子：npm run music -- dawn
const only = process.argv.slice(2);
const ffmpeg = (...args) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr ?? String(r.error)); return r.stderr; };

// Opus 給新的瀏覽器，檔案最小；舊款 iPhone 等不支援的裝置改用 mp3
for (const { from, to, start, end, lufs, fade = 0.003 } of TRACKS.filter((t) => !only.length || only.includes(t.to))) {
  const src = `assets/music/${from}.mp3`, trim = `atrim=${start}:${end},asetpts=PTS-STARTPTS`;
  const loud = Number(ffmpeg('-i', src, '-af', `${trim},ebur128`, '-f', 'null', '-').match(/I:\s+(-[\d.]+) LUFS/g).at(-1).match(/-[\d.]+/)[0]);
  const chain = `${trim},volume=${(lufs - loud).toFixed(2)}dB,afade=t=in:d=0.003,afade=t=out:st=${(end - start - fade).toFixed(3)}:d=${fade}`;
  ffmpeg('-v', 'error', '-y', '-i', src, '-map_metadata', '-1', '-af', chain, '-c:a', 'libopus', '-b:a', '64k', `public/assets/audio/${to}.opus`);
  ffmpeg('-v', 'error', '-y', '-i', src, '-map_metadata', '-1', '-af', chain, '-c:a', 'libmp3lame', '-q:a', '7', `public/assets/audio/${to}.mp3`);
  console.log(`${from} → ${to}　${(end - start).toFixed(1)} 秒，音量 ${(lufs - loud).toFixed(1)} dB`);
}
