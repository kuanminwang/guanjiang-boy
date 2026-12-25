// 地圖上的小人。每格 32×32，腳底對齊底部中央。用法：npm run art
import { mkdir } from 'node:fs/promises';
import { Pix, mirror } from './pixel-canvas.mjs';

const OUT = 'public/assets/sprites';
await mkdir(OUT, { recursive: true });
const K = '#1c1826';
const saves = [];
const place = (sheet, rows, pal, frame, up = 0) => {
  const w = rows[0].length;
  rows.forEach((r) => { if (r.length !== w) throw new Error(`列寬 ${r.length} 應為 ${w}：「${r}」`); });
  return sheet.rows(rows, pal, frame * 32 + 16 - w / 2, 32 - rows.length - up);
};

// ── 小男孩：下、上、左三方向，各「站、左腳、右腳」三格；向右時翻面 ──
const boyPal = { K, H: '#4a4a66', S: '#f2bd8e', s: '#c98a5f', W: '#f6f4ee', w: '#b9bdd0', N: '#35508c', n: '#263a68', B: '#3f8fe0', E: '#1c1826', R: '#e0433a' };
const headFront = ['....K.KK', '...KKKKK', '..KKKHHK', '.KKHHKKK', '.KKKKKKK', '.KKKKKKK', '.KKSKKSK', '.KSSSSSS', '.sSSSESS', '.KSSSESS', '..KSSSSS', '...KsSSS'];
const headBack = ['....K.KK', '...KKKKK', '..KKKHHK', '.KKHHKKK', '.KKKKKKK', '.KKHKKKK', '.KKKKKKK', '.KKKKHKK', '.sKKKKKK', '.KKKKKKK', '..KKKKKK', '...KKKsS'];
const torso = ['...KWWSS', '..KSWWWW', '..KSWWWW', '..KswwWW', '...KNNNN', '...KNNNN'];
const torsoBack = ['...KWWWW', ...torso.slice(1)];
const legStand = ['...KNNnK', '....SSK.', '...KBWK.', '....KK..'];
const legUp = ['...KNNnK', '...KBWK.', '....KK..', '........'];
const flip = (s) => [...s].reverse().join('');
const legs = (l, r) => l.map((row, i) => row + flip(r[i]));
const boyFront = (l, r) => [...mirror([...headFront, ...torso]), ...legs(l, r)];
const boyBack = (l, r) => [...mirror([...headBack, ...torsoBack]), ...legs(l, r)];
const sideTop = [
  '.....K.KK.K.....', '...KKKKKKKKKK...', '..KKKHHKKKKKKK..', '.KKHHKKKKKKKKKK.', '.KKKKKKKKKKKKKK.', '.KKKKKKKKKKKKK..',
  '.KSKSKKKKKKKKKK.', '..SSSSSKKsKKKK..', '..SESSSKSSKKKK..', '..SESSSSsSKKK...', '..KSSSSSSSKK....', '...KKsssssK.....',
];
const sideBody = ['.....KWWWWK.....', '.....KWSSWK.....', '.....KWSSwK.....', '.....KWSSwK.....', '.....KNSSNK.....', '.....KNNNNK.....'];
const sideStand = ['.....KNNNnK.....', '......KSSK......', '.....KBWWK......', '.....KKKKK......'];
const sideStepA = ['....KNNNNnK.....', '....KSKKSSK.....', '...KBWK.KBWK....', '...KKK...KK.....'];
const sideStepB = ['.....KNNnK......', '.....KsSSK......', '....KBWBWK......', '....KKKKK.......'];
const boy = new Pix(288, 32), boyPlain = new Pix(288, 32); // boyPlain：還沒繫上紅線
[boyFront(legStand, legStand), boyFront(legUp, legStand), boyFront(legStand, legUp),
  boyBack(legStand, legStand), boyBack(legUp, legStand), boyBack(legStand, legUp),
  [...sideTop, ...sideBody, ...sideStand], [...sideTop, ...sideBody, ...sideStepA], [...sideTop, ...sideBody, ...sideStepB],
].forEach((rows, i) => {
  place(boyPlain, rows, boyPal, i);
  place(boy, rows, boyPal, i);
  const x = i * 32;
  // 右手腕的紅線（序章師父繫上的），側面朝左時也看得到
  if (i < 3) boy.set(x + 10, 25, boyPal.R);
  else if (i < 6) boy.set(x + 21, 25, boyPal.R);
  else boy.rect(x + 15, 25, 2, 1, boyPal.R);
});
saves.push(boy.save(`${OUT}/boy.png`), boyPlain.save(`${OUT}/boy_plain.png`));

