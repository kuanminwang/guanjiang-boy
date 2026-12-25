import { lang, takeResume, tr } from '../i18n';
import Phaser from 'phaser';
import '@fontsource/noto-sans-tc/500.css';
import characters from '../data/characters.json';
import { ITEM_IDS, RELIC_IDS } from '../systems/items';
import { loadGame } from '../state';
import { FAMILY } from '../ui';
import { EFFECTS, SONGS } from '../systems/music';

const CINE = ['boss_chair_scared', 'boss_lintou', 'boss_chen', 'chair_calm', 'lintou_calm', 'chen_calm', 'oil_lamp'];
/** 有原畫的道具與老物件 */
/** 同一個人的另一種表情 */
const MOODS = ['boy_sad', 'boss_chair_scared', 'kid_a_scared', 'kid_b_scared'];
const ART_ITEMS = [...ITEM_IDS, ...RELIC_IDS];
/** 標記 portrait: false 的角色還沒有立繪，對話時只顯示名牌 */
const hasPortrait = (id: string) => !('portrait' in characters[id as keyof typeof characters]);

export class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }

  preload(): void {
    this.load.on('loaderror', (f: Phaser.Loader.File) => console.error(tr('素材載入失敗：{0}，請執行 npm run art 或 npm run audio', f.key)));
    this.showLoading();
    for (const k of SONGS) this.load.audio(k, [`assets/audio/${k}.opus`, `assets/audio/${k}.mp3`]);
    for (const k of EFFECTS) this.load.audio(k, [`assets/audio/${k}.ogg`, `assets/audio/${k}.mp3`]);
    for (const id of Object.keys(characters)) {
      if (id !== 'boy') this.load.spritesheet(id, `assets/sprites/${id}.png`, { frameWidth: 32, frameHeight: 32 });
      if (hasPortrait(id)) this.load.image(`portrait_${id}`, `assets/portraits/${id}.webp`);
    }
    for (const k of MOODS) this.load.image(`portrait_${k}`, `assets/portraits/${k}.webp`);
    for (const k of ['welcome', 'title', 'ending']) this.load.image(`screen_${k}`, `assets/screens/${k}.webp`);
    for (const id of CINE) this.load.image(`cine_${id}`, `assets/cine/${id}.webp`);
    for (const id of ART_ITEMS) { this.load.image(`item_${id}`, `assets/map/item_${id}.png`); this.load.image(`art_${id}`, `assets/items/${id}.webp`); }
    this.load.spritesheet('boy_plain', 'assets/sprites/boy_plain.png', { frameWidth: 32, frameHeight: 32 });
    for (const id of ['neighbor', 'teaman', 'watchman', 'teller']) this.load.image(`${id}_back`, `assets/sprites/${id}_back.png`);
    this.load.spritesheet('tiles', 'assets/map/tiles.png', { frameWidth: 16, frameHeight: 16 });
    for (const k of ['tree', 'wall', 'burner', 'lantern', 'temple', 'oil', 'prints', 'note', 'house', 'shrine', 'schoolhouse', 'board', 'desk', 'stove', 'lamp', 'lyrics', 'register', 'mat', 'boathouse', 'boat', 'stall', 'pandanus', 'oldtree', 'stonetable', 'ledger', 'manor', 'yamen', 'well', 'tabletstand', 'loom', 'bed', 'bench', 'placard', 'silver', 'bolt', 'petition', 'stones', 'tablet', 'teastand', 'offering']) this.load.image(k, `assets/map/${k}.png`);
  }

  /** 載入畫面：小男孩一直往前走，數字跟在他身後 */
  private showLoading(): void {
    const { width, height } = this.scale, x = width / 2, y = height / 2, u = height / 720;
    const percent = this.add.text(x + 10 * u, y, '0%', { fontFamily: 'sans-serif', fontStyle: 'bold', fontSize: `${64 * u}px`, color: '#f6dfa4' }).setOrigin(0, 0.5);
    this.load.on('progress', (v: number) => percent.setText(`${Math.round(v * 100)}%`));
    // 最先載入小男孩，載好就開始走
    this.load.spritesheet('boy', 'assets/sprites/boy.png', { frameWidth: 32, frameHeight: 32 });
    this.load.once('filecomplete-spritesheet-boy', () => {
      this.anims.create({ key: 'loading', frameRate: 8, repeat: -1, frames: this.anims.generateFrameNumbers('boy', { frames: [7, 6, 8, 6] }) });
      this.add.sprite(x - 90 * u, y - 14 * u, 'boy').setScale(6 * u).play('loading');
      // 腳下的地磚往後退，看起來一直在前進
      for (let i = 0; i < 6; i++) {
        const stone = this.add.rectangle(x - 190 * u + i * 34 * u, y + 88 * u, 20 * u, 5 * u, 0x6b5a4a).setAlpha(0.8);
        this.tweens.add({ targets: stone, x: `+=${34 * u}`, duration: 380, repeat: -1 });
      }
    });
  }

  async create(): Promise<void> {
    // 世界用鄰近取樣維持像素感；立繪用平滑取樣保留原畫細節
    for (const id of [...Object.keys(characters).filter(hasPortrait), ...MOODS]) this.textures.get(`portrait_${id}`).setFilter(Phaser.Textures.FilterMode.LINEAR);
    for (const id of CINE) this.textures.get(`cine_${id}`).setFilter(Phaser.Textures.FilterMode.LINEAR);
    for (const id of ART_ITEMS) this.textures.get(`art_${id}`).setFilter(Phaser.Textures.FilterMode.LINEAR);
    for (const k of ['welcome', 'title', 'ending']) this.textures.get(`screen_${k}`).setFilter(Phaser.Textures.FilterMode.LINEAR);
    // 方塊字的字型整份載入：玩家的名字可能用到任何字；拼音文字只需要幾個小檔
    const wanted = ['en', 'de', 'vi'].includes(lang()) ? document.fonts.load(`500 20px "${FAMILY}"`, 'Aäßạẽơưđ“”…→▶◆') : Promise.all([...document.fonts].filter((f) => f.family.replaceAll('"', '') === FAMILY).map((f) => f.load()));
    await wanted.catch(() => console.warn(tr('字型載入失敗，改用系統字型')));
    for (const sheet of ['boy', 'boy_plain']) for (const [dir, a] of [['down', 0], ['up', 3], ['side', 6]] as const) {
      this.anims.create({ key: `${sheet}-${dir}`, frameRate: 8, repeat: -1, frames: this.anims.generateFrameNumbers(sheet, { frames: [a + 1, a, a + 2, a] }) });
    }
    // 剛換完語言：直接回到原本的地方
    const place = takeResume();
    if (place === 'world') { loadGame(); this.scene.start('world'); } else this.scene.start(place ?? 'welcome');
  }
}
