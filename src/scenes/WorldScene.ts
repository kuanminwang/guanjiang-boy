import { tr } from '../i18n';
import Phaser from 'phaser';
import { mapSong } from '../systems/music';
import { music, sfx } from '../sound';
import { restore, save, state, unlockedSummons } from '../state';
import * as story from '../story';
import type { World } from '../storyKit';
import type { EnemyId, Result, SkillId } from '../systems/battle';
import type { Line } from '../systems/dialogue';
import { BOSSES, FORMATIONS } from '../systems/bosses';
import type { FinaleBoss } from './FinaleScene';
import { BOY_SPOT, MusterAct, SPOTS } from './MusterAct';
import { ITEMS, RELIC_HP, RELIC_IDS, SET_SP, collect, foundRelics, isRelic, known, pickUp, spoken, type ItemId, type RelicId } from '../systems/items';
import { ArriveAct } from './ArriveAct';
import { GateAct, type GateStep } from './GateAct';
import { ShrineAct, type ShrineStep } from './ShrineAct';
import { StreetAct } from './StreetAct';
import { MAPS, keyOf, visibleActors, revive, type ActorDef, type Border, type ExitDef, type MapDef } from '../systems/maps';
import { autoRun } from '../settings';
import { facingFrom, stickInput, velocityFrom, type Facing } from '../systems/movement';
import type { MapId } from '../systems/save';
import { CLUES, TRAILS, atLeast, takeStep, visibleClues, within, type ClueId } from '../systems/story';
import { RES, TEXT, ZOOM, mosaic } from '../ui';

const TILE = 16;
const SPEED = 82, RUN = 1.6;
const TALK_RANGE = 34;
/** 煞影在這個距離內，才需要告訴玩家「現在是安全的」 */
const WARD_RANGE = 170;
/** 煞影被打倒後，過多少毫秒重新出現（對戰、對話與選單中不計時） */
const REVIVE_AFTER = 30000;
/** 撿過的道具過多久再出現 */
const ITEM_AFTER = 90000;
const CHASE = { sight: 64, leash: 60, speed: 40, roam: 14 };
const TINTS = { night: 0x8f94cf, indoor: 0xa89cc0, dawn: 0xffe2c8 };
const INTERACTIVE_OBJECT_HEIGHT = 16;
type Keys = Record<'W' | 'A' | 'S' | 'D' | 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'E' | 'SPACE' | 'SHIFT' | 'TAB' | 'ESC' | 'Q' | 'B', Phaser.Input.Keyboard.Key>;
type Sprite = Phaser.Physics.Arcade.Sprite;

interface ResumeData { result?: Result; enemy?: EnemyId; choice?: number; solved?: boolean; retry?: boolean }
interface Actor { def: ActorDef; key: string; sprite: Sprite }
interface Target { name: string; x: number; y: number; height: number; clue?: ClueId }

/** 俯視角像素地圖。角色座標即腳底位置，依 y 值決定前後。劇情由 story.ts 決定。 */
export class WorldScene extends Phaser.Scene implements World {
  private map!: MapDef;
  private player!: Sprite;
  private actors: Actor[] = [];
  private people!: Phaser.Physics.Arcade.Group;
  private ghosts!: Phaser.Physics.Arcade.Group;
  private marks: Phaser.GameObjects.Image[] = [];
  private clueSprites: Phaser.GameObjects.Image[] = [];
  /** 戰後無敵剩餘毫秒。用倒數而不用時刻：場景暫停時 time.now 會停住，對戰一久就過期 */
  private safeFor = 0;
  /** 剛逃離的煞影：玩家走出牠的視線之前，牠不會再追也不會再開戰 */
  private escaped: string | null = null;
  private fighting = '';
  /** 指出線索位置的箭頭 */
  private arrows: Phaser.GameObjects.Graphics[] = [];
  private leaving = false;
  /** 手機搖桿目前推的方向，由 HUD 寫入 */
  stick = { x: 0, y: 0 };
  private target: Target | undefined;
  /** 正在地圖上演出劇情，玩家暫時不能動 */
  private act: ArriveAct | GateAct | MusterAct | ShrineAct | StreetAct | null = null;
  /** 現身後留在地圖上的官將 */
  private companion: ArriveAct | null = null;
  private items: { key: string; id: ItemId | RelicId; image: Phaser.GameObjects.Image }[] = [];
  private fullNotice = 0;
  /** 在地圖上走動的累計時間，與每隻煞影被打倒的時刻；換地圖也接著算 */
  private clock = 0;
  private fallen = new Map<string, number>();
  private water: Phaser.GameObjects.Rectangle | null = null;
  /** 對話、選項或謎題結束後要做的事 */
  private after: ((data: ResumeData) => void) | null = null;
  private keys!: Keys;
  private facing: Facing = 'down';
  private ward!: Phaser.GameObjects.Graphics;
  private bubble!: Phaser.GameObjects.Container;

