// 產生全部音效。樂器為程式合成，取台灣傳統鑼鼓、嗩吶、月琴的音色。
// 用法：npm run audio（需要 ffmpeg）；只重做部分：npm run audio -- summon clue
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const SR = 32000, OUT = 'public/assets/audio', TAU = Math.PI * 2;
mkdirSync(OUT, { recursive: true });
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const noise = () => rnd() * 2 - 1;

// ── 樂器：把聲音加進 buf（loop 為真時尾音繞回開頭，循環才不會斷） ──
class Track {
  constructor(seconds, loop = true) { this.n = Math.round(seconds * SR); this.loop = loop; this.dry = new Float64Array(this.n); this.wet = new Float64Array(this.n); }
  add(t, len, wet, fn) {
    const s0 = Math.round(t * SR), n = Math.round(len * SR);
    for (let i = 0; i < n; i++) {
      let k = s0 + i;
      if (k >= this.n) { if (!this.loop) return; k %= this.n; }
      const v = fn(i / SR, i);
      this.dry[k] += v; this.wet[k] += v * wet;
    }
  }
}
const env = (t, len, a, r) => Math.min(1, t / a) * Math.min(1, Math.max(0, (len - t) / r));

/** 撥弦（Karplus-Strong）。damp 越大音越短；bright 為音色亮度 */
function pluck(tr, t, f, vol, { decay = 1.6, bright = 0.55, wet = 0.25 } = {}) {
  const period = SR / f, N = Math.floor(period - 0.5), frac = period - 0.5 - N, buf = new Float64Array(N + 2);
  let lp = 0;
  for (let i = 0; i < N + 2; i++) { lp += (noise() - lp) * bright; buf[i] = lp; }
  const g = Math.pow(0.001, 1 / (f * decay));
  let p = 0, last = 0;
  const size = N + 2;
  tr.add(t, decay * 1.1, wet, (time) => {
    // 讀取延遲 N+frac 的內插值，經平均濾波後寫回
    const a = buf[(p + 2) % size], b = buf[(p + 1) % size], x = a * (1 - frac) + b * frac;
    const y = (x + last) * 0.5 * g; last = x; buf[p] = y; p = (p + 1) % size;
    return x * vol * Math.min(1, (decay * 1.1 - time) * 20);
  });
}
const yueqin = (tr, t, f, v) => { pluck(tr, t, f, v, { decay: 0.9, bright: 0.7 }); pluck(tr, t, f * 1.003, v * 0.6, { decay: 0.8, bright: 0.7 }); };

/** 有滑音與抖音的長音。shape(phase, time) 決定波形 */
function voice(tr, t, len, f, from, vol, { vib = 5, depth = 0.006, glide = 0.09, a = 0.06, r = 0.12, wet = 0.35, shape }) {
  let ph = 0;
  tr.add(t, len, wet, (time) => {
    const slide = from ? 1 + (from / f - 1) * Math.exp(-time / glide * 3) : 1;
    ph += (f * slide * (1 + Math.sin(TAU * vib * time) * depth * Math.min(1, time * 2.5))) / SR;
    return shape(ph, time, f) * env(time, len, a, r) * vol;
  });
}
const sum = (ph, amps) => amps.reduce((s, a, i) => s + a * Math.sin(TAU * ph * (i + 1)), 0);
/** 依共鳴峰決定各泛音強度 */
const formant = (f, peaks, count) => Array.from({ length: count }, (_, i) => { const h = f * (i + 1); return h > SR * 0.42 ? 0 : peaks.reduce((s, [c, w, a]) => s + a * Math.exp(-(((h - c) / w) ** 2)), 0.12 / (i + 1)); });
const bowed = (peaks, count, opts) => (tr, t, len, f, from, v) => { const amps = formant(f, peaks, count); let n = 0; voice(tr, t, len, f, from, v, { ...opts, shape: (p) => { n += (noise() - n) * 0.5; return sum(p, amps) * 0.6 + n * 0.035; } }); };
/** 嗩吶：響亮，泛音集中在一到三千赫 */