// ── 其他角色：正面單格 ──
const npc = (id, draw) => { const p = new Pix(32, 32); draw(p); saves.push(p.save(`${OUT}/${id}.png`)); if (BACKS[id]) saves.push(backOf(p, BACKS[id]).save(`${OUT}/${id}_back.png`)); };
/** 上香時背對鏡頭的街坊：把臉換成後腦勺的頭髮或頭巾，並左右翻面 */
const BACKS = { neighbor: ['#3f6aa8', '#f1ede2'], teaman: ['#e8b48c', '#e8b48c', '#f1ede2'], watchman: ['#2c4374', '#22355e'], teller: ['#26222f', '#474158'] };
function backOf(p, [main, accent, nape = main]) {
  const b = new Pix(32, 32), hex = (x, y) => { const i = (y * 32 + x) * 4; return p.d[i + 3] ? '#' + p.d.subarray(i, i + 3).toString('hex') : null; };
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) b.set(31 - x, y, hex(x, y));
  const skin = (c) => { if (!c) return false; const [r, g, l] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return r > 190 && r - l > 45 && r - l < 125 && g > 130 && g < r - 15; };
  for (let y = 4; y < 22; y++) {
    const xs = []; for (let x = 7; x < 25; x++) if (skin(hex(x, y))) xs.push(x);
    if (xs.length < 2) continue;
    for (let x = Math.min(...xs); x <= Math.max(...xs); x++) b.set(31 - x, y, y > 16 ? nape : (x * 3 + y * 5) % 11 === 0 ? accent : main);
  }
  return b;
}

// 將軍共用身形
const general = mirror([
  '........r.rr', '.......KrGrG', '......KrGrGG', '......KGGrGr', '......KrGGGG', '......KGgGGg', '.....KBBBBBB',
  '.....rKPPWPP', '..K..rKPeePW', '.KFK.rKPWPPP', '.KFFKOKPPWRR', '..KFFOOKPPPP', '..KCFOOKKPPK', '..KCCCOOYKWW',
  '.KCcCCOOYCCC', '.KCCKCOOYCCG', '.KSSKcCOYCGG', '..KKKGGGGGGG', '...KCCcCCCcC', '..KCCGCCCcCC', '..KGCCGCCCGC',
  '..KKYGYKcCCG', '....KWWWKYGG', '....KWwWK.KY', '....KWWK...K', '...KGWWGK...', '...KGGGGK...', '....KKKK....',
]);
const gPal = (o) => ({ K, B: '#2b2024', r: '#e2453c', G: '#f0bd4a', g: '#3aa679', W: '#f6f1e4', w: '#c3bfd0', S: '#e8b48c', R: '#c22e35', O: '#f08a3c', Y: '#f7d45a', e: '#1c1826', ...o });
npc('general_red', (p) => {
  place(p, general, gPal({ P: '#d9393a', C: '#c8353a', c: '#8f2434', F: '#3f78c4' }), 0);
  p.rect(4, 7, 3, 11, '#c22e35').rect(4, 7, 1, 11, '#f0bd4a').rect(5, 6, 1, 1, '#f0bd4a').rect(5, 9, 1, 2, '#f7d45a').rect(5, 13, 1, 2, '#f7d45a').rect(4, 18, 3, 1, '#f0bd4a');
  p.rect(25, 20, 6, 7, '#7a4a2c').rect(25, 21, 6, 1, '#55576a').rect(25, 25, 6, 1, '#55576a').rect(27, 22, 2, 3, K);
});
npc('general_blue', (p) => {
  place(p, general, gPal({ P: '#2f4fae', C: '#2f6fd0', c: '#234a94', F: '#4d95e6', B: '#2b2024' }), 0);
  for (let y = 19; y < 25; y++) p.set(4 + (y % 2), y, '#7c7f94');
  p.rect(2, 24, 5, 4, '#55576a').rect(4, 25, 1, 2, '#20202c');
  p.rect(25, 13, 6, 6, '#f0bd4a').rect(26, 14, 4, 4, '#b5762e').rect(27, 15, 2, 2, '#c22e35').rect(27, 19, 2, 2, '#7a4a2c');
});
npc('general_green', (p) => {
  place(p, general, gPal({ P: '#2f9a62', C: '#2f9468', c: '#1f6650', F: '#d9493f', B: '#d63a34' }), 0);
  p.rect(28, 7, 1, 22, '#8a5532').rect(26, 3, 1, 4, '#dfe3ee').rect(28, 1, 1, 6, '#dfe3ee').rect(30, 3, 1, 4, '#dfe3ee').rect(26, 6, 5, 1, '#a9afc4').rect(27, 7, 3, 2, '#e2453c');
});
npc('tiger', (p) => {
  place(p, general, gPal({ P: '#f0b63c', C: '#33303c', c: '#23202c', F: '#4a4456', B: '#1c1826', O: '#d33a38', Y: '#d33a38' }), 0);
  p.rows(['.K...........', 'KoKKKKKKKKK..', 'KoooKooKooKKK', 'KeooooKooKooK', 'KWooKooKooKoK', '.KKoKKKKKoK..', '...K.....K...'], { K, o: '#e8923a', e: '#f7f1b0', W: '#f6f1e4' }, 9, 17);
});
const child = general.filter((_, i) => ![3, 14, 18, 19, 22].includes(i));
npc('lantern_child', (p) => {
  place(p, child, gPal({ P: '#f6f1e4', C: '#d6443c', c: '#96283a', F: '#3f78c4', O: '#d33a38', Y: '#2fa59a', B: '#26407c' }), 0);
  for (const x of [12, 19]) p.rect(x, 12, 1, 3, '#2fa59a');
  p.rect(3, 12, 1, 3, K).rect(1, 15, 6, 8, '#f7c948').rect(0, 17, 8, 4, '#f7c948').rect(2, 14, 4, 1, '#3aa679').rect(2, 23, 4, 1, '#3aa679').rect(3, 17, 2, 4, '#e2453c').rect(2, 18, 4, 2, '#e2453c').rect(3, 24, 2, 3, '#c22e35');
});
npc('judge', (p) => {
  place(p, mirror([
    '.......rrrr', '......rrRrr', '......rRrrr', '.....KRRRRW', '.KKKKKRRRRR', 'KTTTTKPPPPP', '.KKTTKPeePP', '...KKKPPPPP', '....RKPPPPP',
    '....RRKMMMM', '...KRRCMMMM', '..KCCCCMMMM', '.KCCcCCCMMM', '.KCcCCCCMMM', 'KCCWKCCCCMM', 'KWWWKNWNWNW', '.KKKCCCcRRR', '...KCCcGRRR',
    '...KCCCGRRR', '..KCCcCGRRR', '..KCCcCGRRR', '..KCCCCGRRR', '...KKKKKKKK', '...KBBBK...', '....KKK....',
  ]), { K, r: '#ee5a48', R: '#d23a3c', W: '#f3efe2', T: '#7cc4b8', P: '#f3efe2', e: K, M: '#efe6cf', C: '#3653c0', c: '#263c90', N: '#1f2a5c', G: '#e4bb5c', B: '#2b2430' }, 0);
  // 右半黑臉、黑鬚
  for (let y = 12; y < 23; y++) for (let x = 11; x < 16; x++) {
    const i = (y * 32 + x) * 4, h = p.d.subarray(i, i + 3).toString('hex');
    if (h === 'f3efe2') p.set(x, y, '#2b2430');
    else if (h === '1c1826') { if (x > 11 && x < 15 && y === 13) p.set(x, y, '#f3efe2'); }
  }
  for (let y = 16; y < 22; y++) for (let x = 16; x < 21; x++) {
    const i = (y * 32 + x) * 4; if (p.d.subarray(i, i + 3).toString('hex') === 'efe6cf') p.set(x, y, '#2b2430');
  }
  p.rect(5, 12, 1, 9, '#8a5532').rect(5, 21, 1, 3, '#f3efe2').set(5, 24, K);
  p.rect(26, 16, 5, 8, '#2b2f48').rect(27, 17, 2, 5, '#e6d3a4');
});