  constructor() { super('world'); }

  /** 小男孩在畫面上的位置（以 1280×720 計） */
  playerOnScreen(): { x: number; y: number } {
    const { worldView } = this.cameras.main;
    return { x: (this.player.x - worldView.x) * ZOOM, y: (this.player.y - worldView.y) * ZOOM };
  }

  create({ reveal = false }: { reveal?: boolean } = {}): void {
    if (reveal) mosaic(this, 'in', 900);
    this.map = MAPS[state.map];
    this.actors = [];
    this.marks = [];
    this.clueSprites = [];
    this.arrows = [];
    this.items = [];
    this.safeFor = 0;
    this.escaped = null;
    this.leaving = false;
    this.target = undefined;
    this.act = null;
    this.companion = null;
    this.after = null;
    const { map } = this, width = map.cols * TILE, height = map.rows * TILE;
    this.drawGround();
    const solids = this.physics.add.staticGroup();
    const block = (x: number, y: number, w: number, h: number) => solids.add(this.add.zone(x + w / 2, y + h / 2, w, h));
    for (const p of map.props) {
      if (p.kind === 'lantern' || p.kind === 'lamp') this.drawGlow(p.x, p.y);
      this.add.image(p.x, p.y, p.kind).setOrigin(0.5, 1).setDepth(p.y);
      block(p.x - p.bw / 2, p.y - p.bh, p.bw, p.bh);
    }
    for (const w of map.walls) {
      for (let i = 0; i < w.n; i++) this.add.image((w.x + i) * TILE, (w.y + 1) * TILE, 'wall').setOrigin(0, 1).setDepth((w.y + 1) * TILE);
      block(w.x * TILE, w.y * TILE, w.n * TILE, TILE);
    }
    if (map.border) this.plantBorder(width, height, map.border);
    for (const b of map.blocks) block(b.x, b.y, b.w, b.h);

    const start = state.pos ?? (state.progress.stage === 'arrive' && map.entrance ? map.entrance : map.spawn);
    this.facing = start.y > height * 0.6 && ['village', 'school', 'alley', 'house', 'court', 'hall'].includes(state.map) ? 'up' : 'down';
    this.water = map.tide ? this.add.rectangle(map.tide.x, map.tide.y, map.tide.w, map.tide.h, 0x3f86b8, 0.75).setOrigin(0).setDepth(-50) : null;
    this.player = this.physics.add.sprite(start.x, start.y, this.sheet, 0);
    this.setUpActor(this.player);
    this.ward = this.add.graphics().setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    for (const [w, a] of [[36, 0.28], [28, 0.34], [18, 0.4]]) this.ward.fillStyle(0xffa81e, a).fillEllipse(0, 0, w, w * 0.45);
    this.ward.lineStyle(1.5, 0xffc23c, 1).strokeEllipse(0, 0, 30, 13);
    this.people = this.physics.add.group();
    this.ghosts = this.physics.add.group();
    this.physics.add.collider(this.player, solids);
    this.physics.add.collider(this.player, this.people);
    this.physics.add.overlap(this.player, this.ghosts, (_p, ghost) => {
      const actor = this.actors.find((a) => a.sprite === ghost);
      if (actor && !this.act && this.safeFor <= 0 && actor.key !== this.escaped) this.battle(actor.def.id as EnemyId, actor.key);
    });
    this.syncObjects();
    const friend = story.escort(state.map);
    if (friend) this.companion = new ArriveAct(this, friend, this.freeSpot());
    const tint = this.isDawn ? TINTS.dawn : TINTS[map.tint];
    this.add.rectangle(0, 0, width, height, tint).setOrigin(0).setDepth(8000).setBlendMode(Phaser.BlendModes.MULTIPLY);

    const mark = this.add.graphics();
    mark.fillStyle(0x1c1826).fillRect(-7, -12, 14, 10).fillRect(-2, -2, 4, 2);
    mark.fillStyle(0xf6f1e4).fillRect(-6, -11, 12, 8).fillRect(-1, -3, 2, 2);
    mark.fillStyle(0xc22e35).fillRect(-4, -8, 2, 2).fillRect(-1, -8, 2, 2).fillRect(2, -8, 2, 2);
    this.bubble = this.add.container(0, 0, [mark]).setDepth(9000).setVisible(false);

    this.cameras.main.setBackgroundColor('#14111c').setZoom(ZOOM * RES).setBounds(0, 0, width, height).setRoundPixels(true).startFollow(this.player, true, 1, 1, 0, 12);
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE,SHIFT,TAB,ESC,Q,B') as Keys;
    const resume = (_s: unknown, data?: ResumeData) => this.onResume(data ?? {});
    this.events.on(Phaser.Scenes.Events.RESUME, resume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.events.off(Phaser.Scenes.Events.RESUME, resume); this.scene.stop('hud'); });
    this.scene.launch('hud');
    this.playMusic();
    this.cameras.main.fadeIn(450, 11, 13, 24);
    this.time.delayedCall(500, () => { if (!this.leaving && !this.scene.isPaused()) story.onEnter(this, state.map); });
  }

  update(_time: number, delta: number): void {
    if (this.leaving || this.act) return;
    this.safeFor = Math.max(0, this.safeFor - delta);
    const k = this.keys;
    const s = stickInput(this.stick), pace = k.SHIFT.isDown !== autoRun() ? RUN : 1;
    const v = velocityFrom({
      left: s.left || k.A.isDown || k.LEFT.isDown, right: s.right || k.D.isDown || k.RIGHT.isDown,
      up: s.up || k.W.isDown || k.UP.isDown, down: s.down || k.S.isDown || k.DOWN.isDown,
    }, SPEED * pace);
    this.player.anims.timeScale = pace;
    this.player.setVelocity(v.x, v.y);
    this.facing = facingFrom(v, this.facing);
    if (v.x || v.y) this.player.anims.play(`${this.sheet}-${this.facing === 'left' || this.facing === 'right' ? 'side' : this.facing}`, true);
    else this.standStill();
    this.player.setFlipX(this.facing === 'right');
    this.player.setDepth(this.player.y);
    this.clock += delta;
    this.reviveGhosts();
    this.updateItems();
    if (this.scene.isPaused()) return;
    this.showWard();
    this.moveActors();
    this.moveTide();

    if (this.checkSteps() || this.checkExits(v)) return;
    if (Phaser.Input.Keyboard.JustDown(k.ESC)) { this.openMenu(); return; }
    if (Phaser.Input.Keyboard.JustDown(k.Q)) { this.openBestiary(); return; }
    if (Phaser.Input.Keyboard.JustDown(k.B)) { this.openBag(); return; }
    if (Phaser.Input.Keyboard.JustDown(k.TAB)) { this.openNotebook(); return; }
    const target = this.target = this.nearestTarget();
    this.bubble.setVisible(!!target);
    if (!target) { this.arrows.forEach((a) => a.setVisible(true)); return; }
    for (const a of this.arrows) a.setVisible(!target.clue || a.x !== target.x);
    this.bubble.setPosition(target.x, target.y - target.height + (Math.floor(this.time.now / 350) % 2));
    if (Phaser.Input.Keyboard.JustDown(k.E) || Phaser.Input.Keyboard.JustDown(k.SPACE)) this.interact();
  }

  /** 玩家現在能不能走動和操作 */
  get playable(): boolean { return !this.leaving && !this.act && !this.scene.isPaused(); }
  get hasTarget(): boolean { return !!this.target; }

  /** 和面前的人說話，或查看面前的東西 */
  interact(): void {
    const { target } = this;
    if (!this.playable || !target) return;
    this.target = undefined;
    if (target.clue) { sfx('clue'); story.onClue(this, target.clue); }
    else story.onTalk(this, target.name);
  }

  openNotebook(): void {
    if (!this.playable || !atLeast(state.progress, 'look')) return;
    this.halt();
    this.scene.launch('notebook');
  }

  openBestiary(): void {
    if (!this.playable || !atLeast(state.progress, 'fight')) return;
    this.halt();
    this.scene.launch('bestiary');
  }

  // ── 提供給劇情使用 ──
  talk(lines: Line[], after?: (choice?: number) => void, choices?: string[]): void {
    this.halt();
    this.after = after ? (data) => after(data.choice) : null;
    this.scene.launch('dialogue', { lines: spoken(state.progress, lines), choices });
  }

  /** 開啟選單前先存檔，從選單離開也不會遺失進度 */
  openMenu(): void {
    if (!this.playable) return;
    this.checkpoint();
    this.halt();
    this.scene.launch('pause');
  }

  openBag(): void {
    if (!this.playable || !atLeast(state.progress, 'fight')) return;
    this.halt();
    this.scene.launch('bag');
  }

  /** 記錄目前位置並存檔，同時更新地圖上的人與物 */
  found(id: ItemId | RelicId, lines: string[]): void {
    this.halt();
    this.scene.launch('find', { id, lines });
  }

  checkpoint(): void {
    state.pos = { x: Math.round(this.player.x), y: Math.round(this.player.y) };
    save();
    this.syncObjects();
    this.player.setTexture(this.sheet, 0);
    this.events.emit('progress');
  }

  battle(enemy: EnemyId, key: string = enemy): void {
    if (this.scene.isPaused() || this.scene.isActive('battle')) return;
    this.fighting = key;
    // 首領戰的難度以滿狀態為準，開戰前先補滿
    if (enemy.startsWith('boss_')) restore();
    this.halt();
    this.scene.launch('battle', { id: enemy, key });
  }

  puzzle(scene: 'chairs' | 'letters', done: (solved: boolean) => void): void {
    this.halt();
    this.after = (data) => done(!!data.solved);
    this.scene.launch(scene);
  }

  /** 首領說完話後，離開的動畫 */
  farewell(boss: FinaleBoss, after: () => void): void {
    this.halt();
    this.after = after;
    this.scene.launch('finale', { boss, done: () => this.scene.resume('world', {}) });
  }

  gate(step: GateStep, after: () => void): void {
    const cast = () => [...this.actors.filter((a) => a.def.id === 'ghost_redcap').map((a) => a.sprite), ...this.clueSprites, ...this.arrows];
    const act = this.act instanceof GateAct ? this.act : (this.act = new GateAct(this));
    this.player.setVelocity(0, 0);
    this.standStill();
    this.scene.setVisible(false, 'hud');
    cast().forEach((o) => o.setVisible(false));
    void act.play(step, this.player).then(() => {
      if (step === 'leave') {
        this.act = null;
        cast().forEach((o) => o.setVisible(true));
        this.cameras.main.startFollow(this.player, true, 1, 1, 0, 12);
        this.scene.setVisible(true, 'hud');
        this.input.keyboard!.resetKeys();
      }
      after();
    });
  }

  /** 街上亮燈、送牌位；演完後大家留在原地繼續說話 */
  street(after: () => void): void {
    const find = (id: string) => this.actors.find((a) => a.def.id === id)?.sprite, act = new StreetAct(this);
    this.act = act;
    this.player.setVelocity(0, 0);
    this.standStill();
    this.scene.setVisible(false, 'hud');
    this.bubble.setVisible(false);
    [...this.items.map((i) => i.image), ...this.arrows].forEach((o) => o.setVisible(false));
    void act.play({ boy: this.player, boySheet: this.sheet, watchman: find('watchman'), neighbor: find('neighbor'), teaman: find('teaman'), teller: find('teller') }).then(() => {
      this.act = null;
      this.scene.setVisible(true, 'hud');
      this.input.keyboard!.resetKeys();
      after();
    });
  }

  /** 節孝祠的上香儀式；結束後直接換場景，所以不必還原鏡頭 */
  shrine(step: ShrineStep, after: () => void): void {
    const act = this.act instanceof ShrineAct ? this.act : (this.act = new ShrineAct(this, this.player, this.sheet));
    this.player.setVelocity(0, 0);
    this.scene.setVisible(false, 'hud');
    this.bubble.setVisible(false);
    void act.play(step).then(after);
  }

  travel(map: MapId, pos: { x: number; y: number } | null, card?: string): void {
    if (this.leaving) return;
    this.leaving = true;
    this.player.setVelocity(0, 0);
    this.bubble.setVisible(false);
    if (!card) sfx('door');
    state.map = map;
    state.pos = pos && { ...pos };
    save();
    this.cameras.main.fadeOut(350, 11, 13, 24).once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(card ? 'card' : 'world', { card, reveal: false }));
  }

  // ── 內部 ──
  private get isDawn(): boolean { return state.progress.stage.endsWith('_dawn') && !state.progress.flags.includes('enshrined'); }
  /** 潮水是否漲起；退潮時沙灘上的東西才看得到 */
  private get highTide(): boolean { return !!this.map.tide && Math.floor(this.time.now / this.map.tide.period) % 2 === 0; }
  private moveTide(): void {
    if (!this.water) return;
    const high = this.highTide;
    this.water.setAlpha(Phaser.Math.Linear(this.water.alpha, high ? 1 : 0, 0.06));
    for (const a of this.actors) if (a.def.tidal) a.sprite.setAlpha(1 - this.water.alpha);
  }

  private get sheet(): string { return atLeast(state.progress, 'look') ? 'boy' : 'boy_plain'; }

  private standStill(): void {
    this.player.anims.stop();
    this.player.setFrame(this.facing === 'up' ? 3 : this.facing === 'down' ? 0 : 6);
  }

  /** 首領戰後：出陣的官將變成小人，聚在她身邊，接著說話 */
  muster(boss: FinaleBoss, after: () => void): void {
    const her = this.actors.find((a) => a.def.id === boss)!.sprite, act = new MusterAct(this), { seq } = FORMATIONS[BOSSES[boss]!.formation];
    // 站位上的竹椅先收走，免得擋住人
    const near = (o: { x: number; y: number }) => [BOY_SPOT, ...SPOTS[seq.length]].some(([dx, dy]) => Math.abs(o.x - her.x - dx) < 26 && Math.abs(o.y - her.y - dy) < 26);
    this.actors.filter((a) => a.def.id === 'chair' && near(a.sprite)).forEach((a) => a.sprite.setVisible(false));
    this.act = act;
    this.player.body!.reset(her.x + BOY_SPOT[0], her.y + BOY_SPOT[1]);
    this.player.setVelocity(0, 0);
    this.player.setTexture(this.sheet, 3); // 背面，抬頭看著她
    this.scene.setVisible(false, 'hud');
    this.bubble.setVisible(false);
    this.arrows.forEach((o) => o.setVisible(false));
    this.actors.filter((a) => a.def.id.startsWith('ghost_')).forEach((a) => a.sprite.setVisible(false));
    this.cameras.main.fadeIn(450, 0, 0, 0);
    void act.play(seq, her, this.player).then(() => {
      this.act = null;
      this.cameras.main.startFollow(this.player, true, 1, 1, 0, 12);
      after();
    });
  }

  // ── 官將現身 ──
  /** 主角身邊沒有被擋住的位置 */
  private freeSpot(): { x: number; y: number } {
    const { x, y } = this.player, { map } = this, hit = (px: number, py: number, b: { x: number; y: number; w: number; h: number }) => px > b.x - 13 && px < b.x + b.w + 13 && py > b.y - 2 && py < b.y + b.h + 6;
    const taken = (px: number, py: number) => map.blocks.some((b) => hit(px, py, b)) || map.props.some((p) => hit(px, py, { x: p.x - p.bw / 2, y: p.y - p.bh, w: p.bw, h: p.bh }))
      // 站在香爐、桌子這類東西後面，會被擋住半個身體
      || map.props.some((p) => p.y > py && p.y - this.textures.getFrame(p.kind).height < py - 4 && Math.abs(p.x - px) < this.textures.getFrame(p.kind).width / 2 + 10)
      || this.actors.some((a) => a.sprite.visible && Math.abs(a.sprite.x - px) < 24 && Math.abs(a.sprite.y - py) < 16);
    const tries = [[36, 0], [-36, 0], [36, -18], [-36, -18], [36, 18], [-36, 18], [0, -34], [0, 34]].map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
    return tries.find((s) => !taken(s.x, s.y)) ?? tries[0];
  }

  private stage(act: ArriveAct): void {
    this.act = act;
    this.player.setVelocity(0, 0);
    this.standStill();
    this.scene.setVisible(false, 'hud');
    this.bubble.setVisible(false);
  }

  arrive(id: SkillId, after: () => void): void {
    this.companion?.destroy();
    const spot = this.freeSpot(), act = this.companion = new ArriveAct(this, id, spot);
    this.facing = spot.x > this.player.x ? 'right' : spot.x < this.player.x ? 'left' : spot.y < this.player.y ? 'up' : 'down';
    this.player.setFlipX(this.facing === 'right');
    this.stage(act);
    void act.arrive(this.player).then(() => { this.act = null; after(); });
  }

  depart(after: () => void): void {
    const act = this.companion;
    if (!act) { after(); return; }
    this.stage(act);
    void act.leave(this.player).then(() => { this.companion = null; return this.backToPlayer(act); }).then(after);
  }

  guide(id: SkillId): void {
    const next = this.nextMark();
    if (!next) return;
    const act = this.companion ??= new ArriveAct(this, id, next);
    this.stage(act);
    void this.backToPlayer(act).then(() => this.leadOn());
  }

  private async backToPlayer(act: ArriveAct): Promise<void> {
    await act.release(this.player);
    this.cameras.main.startFollow(this.player, true, 1, 1, 0, 12);
    this.act = null;
    this.scene.setVisible(true, 'hud');
    this.input.keyboard!.resetKeys();
  }

  /** 下一個記號旁邊，不擋住腳印 */
  private nextMark(): { x: number; y: number } | null {
    const { stage, steps } = state.progress, trail = TRAILS[stage], point = trail?.map === state.map ? trail.points[steps.length] : undefined;
    return point ? { x: point.x + 24, y: point.y } : null;
  }

  private leadOn(): void {
    const next = this.nextMark();
    if (next) this.companion?.lead(next, this.player);
  }

  private playMusic(): void { music(mapSong(state.map, /_dawn$|^n3_end$/.test(state.progress.stage))); }

  private halt(): void {
    this.player.setVelocity(0, 0);
    this.standStill();
    this.bubble.setVisible(false);
    this.scene.setVisible(false, 'hud');
    this.scene.pause();
  }

  private onResume(data: ResumeData): void {
    // 首領戰後的收尾保持安靜
    if (!(data.result === 'win' && data.enemy?.startsWith('boss_'))) this.playMusic();
    this.input.keyboard!.resetKeys();
    this.scene.setVisible(true, 'hud');
    this.events.emit('progress');
    if (data.result && data.enemy) {
      this.safeFor = 2200; // 戰後短暫無敵，避免立刻再被碰到
      if (data.result === 'lose') this.player.body!.reset(this.map.spawn.x, this.map.spawn.y);
      if (data.result === 'flee') { this.escaped = this.fighting; this.checkpoint(); }
      else if (data.retry) { state.hero.charms = Math.max(state.hero.charms, 2); this.battle(data.enemy, this.fighting); }
      else story.onBattle(this, data.enemy, data.result === 'win');
      return;
    }
    const after = this.after;
    this.after = null;
    after?.(data);
  }

  private checkSteps(): boolean {
    for (const mark of this.marks) {
      if (Phaser.Math.Distance.Between(mark.x, mark.y - 4, this.player.x, this.player.y) > 12) continue;
      const done = takeStep(state.progress, Number(mark.name));
      this.checkpoint();
      if (done) story.onSteps(this); else this.leadOn();
      return done;
    }
    return false;
  }

  private checkExits(v: { x: number; y: number }): boolean {
    const { x, y } = this.player;
    const exit = this.map.exits?.find((e: ExitDef) => x > e.x && x < e.x + e.w && y >= e.y && y <= e.y + e.h && ({ up: v.y < 0, down: v.y > 0, left: v.x < 0, right: v.x > 0 })[e.face]);
    if (!exit) return false;
    if (story.canLeave(this, exit.to)) this.travel(exit.to, exit.at);
    return true;
  }

  /** 讓地圖上的角色、腳印與線索符合目前進度 */
  private syncObjects(): void {
    const p = state.progress;
    const wanted = visibleActors(this.map, p, state.settled, unlockedSummons());
    this.actors = this.actors.filter((a) => {
      if (wanted.includes(a.def)) return true;
      this.tweens.killTweensOf(a.sprite);
      // 先離開碰撞，再淡出
      a.sprite.disableBody(false, false);
      const runs = a.def.id.startsWith('kid_'); // 孩子是跑走的
      if (runs) this.tweens.add({ targets: a.sprite, x: a.sprite.x + (a.def.x < this.player.x ? -110 : 110), y: a.sprite.y + 24, duration: 900 });
      this.tweens.add({ targets: a.sprite, alpha: 0, delay: runs ? 550 : 0, duration: 350, onComplete: () => a.sprite.destroy() });
      return false;
    });
    for (const def of wanted) if (!this.actors.some((a) => a.def === def)) this.actors.push(this.addActor(def));

    for (const o of [...this.marks, ...this.clueSprites]) { this.tweens.killTweensOf(o); o.destroy(); }
    const put = (key: string, x: number, y: number) => {
      const image = this.add.image(x, y, key).setName(key).setOrigin(0.5, 1).setDepth(8001); // 高於夜色，保持明亮
      this.tweens.add({ targets: image, alpha: 0.7, duration: 500, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [3] });
      return image;
    };
    const trail = TRAILS[p.stage];
    this.marks = trail?.map === state.map ? trail.points.flatMap((m, i) => (p.steps.includes(i) || (trail.ordered && i !== p.steps.length) ? [] : [put(trail.image, m.x, m.y + 4).setName(String(i))])) : [];
    this.clueSprites = visibleClues(p, state.map).map((id) => put(id, CLUES[id].x!, CLUES[id].y!));
    this.arrows.forEach((a) => { this.tweens.killTweensOf(a); a.destroy(); });
    this.arrows = this.clueSprites.map(({ x, y }) => {
      const arrow = this.add.graphics({ x, y: y - 26 }).setDepth(8002);
      arrow.fillStyle(0x1c1826).fillRect(-6, -1, 12, 4).fillRect(-4, 3, 8, 2).fillRect(-2, 5, 4, 2);
      arrow.fillStyle(0xffd75a).fillRect(-5, 0, 10, 2).fillRect(-3, 2, 6, 2).fillRect(-1, 4, 2, 2);
      this.tweens.add({ targets: arrow, y: y - 22, duration: 420, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [4] });
      return arrow;
    });
  }

  private addActor(def: ActorDef): Actor {
    const ghost = def.id.startsWith('ghost_');
    const sprite = this.physics.add.sprite(def.x, def.y, def.id);
    (ghost ? this.ghosts : this.people).add(sprite);
    sprite.setImmovable(true);
    this.setUpActor(sprite);
    // 第一夜開頭：一個嚇得發抖，一個玩得跳來跳去
    if (def.id === 'kid_a_scared') this.tweens.add({ targets: sprite, x: def.x + 1, duration: 60, yoyo: true, repeat: -1 });
    else if (def.id === 'kid_b' && def.until === 'n1_rhyme') this.tweens.add({ targets: sprite, y: def.y - 6, duration: 190, yoyo: true, repeat: -1, repeatDelay: 160, ease: 'Quad.easeOut' });
    else if (!['chair', 'ritual_chair', 'letter', 'altar'].includes(def.id)) this.tweens.add({ targets: sprite, scaleY: 0.97, duration: 620, yoyo: true, repeat: -1, delay: (def.x * 7) % 600, ease: 'Stepped', easeParams: [1] });
    return { def, key: keyOf(def), sprite };
  }

  /** 地上的道具：走過去就撿起來，過一陣子會再出現 */
  private updateItems(): void {
    if (!atLeast(state.progress, 'fight')) return;
    (this.map.items ?? []).forEach(({ id, x, y }, i) => {
      if (this.scene.isPaused()) return;
      const key = `item:${state.map}:${i}`, relic = isRelic(id), taken = relic ? known(state.progress, id) : state.settled.includes(key), shown = this.items.find((o) => o.key === key);
      if (taken) {
        if (!relic && this.clock - (this.fallen.get(key) ?? this.clock) >= ITEM_AFTER) state.settled.splice(state.settled.indexOf(key), 1);
        return;
      }
      if (!shown) {
        const image = this.add.image(x, y, `item_${id}`).setOrigin(0.5, 1).setDepth(8001);
        this.tweens.add({ targets: image, y: y - 3, duration: 500, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [3] });
        this.items.push({ key, id, image });
        return;
      }
      if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) > 14) return;
      if (relic) {
        const { complete } = collect(state.hero, state.progress, id);
        this.removeItem(shown);
        sfx('pickup');
        this.checkpoint();
        this.found(id, [tr('體力上限 +{0}　　老物件 {1}/{2}', RELIC_HP, foundRelics(state.progress), RELIC_IDS.length), ...(complete ? [tr('八句傳言都查清楚了！靈力上限 +{0}', SET_SP)] : [])]);
        return;
      }
      const got = pickUp(state.hero, state.progress, id);
      if (!got) {
        if (this.clock - this.fullNotice > 2500 || !this.fullNotice) { this.fullNotice = this.clock; this.float(tr('{0}帶滿了', ITEMS[id].name)); }
        return;
      }
      state.settled.push(key);
      sfx('pickup');
      this.float(`${ITEMS[id].name} +1`);
      this.removeItem(shown);
      this.checkpoint();
      if (got.first) this.found(id, [ITEMS[id].desc]);
    });
  }

  private removeItem(item: { image: Phaser.GameObjects.Image }): void {
    this.tweens.killTweensOf(item.image);
    item.image.destroy();
    this.items = this.items.filter((o) => o !== item);
  }

  /** 在小男孩頭上浮出一行字 */
  private float(value: string): void {
    const t = this.add.text(this.player.x, this.player.y - 34, value, { ...TEXT, fontSize: '8px', resolution: ZOOM * RES, color: '#ffd75a', stroke: '#1d0f0d', strokeThickness: 2 }).setOrigin(0.5, 1).setDepth(9001);
    this.tweens.add({ targets: t, y: t.y - 12, duration: 1300, onComplete: () => t.destroy() });
  }

  private reviveGhosts(): void {
    for (const key of state.settled) if (!this.fallen.has(key)) this.fallen.set(key, this.clock);
    for (const key of this.fallen.keys()) if (!state.settled.includes(key)) this.fallen.delete(key);
    // 玩家就站在旁邊時先等一下，不會突然冒出來撞上
    const back = revive(this.map, state.progress, state.settled, (a) => this.clock - (this.fallen.get(keyOf(a)) ?? this.clock) >= REVIVE_AFTER
      && Phaser.Math.Distance.Between(a.x, a.y, this.player.x, this.player.y) > WARD_RANGE / 2);
    if (!back.length) return;
    this.syncObjects();
    for (const a of this.actors) if (back.includes(a.def)) this.tweens.add({ targets: a.sprite, alpha: { from: 0, to: 1 }, duration: 700 });
  }

  /** 戰後的保護：附近有煞影時，腳下亮起一圈金光，快結束時淡去 */
  private showWard(): void {
    const near = this.safeFor > 0 && this.actors.some((a) => a.def.id.startsWith('ghost_') && Phaser.Math.Distance.Between(a.sprite.x, a.sprite.y, this.player.x, this.player.y) < WARD_RANGE);
    const goal = near ? Math.min(1, this.safeFor / 700) : 0;
    this.ward.setPosition(this.player.x, this.player.y - 2).setDepth(this.player.y - 1).setAlpha(Phaser.Math.Linear(this.ward.alpha, goal, 0.2));
  }

  private moveActors(): void {
    for (const { def, key, sprite } of this.actors) {
      const distance = Phaser.Math.Distance.Between(sprite.x, sprite.y, this.player.x, this.player.y);
      if (key === this.escaped && distance > CHASE.sight + CHASE.roam) this.escaped = null;
      if (def.patrol) {
        // 害羞的竹椅：有人靠近就停住，走遠了又開始跑
        const [min, max] = def.patrol, dir = sprite.getData('dir') ?? 1;
        const next = sprite.x >= max ? -1 : sprite.x <= min ? 1 : dir;
        sprite.setData('dir', next).setVelocityX(distance < 44 ? 0 : next * 46);
        sprite.setAngle(distance < 44 ? 0 : Math.floor(this.time.now / 110) % 2 ? 5 : -5);
      } else if (def.id.startsWith('ghost_')) {
        // 煞影平時在原地徘徊，看見玩家會追一小段，離開地盤就回頭
        const near = this.safeFor <= 0 && key !== this.escaped && distance < CHASE.sight
          && Phaser.Math.Distance.Between(def.x, def.y, this.player.x, this.player.y) < CHASE.sight + CHASE.leash;
        const t = this.time.now / 1400 + def.x;
        const x = near ? this.player.x : def.x + Math.cos(t) * CHASE.roam, y = near ? this.player.y : def.y + Math.sin(t * 0.7) * CHASE.roam;
        if (Phaser.Math.Distance.Between(sprite.x, sprite.y, x, y) > 2) this.physics.moveTo(sprite, x, y, near ? CHASE.speed : 14);
        else sprite.setVelocity(0, 0);
      }
      sprite.setDepth(sprite.y);
    }
  }

  private setUpActor(s: Sprite): void {
    s.setOrigin(0.5, 1).setDepth(s.y);
    s.body!.setSize(14, 8).setOffset(9, 24);
  }

  private nearestTarget(): Target | undefined {
    const p = state.progress;
    const targets: Target[] = [
      ...this.actors.filter((a) => !a.def.id.startsWith('ghost_') && !(a.def.tidal && this.highTide) && a.key !== 'altar' && (a.key !== 'paper' || atLeast(p, 'fight'))).map((a) => ({ name: a.key, x: a.sprite.x, y: a.sprite.y, height: a.def.id === 'chair' ? 24 : a.def.id === 'letter' ? 16 : 32 })),
      ...this.clueSprites.map((c) => ({ name: c.name, x: c.x, y: c.y, height: INTERACTIVE_OBJECT_HEIGHT, clue: c.name as ClueId })),
      ...(this.map.spots ?? []).filter((s) => within(p, s.from, s.until)).map((s) => ({ name: s.key, x: s.x, y: s.y, height: 32 })),
    ];
    let best = TALK_RANGE, found: Target | undefined;
    for (const t of targets) {
      const d = Phaser.Math.Distance.Between(t.x, t.y, this.player.x, this.player.y);
      if (d < best) { best = d; found = t; }
    }
    return found;
  }

  private drawGround(): void {
    const { map } = this;
    const data = Array.from({ length: map.rows }, (_, y): number[] => Array.from({ length: map.cols }, (_, x) => {
      if (map.base !== 'grass') return map.base === 'wood' ? 9 : 13;
      const n = (x * 31 + y * 17 + x * y * 7) % 23;
      return n === 0 ? 2 : n < 7 ? 1 : 0;
    }));
    for (const a of map.areas) for (let y = a.y; y < a.y + a.h; y++) for (let x = a.x; x < a.x + a.w; x++) {
      data[y][x] = a.tile !== 3 ? a.tile : y === a.y + a.h - 1 ? 7 : (x * 5 + y * 3) % 7 === 0 ? 4 : 3;
    }
    const tilemap = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    tilemap.createLayer(0, tilemap.addTilesetImage('tiles')!, 0, 0)!.setDepth(-100);
  }

  /** 四周種樹；上方在建築兩側 half 範圍內留空 */
  private plantBorder(width: number, height: number, gap: Border): void {
    const tree = (x: number, y: number) => this.add.image(x, y, 'tree').setOrigin(0.5, 1).setDepth(y);
    for (let x = 0; x <= width; x += 32) {
      if (Math.abs(x - gap.x) > gap.half) { tree(x, 52); tree(x + 16, 80); }
      if (gap.bottom !== false) { tree(x + 16, height - 8); tree(x, height + 14); }
    }
    const bottom = gap.bottom === false ? height - 70 : height - 20;
    for (let y = 108; y < bottom; y += 28) {
      if (gap.gapY && y > gap.gapY[0] && y - 48 < gap.gapY[1]) continue;
      tree(18, y); tree(width - 18, y); }
  }

  /** 燈火照在地上的光暈，用階梯狀橢圓維持像素感 */
  private drawGlow(x: number, y: number): void {
    if (this.isDawn) return;
    const g = this.add.graphics().setDepth(8001).setBlendMode(Phaser.BlendModes.ADD);
    for (const [r, alpha] of [[52, 0.1], [38, 0.12], [24, 0.14]]) {
      g.fillStyle(0xffc766, alpha);
      for (let dy = -r / 2; dy < r / 2; dy += 2) {
        const half = Math.round((r * Math.sqrt(1 - ((dy + 1) / (r / 2)) ** 2)) / 2) * 2;
        if (half > 0) g.fillRect(x - half, y + dy, half * 2, 2);
      }
    }
  }
}