// ── 鑼鼓 ──
const metal = (tr, t, len, vol, f, ratios, bend, hiss, wet = 0.4) => {
  const ph = ratios.map(() => rnd());
  tr.add(t, len, wet, (time) => {
    const k = 1 + bend * Math.exp(-time * 5);
    let s = 0;
    ratios.forEach((r, i) => { ph[i] += (f * r * k) / SR; s += Math.sin(TAU * ph[i]) * Math.exp(-time * (2 + i * 0.9) / (len * 0.42)) / (1 + i * 0.35); });
    return (s * 0.4 + noise() * hiss * Math.exp(-time * 16)) * vol * Math.min(1, time * 400) * Math.min(1, (len - time) * 8);
  });
};
/** 大鑼敲下後音高往下沉，小鑼往上揚 */
const gong = (tr, t, v, len = 2.6) => metal(tr, t, len, v, 172, [1, 1.52, 2.03, 2.71, 3.44, 4.17, 5.43], 0.1, 0.35, 0.5);
const smallGong = (tr, t, v) => metal(tr, t, 0.6, v, 640, [1, 1.47, 2.09, 2.83], -0.09, 0.2);
const cymbal = (tr, t, v) => { let h = 0; tr.add(t, 0.5, 0.3, (time) => { const x = noise(), y = x - h; h = x; return (y * 0.4 + Math.sin(TAU * 3170 * time) * Math.sin(TAU * 2333 * time) * 0.25) * Math.exp(-time * 13) * v; }); };
const drum = (tr, t, v, f = 92) => { let p = 0; tr.add(t, 0.55, 0.25, (time) => { p += (f * (1 + 1.1 * Math.exp(-time * 34))) / SR; return (Math.sin(TAU * p) * Math.exp(-time * 8.5) + noise() * 0.22 * Math.exp(-time * 70)) * v; }); };
const clap = (tr, t, v, f = 1150) => tr.add(t, 0.12, 0.45, (time) => (Math.sin(TAU * f * time) + 0.6 * Math.sin(TAU * f * 1.62 * time) + noise() * 0.3) * Math.exp(-time * 55) * v);
/** len 是餘音長度：短的音效要早點收掉，走路撿東西時才不會拖著尾音 */
const bell = (tr, t, v, f = 1318, len = 1.8) => tr.add(t, len, 0.6 * Math.min(1, len), (time) => (Math.sin(TAU * f * time) + 0.45 * Math.sin(TAU * f * 2.76 * time) * Math.exp(-time * 4) + 0.2 * Math.sin(TAU * f * 5.4 * time) * Math.exp(-time * 9)) * Math.exp(-time * 2.9 * (1.8 / len)) * Math.min(1, (len - time) * 8) * v);

// ── 記譜：「唱名/拍數」，, 低八度、' 高八度、b 降半音、- 休止 ──
const SEMI = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 };
const parse = (score, tonic) => {
  let beat = 0;
  return score.trim().split(/[\s|]+/).map((tok) => {
    const [n, d] = tok.split('/'), dur = Number(d), at = beat; beat += dur;
    return { at, dur, end: beat, f: n[0] === '-' ? 0 : tonic * 2 ** ((SEMI[n[0]] - (n.includes('b') ? 1 : 0) + (n.includes("'") ? 12 : 0) - (n.includes(',') ? 12 : 0)) / 12) };
  });
};

// ── 殘響與輸出 ──
function reverb(tr) {
  const out = new Float64Array(tr.n), passes = tr.loop ? 2 : 1;
  for (const [d, g] of [[0.0297, 0.8], [0.0371, 0.78], [0.0411, 0.76], [0.0437, 0.74]]) {
    const N = Math.round(d * SR), buf = new Float64Array(N); let p = 0, lp = 0;
    for (let k = 0; k < passes; k++) for (let i = 0; i < tr.n; i++) { const y = buf[p]; lp += (y - lp) * 0.55; buf[p] = tr.wet[i] + lp * g; p = (p + 1) % N; if (k === passes - 1) out[i] += y * 0.25; }
  }
  return out;
}
const stats = [], only = process.argv.slice(2);
const skip = (name) => only.length > 0 && !only.includes(name);
function render(name, tr, level) {
  const rev = reverb(tr), mix = new Float64Array(tr.n);
  // 去除直流與過低頻
  let lp = 0, sq = 0;
  for (let k = 0; k < (tr.loop ? 2 : 1); k++) for (let i = 0; i < tr.n; i++) { const x = tr.dry[i] + rev[i]; lp += (x - lp) * 0.006; mix[i] = x - lp; }
  for (const x of mix) sq += x * x;
  const gain = tr.loop ? level / Math.sqrt(sq / tr.n) : level / mix.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  const pcm = new Float32Array(tr.n);
  let peak = 0;
  for (let i = 0; i < tr.n; i++) { pcm[i] = Math.tanh(mix[i] * gain * 1.05) / 1.05; peak = Math.max(peak, Math.abs(pcm[i])); }
  if (!tr.loop) for (let i = 0; i < 600; i++) pcm[tr.n - 1 - i] *= i / 600;
  const seam = Math.abs(pcm[0] - pcm[tr.n - 1]);
  stats.push(`${name.padEnd(12)} ${(tr.n / SR).toFixed(1)}s  峰值 ${peak.toFixed(2)}  接縫 ${seam.toFixed(3)}`);
  for (const [ext, codec] of [['ogg', ['-c:a', 'libvorbis', '-q:a', '3']], ['mp3', ['-c:a', 'libmp3lame', '-q:a', '5']]]) {
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', 'pipe:0', ...codec, `${OUT}/${name}.${ext}`], { input: Buffer.from(pcm.buffer) });
    if (r.status !== 0) throw new Error(`${name}.${ext}: ${r.stderr ?? r.error}`);
  }
}

