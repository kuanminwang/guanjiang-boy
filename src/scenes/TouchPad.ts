import { tr } from '../i18n';
import Phaser from 'phaser';
import { drawPlaque } from '../frame';
import { sfx } from '../sound';
import { isTouch, onTouchChange } from '../touch';
import { atLeast } from '../systems/story';
import { fit, RES, INK, TEXT, VIEW } from '../ui';
import { state } from '../state';
import type { WorldScene } from './WorldScene';

/** 搖桿平常停放的位置，以及推到底的半徑 */
const HOME = { x: 158, y: 556 }, REACH = 78;
/** 左半邊、角色面板以下，手指按在哪裡，搖桿就在哪裡 */
const AREA = { right: 620, top: 190 };
const ACTION = { x: 1140, y: 566, r: 74 };

/** 手機操作：左手搖桿、右手互動，右上角是線索簿、圖鑑、背包與選單 */
export class TouchPad {
  private readonly layer: Phaser.GameObjects.Container;
  private readonly base: Phaser.GameObjects.Graphics;
  private readonly knob: Phaser.GameObjects.Graphics;
  private readonly action: Phaser.GameObjects.Container;
  private readonly shortcuts: { box: Phaser.GameObjects.Container; from: 'look' | 'fight' | null }[];
  private finger: number | null = null;
  private center = { ...HOME };

  constructor(private readonly scene: Phaser.Scene, private readonly world: WorldScene) {
    const { add, input } = scene;
    this.base = add.graphics(HOME).fillStyle(0x1d0f0d, 0.45).fillCircle(0, 0, 104).lineStyle(4, 0xc39a61, 0.8).strokeCircle(0, 0, 104).lineStyle(2, 0xc39a61, 0.35).strokeCircle(0, 0, 60);
    this.base.fillStyle(0xf8dfae, 0.6);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); this.base.fillTriangle(c * 94, s * 94, c * 78 - s * 12, s * 78 + c * 12, c * 78 + s * 12, s * 78 - c * 12); }
    this.knob = add.graphics(HOME).fillStyle(0x7d2626, 0.95).fillCircle(0, 0, 44).lineStyle(4, 0xf0bd4a, 1).strokeCircle(0, 0, 44).fillStyle(0xffffff, 0.12).fillCircle(-10, -12, 22);
    const disc = add.graphics().fillStyle(0x7d2626, 0.92).fillCircle(0, 0, ACTION.r).lineStyle(5, 0xf0bd4a, 1).strokeCircle(0, 0, ACTION.r).lineStyle(2, 0xf0bd4a, 0.5).strokeCircle(0, 0, ACTION.r - 10);
    this.action = add.container(ACTION.x, ACTION.y, [disc, fit(add.text(0, 0, tr('互動'), { ...TEXT, fontSize: '38px', color: INK.text }), 122).setOrigin(0.5).setStroke('#2a1410', 5)]);
    disc.setInteractive(new Phaser.Geom.Circle(0, 0, ACTION.r + 16), Phaser.Geom.Circle.Contains).on('pointerdown', () => world.interact());

    const button = (i: number, label: string, from: 'look' | 'fight' | null, run: () => void) => {
      const w = 104, h = 58, plate = drawPlaque(add.graphics(), -w / 2, -h / 2, w, h, 0.7);
      plate.setInteractive(new Phaser.Geom.Rectangle(-w / 2, -h / 2 - 6, w, h + 12), Phaser.Geom.Rectangle.Contains).on('pointerdown', () => { sfx('select'); run(); });
      return { box: add.container(VIEW.width - 68 - i * 112, 104, [plate, fit(add.text(0, 0, label, { ...TEXT, fontSize: '25px', color: INK.text }), 90).setOrigin(0.5)]), from };
    };
    this.shortcuts = [
      button(0, tr('選單'), null, () => world.openMenu()), button(1, tr('線索簿'), 'look', () => world.openNotebook()),
      button(2, tr('圖鑑'), 'fight', () => world.openBestiary()), button(3, tr('背包'), 'fight', () => world.openBag()),
    ];
    this.layer = add.container(0, 0, [this.base, this.knob, this.action, ...this.shortcuts.map((s) => s.box)]);

    input.on('pointerdown', (p: Phaser.Input.Pointer, over: unknown[]) => {
      const at = { x: p.x / RES, y: p.y / RES };
      if (!isTouch() || over.length || this.finger !== null || at.x > AREA.right || at.y < AREA.top) return;
      this.finger = p.id;
      this.center = { x: Math.max(110, at.x), y: Math.min(VIEW.height - 110, at.y) };
      this.follow(at);
    });
    input.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.id === this.finger) this.follow({ x: p.x / RES, y: p.y / RES }); });
    for (const e of ['pointerup', 'pointerupoutside', 'gameout']) input.on(e, (p?: Phaser.Input.Pointer) => { if (e === 'gameout' || p?.id === this.finger) this.release(); });
    const off = onTouchChange(() => this.refresh());
    // 來電或切換程式時手指不會有放開的事件
    const blur = () => this.release();
    window.addEventListener('blur', blur);
    window.addEventListener('pointercancel', blur);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { off(); this.release(); window.removeEventListener('blur', blur); window.removeEventListener('pointercancel', blur); });
    this.refresh();
  }

  refresh(): void {
    this.layer.setVisible(isTouch());
    for (const { box, from } of this.shortcuts) box.setVisible(!from || atLeast(state.progress, from));
    if (!isTouch()) this.release();
  }

  update(): void {
    // 對話、選單或劇情演出時放開搖桿，也不收點擊
    const { playable } = this.world;
    this.scene.input.enabled = playable;
    if (!playable && this.finger !== null) this.release();
    this.action.setAlpha(this.world.hasTarget ? 1 : 0.4);
  }

  private follow({ x, y }: { x: number; y: number }): void {
    const dx = x - this.center.x, dy = y - this.center.y, far = Math.hypot(dx, dy), k = far > REACH ? REACH / far : 1;
    this.world.stick = { x: (dx * k) / REACH, y: (dy * k) / REACH };
    this.base.setPosition(this.center.x, this.center.y);
    this.knob.setPosition(this.center.x + dx * k, this.center.y + dy * k);
  }

  private release(): void {
    this.finger = null;
    this.world.stick = { x: 0, y: 0 };
    this.base.setPosition(HOME.x, HOME.y);
    this.knob.setPosition(HOME.x, HOME.y);
  }
}