// 一般人形：頭 + 衣褲
const human = (hair) => mirror([...hair, '.KSSSSSS', '.sSSSESS', '.KSSSESS', '..KSSSSS', '...KsSSS', '...KCCSS', '..KCCCCb', '..KCCCCC', '..KScCCb', '...KCCCC', '...KNNNN', '...KNNnK', '....NNK.', '...KBBK.', '....KK..']);
const hairShort = ['.....KKK', '...KKHHH', '..KHHHHH', '.KHHHHHH', '.KHHHHHH', '.KHHSSHS'];
npc('master', (p) => {
  place(p, human(hairShort), { K, H: '#9a9ba8', S: '#ecb98f', s: '#bf835c', E: K, C: '#33508a', c: '#26396a', b: '#d9c27a', N: '#2a3f70', n: '#1e2d54', B: '#241f2c' }, 0);
  p.rect(14, 20, 4, 1, '#d8d8e0').rect(11, 25, 1, 1, '#f3efe2').rect(20, 25, 1, 1, '#f3efe2');
});
const ghost = { K, S: '#c9c6d6', s: '#918da6', E: K, n: '#2b2a38' };
npc('ghost_food', (p) => {
  place(p, ['.......KK.......', '......KHHK......', ...human(['.....KKK', '...KKHHH', '..KHHSSS', '.KHSSSSS', '.KHSSSSS', '.KSSSSSS'])], { ...ghost, H: '#3a3140', C: '#7a5a42', c: '#54392e', b: '#a83438', N: '#77748a', B: '#2b2430' }, 0);
  p.rect(12, 20, 8, 1, K).set(11, 19, K); p.set(20, 19, K);
  p.rect(7, 24, 4, 3, '#f3e9d2').rect(21, 24, 6, 5, '#b9803e').rect(22, 23, 4, 1, '#f3e9d2').rect(21, 26, 6, 1, '#8a5a2a');
});
npc('ghost_hair', (p) => {
  place(p, mirror(['........KKKK', '......KKHHHH', '.....KHHHHHH', '....KHHhHHHH', '....KHHHHHHH', '...KHHhHHHHS', '...KHHHHHHSS', '..KHHhHHHSES', '..KHHHHHHSES', '..KHHHHHHSSS', '.KHHhHHHHHsS', '.KHHHHHHHHHS', '.KHHHHHHHHHC', 'KHHhHHHHHHCC', 'KHHHHSHHHCCC', 'KKHKSSKHHCCC', '.KKKSSKHCCcC', '...KKKKCCCcC', '......KCcCCK', '......KNNNK.', '.....KSSSK..', '.....KKKK...']),
    { ...ghost, H: '#26222f', h: '#474158', C: '#4d4570', c: '#352f50', N: '#2b2a38' }, 0);
  p.rect(21, 19, 2, 2, '#c23a40');
});
npc('ghost_redcap', (p) => {
  place(p, human(['.....KKR', '...KRRRR', '..KRRrRR', '.KRRRRRR', '.KrrrrrR', '.KHHHSHH']), { ...ghost, R: '#d23a3c', r: '#96283a', H: '#26222f', C: '#a39c8c', c: '#77705f', b: '#77705f', N: '#4a4854', B: '#2b2430' }, 0);
  p.rect(12, 17, 2, 3, K).rect(18, 17, 2, 3, K).set(13, 18, '#f6f1e4'); p.set(18, 18, '#f6f1e4');
});
npc('ghost_shroud', (p) => {
  place(p, mirror(['.........K', '........KW', '.......KWW', '......KWWw', '.....KWWWW', '.....KWwWW', '....KWWHHH', '....KWHHHH', '...KWWHSSS', '...KWHHSES', '...KwHHSES', '..KWWHHSSS', '..KWWHHsSK', '..KWwHHKSK', '.KWWKHCCCR', '.KWWKCCCCR', '.KwWSSCCRR', '..KWKKCCCC', '...K.KCcCC', '.....KCCCc', '.....KCcCC', '....KCCCcC', '....KCCCCC', '.....KKCCC', '.......KKK']),
    { ...ghost, W: '#d9d5cb', w: '#a7a29a', H: '#26222f', C: '#6284ae', c: '#46618a', R: '#c23a40' }, 0, 1);
});
const lady = (rows) => mirror(['........KKKK', '......KKHHHH', '.....KHHHHHH', '....KHHHHHHH', '....KHHHHHSS', '....KHHHSSSS', '....KHHKKSSS', '....KHHSSESS', '...KHHHSSESS', '...KHHHSSSSS', '...KHHHKsSSs', ...rows]);
const ladyPal = { ...ghost, H: '#26222f', S: '#e6e1e4', s: '#aaa3b4' };
const CALM = { S: '#f4d3b8', s: '#cf9f80' }; // 煞氣散去後，恢復血色
for (const calm of [false, true]) npc(calm ? 'chen_calm' : 'boss_chen', (p) => {
  place(p, lady(['...KHHWWWWws', '...KHWWWWWww', '..KHKWWwWWWw', '..KHWWWWWWWg', '..KKWWWKWWWg', '..KWWWK.KWWg', '..KSSK.KWWWg', '...KK.KWWwWW', '.....KWWWwWW', '.....KWwWWWw', '....KWWwWWWw', '....KWWWWwWW', '....KwWwWWwW', '.....KKKKKKK', '.....KBBK...', '......KK....']), { ...ladyPal, ...(calm && CALM), W: '#f0ebdf', w: calm ? '#dcd6ca' : '#bdb6b0', g: '#8e8892', B: '#77727c' }, 0);
  p.rect(5, 8, 5, 1, '#8a5532');
  if (calm) p.rect(11, 11, 2, 1, '#f4d3b8').rect(19, 11, 2, 1, '#f4d3b8'); // 眉頭放鬆
  if (calm) p.rect(13, 23, 6, 1, '#f4d3b8').rect(13, 22, 6, 1, '#8a5a34').rect(14, 23, 4, 1, '#5e3a24').rect(15, 19, 2, 3, '#f7a83a').rect(15, 20, 1, 2, '#fff0b0');
  else p.rect(26, 20, 5, 10, '#4a2c24').rect(27, 21, 3, 7, '#6b4232').rect(25, 29, 7, 2, '#33201c').rect(27, 19, 3, 1, '#4a2c24');
});
// 林投姐：蹲在撐開的破黑傘下
npc('boss_lintou', (p) => {
  for (let x = 0; x < 31; x++) {
    const top = Math.round(12 - 12 * Math.sqrt(1 - ((x - 15) / 15.6) ** 2)), low = 14 + (x % 6 === 3 ? 0 : 1) - (x > 24 ? 2 : 0);
    for (let y = top; y <= low; y++) p.set(x, y, y === top || y === low || x === 0 || x === 30 ? K : y < 6 - Math.abs(x - 15) / 6 ? '#4b4750' : '#312e3a');
  }
  for (const [x, dx] of [[8, -1], [15, 0], [22, 1]]) for (let y = 2; y < 13; y++) p.set(x + Math.round((dx * y) / 3), y, '#6e4d38');
  p.rect(14, 0, 3, 1, '#8a5532').rect(3, 9, 2, 1, '#8f94cf').rect(26, 7, 2, 1, '#8f94cf');
  place(p, lady(['...KHHTTTTts', '..KHKTTTTTtt', '..KHTTTKTTTT', '..KHTTKKSSSS', '..KHKTTKCCCC', '...K.KKCCCCC', '....KCCCcCCC', '....KCCcCCCc', '...KCCCCcCCC', '...KmCmmCCmm', '....KKKWWKKK', '......KBBK..', '......KKKK..']), { ...ladyPal, S: '#d3d1df', T: '#cfc0a4', t: '#97876f', C: '#3f4672', c: '#2c3154', m: '#77654f', W: '#d8d4d8', B: '#241f2c' }, 0);
  for (let y = 9; y < 23; y++) p.rect(6 + Math.round((y - 9) * 0.45), y, 2, 1, '#8a5532');
  p.rect(18, 21, 4, 5, '#6f8fb0').rect(19, 22, 1, 3, '#4e6d90').rect(12, 22, 3, 1, '#d3d1df');
});
npc('lintou_calm', (p) => {
  place(p, lady(['...KHHTTTTts', '...KHTTTTTtt', '..KHKTTtTTTT', '..KHTTTKTTTT', '..KKTTTKTTTt', '..KtTTKKbTTT', '..KSSK.KbCCC', '...KK.KCCCCC', '.....KCCcCCC', '.....KCcCCCc', '....KCCcCCCc', '....KCCCCcCC', '....KmCmmCCm', '.....KKKKKKK', '.....KBBK...', '......KK....']), { ...ladyPal, S: '#c9cadb', T: '#cfc0a4', t: '#97876f', b: '#6f8fb0', C: '#3f4672', c: '#2c3154', m: '#3f4672', B: '#241f2c', ...CALM, c: '#363c64', T: '#e6dabd', t: '#b8a684' }, 0);
  p.rect(11, 11, 2, 1, '#f4d3b8').rect(19, 11, 2, 1, '#f4d3b8'); // 眉頭放鬆
  p.rect(5, 17, 2, 12, '#23202c').rect(4, 20, 4, 6, '#33303c').rect(4, 23, 4, 1, '#8a5532').rect(5, 29, 1, 2, '#8a5532').rect(4, 16, 2, 1, '#8a5532');
  p.rect(18, 20, 4, 5, '#6f8fb0').rect(19, 21, 1, 3, '#4e6d90');
});
for (const id of ['boss_chair', 'chair_girl', 'chair_calm']) npc(id, (p) => {
  for (const x of [5, 25]) p.rect(x, 12, 2, 19, '#b9803e').rect(x, 17, 2, 1, '#7a4a24').rect(x, 23, 2, 1, '#7a4a24');
  p.rect(5, 14, 22, 2, '#b9803e').rect(5, 27, 22, 1, '#8a5a2a');
  place(p, mirror(['..KK..KKKKKK', '.KHHKKHHHHHH', '.KHRKHHHHHHH', '..KKKHHHHHHH', '....KHHHHHHH', '....KHHHHHHH', '....KSSHSSSH', '....KSSSSSSS', '....KSSSSESS', '....KSSSSESS', '.....KSSSSSS', '......KsSSSS', '.....KCCCCCR', '....KCCCCCCC', '....KCcCCCCR', '..YYYSSCCCCC', '..YyyyNNNNNN', '......KNNKNN', '......KNNKNN', '......KNNKKK', '......KSSK..', '......KBBK..', '.......KK...']),
    { ...ghost, S: '#e0dbe4', ...(id !== 'boss_chair' && CALM), H: '#26222f', R: '#d23a3c', C: '#e0764c', c: '#ac4f38', N: '#46598a', Y: '#d69a4a', y: '#8a5a2a', B: '#2b2430' }, 0, 1);
});
npc('paper', (p) => {
  place(p, mirror(['....KKKK', '...KWWWW', '..KWWWWW', '..KWWWWW', '..KWWEWW', '..KWWEWW', '..KWRWWW', '..KWWWWR', '...KWWWW', '.KKKKWWW', 'KWWWWWWR', 'KWWWWWRR', '.KKKWWWR', '...KWWWR', '...KWWWW', '...KWWKW', '..KWWWKK', '..KWWK..', '..KwwK..', '...KK...']), { K, W: '#f6f1e4', w: '#c9c1ae', E: K, R: '#d23a3c' }, 0, 1);
});
// ── 第一夜：村民與竹椅 ──
const kidBody = { K, S: '#f2bd8e', s: '#c98a5f', E: K, B: '#5a3a2c' };
const braids = (p) => {
  place(p, human(['.....KKK', '...KKHHH', '..KHHHHH', '.KHHHHHH', '.KHHHHHH', '.KHHHHSH']), { ...kidBody, H: '#2b2226', C: '#f0a8bc', c: '#c87090', b: '#b0486c', N: '#a83468', n: '#7a2450' }, 0, 0);
  // 紅蝴蝶結在頭兩側，辮子垂到肩膀
  for (const [x, f] of [[5, 0], [23, 1]]) {
    p.rows(f ? ['.R.R', 'RRRR', '.RRr', '..r.'] : ['R.R.', 'RRRR', 'rRR.', '.r..'], { R: '#e2453c', r: '#a83438' }, x, 13);
    p.rect(x + 1, 17, 2, 5, '#2b2226').rect(x + 1 + f, 18, 1, 1, '#55444c').rect(x + 1 + f, 20, 1, 1, '#55444c').rect(x + 1, 22, 2, 1, '#e2453c').rect(x + 1, 23, 2, 1, '#2b2226');
  }
};
npc('kid_a', braids);
// 害怕的樣子：眉頭皺起、眼淚、張開的嘴，頭上一滴冷汗
npc('kid_a_scared', (p) => {
  braids(p);
  p.rect(12, 19, 1, 2, '#8fd0ff').rect(19, 19, 1, 2, '#8fd0ff').rect(15, 20, 2, 2, '#7a2430').rect(27, 5, 2, 1, '#8fd0ff').rect(26, 6, 4, 3, '#8fd0ff').rect(27, 7, 1, 1, '#ffffff').rect(27, 9, 2, 1, '#5a9cd8');
});
npc('kid_b', (p) => {
  place(p, human(['.....KKK', '...KKhhh', '..Khhhhh', '.Khhhhhh', '.KhhSSSh', '.KhSSSSS']), { ...kidBody, h: '#4a3a36', C: '#7aac54', c: '#4a7038', b: '#3c5a30', N: '#6a4290', n: '#4a2e68', B: '#2b2430' }, 0, 0);
});
npc('granny', (p) => {
  place(p, human(['.....KKK', '...KKHHH', '..KHHHHH', '.KHHHHHH', '.KHHHHSS', '.KHHSSSS']), { K, H: '#d8d5dc', S: '#ecc09c', s: '#bf8a68', E: K, C: '#8a5ab0', c: '#64408a', b: '#4a2e68', N: '#5a3a80', n: '#40285e', B: '#4a3a3c' }, 0, 0);
  // 髮髻接在頭頂，翠玉簪橫插過去
  p.rows(['..KKKK..', '.KHHHHK.', 'KHHwHHHK', 'KHwHHHHK', '.KwwwwK.'], { K, H: '#e6e3ea', w: '#aeaabb' }, 12, 7).rect(9, 10, 3, 1, '#3aa679').rect(8, 9, 2, 2, '#5cc896').rect(20, 10, 2, 1, '#3aa679');
});
npc('keeper', (p) => {
  place(p, human(['.....KKK', '...KKYYY', '..KYYyYY', '.KYYYyYY', '.Krrrrrr', '.KHSSSSS']), { K, Y: '#dca244', y: '#b07c2c', r: '#c8323a', H: '#6a6670', S: '#ecb98f', s: '#bf835c', E: K, C: '#d09a3c', c: '#c8323a', b: '#c8323a', N: '#3a3a44', n: '#26262e', B: '#241f2c' }, 0, 0);
  p.rect(15, 10, 2, 2, '#c8323a').rect(14, 20, 4, 1, '#6a6670').rect(15, 21, 2, 1, '#6a6670').rect(12, 25, 8, 1, '#c8323a').rect(18, 26, 1, 2, '#c8323a');
  // 一束香
  p.rows(['.w..', '..w.', '.o.o', 'orRr', 'rRrR', 'rRrR', 'rRrR', '.Rr.'], { w: '#d8d5dc', o: '#f7a84a', r: '#c8323a', R: '#8e2430' }, 5, 15);
  p.rect(6, 23, 3, 2, '#8a5a2a').rect(8, 24, 3, 2, '#ecb98f');
});
npc('chair', (p) => {
  const L = '#d9a254', M = '#b9803e', D = '#7a4a24';
  p.rect(9, 9, 2, 21, M).rect(21, 9, 2, 21, M).rect(9, 9, 1, 21, L).rect(9, 11, 14, 2, L).rect(9, 16, 14, 2, M);
  for (const x of [13, 16, 19]) p.rect(x, 13, 1, 3, D);
  p.rect(7, 20, 18, 4, L).rect(7, 23, 18, 1, D).rect(7, 24, 2, 7, M).rect(23, 24, 2, 7, M).rect(8, 27, 16, 1, D);
  p.outline(K);
});
// 她坐的竹椅：只放一朵小花，不畫出請神的道具，免得玩家模仿
npc('ritual_chair', (p) => {
  const L = '#d9a254', M = '#b9803e', D = '#7a4a24', R = '#d23a3c';
  p.rect(9, 9, 2, 21, M).rect(21, 9, 2, 21, M).rect(9, 9, 1, 21, L).rect(9, 11, 14, 2, L).rect(9, 16, 14, 2, M);
  for (const x of [13, 16, 19]) p.rect(x, 13, 1, 3, D);
  p.rect(7, 20, 18, 4, L).rect(7, 23, 18, 1, D).rect(7, 24, 2, 7, M).rect(23, 24, 2, 7, M).rect(8, 27, 16, 1, D);
  p.rect(14, 18, 3, 3, R).rect(15, 19, 1, 1, '#f7d45a').rect(17, 20, 2, 1, '#4f8a4a');
  p.outline(K);
});
// ── 第二夜：海邊的村民、信與小祠 ──
npc('boatman', (p) => {
  place(p, human(['........', '........', '........', '........', '........', '.KHSSSSS']), { K, H: '#c8c4cc', S: '#d09468', s: '#96603f', E: K, C: '#3f7a8a', c: '#2c5866', b: '#c9a060', N: '#6e5038', n: '#4e3826', B: '#d09468' }, 0, 0);
  // 尖頂大斗笠
  p.rows(mirror(['............K', '..........KKY', '.........KYYY', '.......KKYYyY', '.....KKYYYYyY', '...KKYYyYYYyY', '.KKYYYYyYYYYy', 'KyyyyyyyyyyyY', '.KKKKKKKKKKKK']), { K, Y: '#dcbc7c', y: '#a8863f' }, 3, 8);
  p.rect(13, 20, 6, 1, '#e4e1ea').rect(14, 21, 4, 2, '#e4e1ea');
  // 船槳
  p.rect(6, 17, 3, 1, '#8a5a34').rect(7, 18, 1, 8, '#a8703c').rect(6, 25, 3, 6, '#a8703c').rect(6, 25, 1, 6, '#7a4a2c').rect(8, 23, 3, 2, '#d09468');
});
npc('auntie', (p) => {
  place(p, human(['.....KKK', '...KKHHH', '..KHHHHH', '.KHHHHHH', '.KHHHHSS', '.KHSSSSS']), { K, H: '#2f262c', S: '#f0c09a', s: '#c98a5f', E: K, C: '#c2453a', c: '#8e2e2a', b: '#8e2e2a', N: '#3a5f94', n: '#28456e', B: '#2b2430' }, 0, 0);
  p.rows(['.KKKK.', 'KHhHHK', 'KHHHHK'], { K, H: '#2f262c', h: '#55444c' }, 13, 8);
  // 朱槿花戴在（畫面）左邊
  p.rows(['.RR.', 'RRRR', 'RYRR', '.RRg', 'gG..'], { R: '#e8453c', Y: '#f7d45a', g: '#4a8a4c', G: '#5fa858' }, 6, 12);
  p.rect(12, 25, 8, 4, '#f6f4ee').rect(12, 28, 8, 1, '#c9c4d0').rect(15, 25, 2, 2, '#c9c4d0').rect(11, 25, 1, 1, '#f0c09a');
});
npc('vendor', (p) => {
  place(p, human(['.....KKK', '...KKWWW', '..KWWWWW', '.KWWWwww', '.KwwwWWW', '.KHSSSSS']), { K, W: '#f3ead6', w: '#cbbd9c', H: '#3a2c28', S: '#ecb98f', s: '#bf835c', E: K, C: '#e4b244', c: '#b0822c', b: '#8a6424', N: '#66704a', n: '#485034', B: '#2b2430' }, 0, 0);
  // 頭巾的結在（畫面）右邊
  p.rows(['..WW', 'WWWw', '.WWW', '..wW'], { W: '#f3ead6', w: '#cbbd9c' }, 23, 14);
  // 左手提一串粽子
  p.rect(7, 21, 1, 3, '#a8804a').rect(8, 22, 3, 2, '#ecb98f').rows(['..g.g..', '.gGgGg.', 'gGGgGGg', '..gGg..', '.gGGGg.'], { g: '#7ab05a', G: '#3f7a3c' }, 4, 24);
});
npc('letter', (p) => { p.rect(9, 21, 14, 9, '#fff6dc').rect(9, 29, 14, 1, '#d9c9a4').rect(11, 23, 7, 1, '#8a7a72').rect(11, 25, 9, 1, '#8a7a72').rect(11, 27, 5, 1, '#8a7a72').rect(19, 22, 3, 3, '#e2453c').outline(K); });
npc('altar', (p) => {
  for (let y = 0; y < 6; y++) p.rect(8 - y, 8 + y, 16 + y * 2, 1, y % 2 ? '#d06a3c' : '#ee9058');
  p.rect(6, 14, 20, 14, '#b8604a').rect(10, 16, 12, 12, '#4a2028').rect(12, 21, 8, 5, '#fff6dc').rect(13, 23, 5, 1, '#8a7a72').rect(4, 28, 24, 3, '#a89a88').rect(8, 25, 2, 3, '#f0bd4a').rect(22, 25, 2, 3, '#f0bd4a').outline(K);
});
// ── 第三夜：府城的街坊 ──
npc('teaman', (p) => {
  place(p, human(['.....KKK', '...KKSSS', '..KSSSSS', '.KHSSSSS', 'KHHSSSSS', '.KHSSSSS']), { K, H: '#e4e1ea', S: '#f0c09a', s: '#c98a5f', E: K, C: '#a87848', c: '#d9c8a4', b: '#7a5230', N: '#443a36', n: '#302826', B: '#2b2430' }, 0, 0);
  // 頭頂反光、白眉、連著鬢角的白鬍子
  p.rect(12, 13, 2, 1, '#fbe0c4').rect(11, 17, 2, 1, '#e4e1ea').rect(19, 17, 2, 1, '#e4e1ea');
  p.rect(11, 20, 2, 1, '#e4e1ea').rect(19, 20, 2, 1, '#e4e1ea').rect(14, 20, 4, 1, '#f6f4ee').rect(12, 21, 8, 1, '#e4e1ea').rect(14, 22, 4, 1, '#e4e1ea').rect(15, 23, 2, 1, '#c8c4d0').rect(15, 21, 2, 1, '#c98a5f');
  // 腰帶
  p.rect(12, 26, 8, 1, '#d9c8a4').rect(12, 27, 1, 2, '#d9c8a4');
  // 左手提茶壺、右手端茶碗
  p.rows(['....a...', '...AAA..', 'A.AAAAAa', 'AAAaAA.a', '.AAAAAAa', '..aaaa..'], { A: '#8e4a32', a: '#5e2e20' }, 1, 21).rect(9, 23, 2, 2, '#f0c09a');
  p.rect(17, 23, 4, 1, '#c98a3c').rect(17, 24, 4, 1, '#f6f4ee').rect(18, 25, 2, 1, '#d8d5dc').rect(20, 25, 2, 1, '#f0c09a');
});
npc('neighbor', (p) => {
  place(p, human(['.....KKK', '...KKTTT', '..KTTTTT', '.KTTTTTT', '.KTTTHHH', '.KTTHSSS']), { K, T: '#34609c', H: '#4a464e', S: '#ecc09c', s: '#bf8a68', E: K, C: '#8496b0', c: '#64748e', b: '#4e5c74', N: '#5e4234', n: '#443026', B: '#2b2430' }, 0, 0);
  // 頭巾垂到肩膀，在下巴打結
  for (const x of [8, 22]) p.rect(x, 17, 2, 4, '#34609c').rect(x === 8 ? 7 : 24, 17, 1, 5, K);
  p.rect(9, 20, 3, 2, '#34609c').rect(20, 20, 3, 2, '#34609c').rect(8, 21, 1, 1, K).rect(23, 21, 1, 1, K);
  for (const [x, y] of [[12, 13], [16, 12], [20, 14], [10, 15], [14, 14], [9, 18], [22, 19], [18, 14], [10, 20], [21, 20]]) p.set(x, y, '#dfe8f4');
  p.rect(14, 21, 4, 1, '#34609c').rect(15, 22, 2, 2, '#264a7c').rect(17, 24, 2, 2, '#ecc09c');
  // 左手提著熄掉的油燈
  p.rows(['.KKK.', 'K...K', '.bbb.', 'b...b', 'bwKwb', 'bw.wb', '.bbb.', 'bbbbb'], { K: '#5a4634', b: '#6e5440', w: '#d9d2c0' }, 4, 23).rect(9, 24, 2, 1, '#ecc09c');
});
npc('watchman', (p) => {
  place(p, human(['.....KKK', '...KKNNN', '..KNNnNN', '.KNNnNNN', '.KRRRRRR', '.KHSSSSS']), { K, H: '#2b2024', R: '#d0343a', S: '#e0a87c', s: '#a87048', E: K, C: '#2f4a80', c: '#20345c', b: '#20345c', N: '#30487c', n: '#22345c', B: '#2b2024' }, 0, 0);
  // 額帶兩側的飄帶、皺眉、大喊的嘴
  p.rows(['.RR', 'RRr', 'RR.', 'r..'], { R: '#d0343a', r: '#96283a' }, 6, 15).rows(['RR.', 'rRR', '.RR', '..r'], { R: '#d0343a', r: '#96283a' }, 23, 15);
  p.rect(11, 17, 2, 1, K).rect(19, 17, 2, 1, K).rect(14, 20, 4, 1, '#8e2e2a');
  p.rect(12, 25, 8, 1, '#d0343a').rect(18, 26, 1, 2, '#d0343a').rect(11, 27, 1, 1, K);
  // 左手銅鑼、右手木槌
  p.rows(['...aaa..', '..a...a.', '..OOOO..', '.OYYYYO.', 'OYYyyYYO', 'OYyOOyYO', 'OYyOOyYO', 'OYYyyYYO', '.OYYYYO.', '..OOOO..'], { a: '#8a5a34', O: '#a8762c', Y: '#f0bd4a', y: '#d08f2c' }, 2, 20);
  p.rect(23, 23, 2, 2, '#e0a87c').rect(25, 20, 1, 5, '#a8703c').rect(24, 17, 5, 3, '#7a4a2c').rect(24, 17, 5, 1, '#a8703c');
});
npc('teller', (p) => {
  place(p, human(['.....KKK', '...KKHHH', '..KHHhHH', '.KHHHHSS', '.KHHSSSS', '.KHSSSSS']), { K, H: '#2b2226', h: '#4a3c42', S: '#f2c49c', s: '#c98a5f', E: K, C: '#3f9450', c: '#e8e6ee', b: '#2c6c3a', N: '#3f9450', n: '#2c6c3a', B: '#2b2024' }, 0, 0);
  // 兩撇鬍子、張嘴、垂在左肩的長辮
  p.rect(14, 20, 1, 1, '#2b2024').rect(17, 20, 1, 1, '#2b2024').rect(15, 21, 2, 1, '#c2453a');
  p.rect(8, 20, 2, 2, '#2b2226').rect(7, 22, 2, 2, '#2b2226').rect(6, 24, 2, 1, '#c2453a').rect(5, 25, 2, 2, '#2b2226').rect(8, 21, 1, 1, '#55444c').rect(7, 23, 1, 1, '#55444c');
  // 長衫蓋到膝蓋
  p.rect(12, 27, 8, 2, '#3f9450').rect(12, 28, 8, 1, '#2c6c3a').rect(11, 27, 1, 2, K).rect(20, 27, 1, 2, K);
  // 胸前打開的摺扇
  p.rows(['..WWWWW..', '.WwWwWwW.', 'WwWwWwWwW', '.WWwWwWW.', '...bbb...'], { W: '#f6f4ee', w: '#c9c4d0', b: '#7a4a2c' }, 12, 22);
});
await Promise.all(saves);
console.log(`小人完成：${saves.length} 組`);