// ── 音效 ──
const fx = (name, seconds, level, compose) => { if (skip(name)) return; seed = 11; const tr = new Track(seconds, false); compose(tr); render(name, tr, level); };
fx('select', 0.12, 0.3, (t) => clap(t, 0, 1, 900));
fx('confirm', 0.3, 0.45, (t) => { clap(t, 0, 1, 1100); clap(t, 0.07, 1, 1500); });
// 撿到道具與老物件：短短兩聲
fx('pickup', 0.24, 0.42, (t) => { bell(t, 0, 0.5, 784, 0.14); bell(t, 0.05, 0.6, 1175, 0.18); });
fx('clue', 0.75, 0.5, (t) => ['3/.08', "5/.08", "1'/.08", "3'/.4"].reduce((at, n) => { const [p] = parse(n, 392); bell(t, at, 0.5, p.f, 0.5); yueqin(t, at, p.f, 0.6); return at + p.dur; }, 0));
fx('hit', 0.6, 0.75, (t) => { drum(t, 0, 1, 120); clap(t, 0, 0.6, 600); });
fx('hurt', 0.7, 0.75, (t) => { drum(t, 0, 1, 66); drum(t, 0.05, 0.6, 58); });
fx('heal', 0.7, 0.45, (t) => ["5/.06", "6/.06", "1'/.06", "2'/.06", "5'/.4"].reduce((at, n) => { const [p] = parse(n, 392); bell(t, at, 0.5, p.f, 0.45); return at + p.dur; }, 0));
fx('encounter', 1.15, 0.62, (t) => { [0, 0.1, 0.19, 0.27, 0.34].forEach((x, i) => { drum(t, x, 0.4 + i * 0.1); smallGong(t, x, 0.07); }); gong(t, 0.42, 0.32, 0.73); cymbal(t, 0.42, 0.35); drum(t, 0.42, 1); });
// 五雷掌：最常用的招式，只有兩聲鼓
fx('palm', 0.5, 0.55, (t) => { drum(t, 0, 0.7, 110); drum(t, 0.11, 1, 92); });
fx('summon', 1.1, 0.55, (t) => { drum(t, 0, 0.9); drum(t, 0.12, 0.9); gong(t, 0.24, 0.36, 0.86); cymbal(t, 0.24, 0.28); });
fx('formation', 1.8, 0.8, (t) => { [0, 0.15, 0.3].forEach((x) => { drum(t, x, 1); cymbal(t, x, 0.5); }); gong(t, 0.5, 0.45, 1.3); gong(t, 0.52, 0.23, 1.28); });
fx('victory', 0.7, 0.4, (t) => { drum(t, 0, 0.7); gong(t, 0, 0.32, 1.1); smallGong(t, 0, 0.14); });
/** 遠處的大銅鐘：低沉、泛音不和諧、餘音很長 */
const templeBell = (tr, t, v, f, len) => { for (const [r, a, d] of [[0.5, 0.5, 0.5], [1, 1, 0.75], [1.19, 0.4, 1.1], [1.5, 0.22, 1.5], [2, 0.35, 1.7], [2.74, 0.14, 2.8]]) tr.add(t, len, 0.7, (x) => Math.sin(TAU * f * r * x) * a * Math.exp(-x * d) * Math.min(1, x * 60) * Math.min(1, (len - x) * 2) * v); };
// 落敗：不用旋律，只有兩下越來越慢的心跳、一聲遠鐘和風聲
fx('defeat', 5.2, 0.6, (t) => {
  [[0, 0.9], [0.24, 0.55], [1.15, 0.6], [1.43, 0.35]].forEach(([at, v]) => drum(t, at, v, 48));
  templeBell(t, 1.9, 0.5, 131, 3.3);
  let n = 0; t.add(0, 5.2, 0.5, (x) => { n += (noise() - n) * 0.035; return n * 0.7 * Math.sin((Math.PI * x) / 5.2) * (0.8 + 0.2 * Math.sin(x * 2.1)); });
});
// 復活：紅線亮起，一聲輕柔的磬
fx('thread', 3.2, 0.32, (t) => { templeBell(t, 0, 0.5, 392, 3.2); templeBell(t, 0.5, 0.22, 587.3, 2.7); });
fx('door', 0.8, 0.5, (t) => { let p = 0; t.add(0, 0.45, 0.3, (x) => { p += (170 + 60 * Math.sin(x * 9)) / SR; return (((p % 1) * 2 - 1) * 0.25 + noise() * 0.04) * env(x, 0.45, 0.05, 0.15); }); drum(t, 0.46, 0.7, 105); });
console.log(stats.join('\n'));
