import Phaser from 'phaser';
import { GRID_COLS, GRID_ROWS, ROOM_ZONES, DOORWAYS, SIZES } from '../data/defaultHouse';
import {
  AvatarConfig,
  FurnitureItem,
  PetState,
  PlayerAction,
  PlayerPresenceState,
  RoomId,
} from '../types/game';
import { floorTile, pixelDisc, portrait, sprite } from './pixelArt';
import { animate } from './animations';
import { findPathAStar, GridPoint } from './pathfinding';

export interface HouseSceneCallbacks {
  onSelectFurniture: (item: FurnitureItem, screenX: number, screenY: number) => void;
  onPetLucy: () => void;
  onCarry: (item: string) => void;
  onMovePlayer: (x: number, y: number, action: PlayerAction) => void;
  onFurnitureMoved: (item: FurnitureItem) => void;
  onRoomChange: (room: RoomId) => void;
  onNearby: (actions: string[]) => void;
  onJump: () => void;
}

const T = 32;
/** kind, label, furniture it needs, icon shown over the head */
export const ACTIVITIES: [PlayerAction, string, string[]][] = [
  ['eat', 'Eat', ['fridge', 'dining_table', 'island']],
  ['read', 'Read', ['bookshelf_classics']],
  ['warm', 'Warm hands', ['fireplace']],
  ['log', 'Add log', ['fireplace']],
  ['watch', 'Watch TV', ['sofa']],
  ['nap', 'Nap', ['sofa', 'reading_chair']],
  ['bathe', 'Take a bath', ['bathtub']],
  ['shower', 'Shower', ['bathtub']],
  ['toilet', 'Use toilet', ['toilet']],
  ['wash', 'Wash up', ['sink', 'basin']],
  ['sweep', 'Sweep', ['rug']],
  ['water', 'Water plant', ['plant', 'tall_plant']],
  ['feed', 'Feed Lucy', []],
  ['popcorn', 'Get popcorn', ['popcorn_stand']],
  ['write', 'Write', ['desk']],
  ['admire', 'Admire art', ['painting']],
  ['time', 'Check time', ['clock']],
  ['play', 'Play with Lucy', ['cat_tree', 'cat_bed']],
  ['dress', 'Change clothes', ['wardrobe', 'coat_rack', 'shoe_rack']],
  ['game', 'Play games', ['console', 'tv', 'tv_stand']],
  ['sip', 'Have a drink', ['coffee_table', 'side_table']],
  ['tidy', 'Tidy up', ['shelf', 'nightstand', 'rack']],
];
const SEATS = ['sofa', 'chair', 'reading_chair', 'bench', 'stool', 'ottoman', 'theater_seat'];

const THEATER_STREAM_KEY = 'theater_stream_tex';
const THEATER_VIDEO_W = 1280;
const THEATER_VIDEO_H = 720;

type LucyPose =
  | 'idle'
  | 'walking'
  | 'sitting'
  | 'sleeping'
  | 'stretching'
  | 'playing'
  | 'following'
  | 'purring'
  | 'eating';

export class HouseScene extends Phaser.Scene {
  private callbacks?: HouseSceneCallbacks;
  private furniture: FurnitureItem[] = [];
  private furnitureContainers = new Map<string, Phaser.GameObjects.Container>();

  private localConfig: AvatarConfig = {
    name: 'AJ',
    skinTone: '#f1c27d',
    hairColor: '#2b1d16',
    shirtColor: '#f4a261',
    pantsColor: '#2b2d42',
  };

  private localPos: GridPoint = { x: 22, y: 20 };
  private localAction: PlayerAction = 'idle';
  private localPath: GridPoint[] = [];
  private moveTimer = 0;
  private readonly stepMs = 140;

  private playerContainer?: Phaser.GameObjects.Container;
  private bubbles = new Map<string, Phaser.GameObjects.Container>();
  private avatarCopies = new Map<string, Phaser.GameObjects.Container>();
  private remoteContainers = new Map<string, Phaser.GameObjects.Container>();

  private lucyContainer?: Phaser.GameObjects.Container;
  private lucyBody?: Phaser.GameObjects.Graphics;
  private lucyPos: GridPoint = { x: 23, y: 18 };
  private lucyPath: GridPoint[] = [];
  private lucyPose: LucyPose = 'idle';
  private lucyTimer = 0;
  private lucyAnimT = 0;
  private lucyFacing = 1;
  private lucyMoveTimer = 0;
  private readonly lucyStepMs = 220;
  private petState: PetState = {
    id: 'lucy',
    grid_x: 23,
    grid_y: 18,
    mood: 'happy',
    last_petted_at: new Date().toISOString(),
  };

  private keys?: Record<string, Phaser.Input.Keyboard.Key>;
  private pad = { x: 0, y: 0 };
  private overview = false;
  private fire?: Phaser.GameObjects.Graphics;
  private clocks?: Phaser.GameObjects.Graphics;
  private clockNames: Phaser.GameObjects.Text[] = [];
  private clockSecond = 0;
  private wasdCooldown = 0;

  private buildMode = false;
  private isDaytime = true;
  private isReady = false;
  private floorGraphics?: Phaser.GameObjects.Graphics;
  private labelsLayer?: Phaser.GameObjects.Container;
  private windowGraphics?: Phaser.GameObjects.Graphics;
  private originX = 640;
  private originY = 90;

  /** Theater cinema screen-share */
  private theaterStream: MediaStream | null = null;
  private theaterVideoEl: HTMLVideoElement | null = null;
  private theaterCanvasTex: Phaser.Textures.CanvasTexture | null = null;
  private theaterScreenImage?: Phaser.GameObjects.Image;
  private theaterPlaceholder?: Phaser.GameObjects.Graphics;
  private theaterFrameGfx?: Phaser.GameObjects.Graphics;
  private theaterScreenWorldPos = { x: 0, y: 0 };
  private theaterHasVideoFrame = false;

  private cinema?: Phaser.GameObjects.Container;
  private cinemaDismissed = false;
  private beforeCinema?: GridPoint;
  private remotes: PlayerPresenceState[] = [];

  private standPos?: GridPoint;
  private nearby = '';
  private feedGoal = false;
  private gait = 'walk';
  private carry = '';

  public setGait(gait: string) {
    this.gait = gait;
  }

  private pace() {
    const factor: Record<string, number> = { walk: 1, run: 0.5, sneak: 1.8, tired: 2.2 };
    return this.keys?.shift.isDown && !this.typing() ? this.stepMs / 2 : this.stepMs * (factor[this.gait] ?? 1);
  }

  /** pick up what is beside us, or put down what we hold */
  public carryItem() {
    const from = this.near(['basket', 'popcorn_stand', 'coffee_table', 'counter']);
    this.carry = this.carry ? '' : from?.item_type ?? '';
    this.callbacks?.onCarry(this.carry);
    if (this.playerContainer) this.gesture(this.playerContainer, 'point');
  }

  /** carried item and tiredness, redrawn every frame; also idle looking around */
  private drawExtras(c: Phaser.GameObjects.Container, gait: string, carry: string) {
    let g = c.getByName('extras') as Phaser.GameObjects.Graphics | null;
    if (!g) {
      g = this.add.graphics().setName('extras');
      c.add(g);
    }
    g.clear();
    const body = c.list[0] as Phaser.GameObjects.Image;
    body.setScale(0.5, gait === 'sneak' ? 0.42 : 0.5);
    if (gait === 'tired') g.fillStyle(0x8cc7d8).fillRect(10, -32 + (Math.floor(this.time.now / 100) % 8), 3, 5);
    if (carry && c.getData('dir') !== 'up') {
      const color: Record<string, number> = { basket: 0xb9804a, popcorn_stand: 0xc0392b, coffee_table: 0xf4ead2, counter: 0x57794a };
      g.fillStyle(0x2a1810).fillRect(-8, -12, 16, 11).fillStyle(color[carry] ?? 0xb9804a).fillRect(-6, -10, 12, 7);
    }
    if (c.getData('action') !== 'idle' || this.tweens.isTweening(body)) return;
    const still = this.time.now - (c.getData('movedAt') ?? 0);
    if (still < 9000) return;
    const dir = ['down', 'left', 'down', 'right'][Math.floor(still / 2500) % 4];
    if (dir === c.getData('dir')) return;
    c.setData('dir', dir);
    body.setTexture(sprite(this, c.getData('cfg'), 0, dir === 'down' ? 'front' : 'side')).setFlipX(dir === 'left');
  }
  private bowlStart?: number;
  private bowlFull = false;
  private bowlGfx?: Phaser.GameObjects.Graphics;
  private theaterEl?: HTMLVideoElement;

  private dragItemId: string | null = null;
  private dragGhost?: Phaser.GameObjects.Container;
  private lastRoom: RoomId = 'living';

  constructor() {
    super({ key: 'HouseScene' });
  }

  // ─── Lifecycle ───────────────────────────────────────────────

  preload() {
    this.load.image('tv_picture', 'tv-picture.png'); // optional: your own picture in public/
  }

  create() {
    this.computeOrigin();
    this.floorGraphics = this.add.graphics().setDepth(0);
    this.labelsLayer = this.add.container(0, 0).setDepth(1);
    this.windowGraphics = this.add.graphics().setDepth(2);

    this.ensureTheaterTexture();

    this.isReady = true;
    this.rebuildStaticMap();
    this.renderFurniture();
    this.createLocalPlayer();
    this.updateRemotePlayers(this.remotes);
    this.createLucy();
    this.setupKeyboard();
    this.textures.get(THEATER_STREAM_KEY).setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.input.keyboard?.on('keydown-ESC', () => this.closeCinema());
    this.events.once('shutdown', () => document.body.classList.remove('cinema'));
    this.events.once('destroy', () => document.body.classList.remove('cinema'));
    this.layoutTheaterScreen();

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.rightButtonDown() || this.cinema) return;

      if (this.lucyContainer) {
        const l = this.lucyContainer;
        if (Phaser.Math.Distance.Between(pointer.worldX, pointer.worldY, l.x, l.y - 4) < 24) {
          this.petLucy();
          return;
        }
      }
    });

    this.fitCamera();
    this.scale.on('resize', () => {
      this.fitCamera();
      this.rebuildStaticMap();
      this.renderFurniture();
      this.syncPlayerPosition();
      this.syncLucyPosition();
      this.layoutTheaterScreen();
    });
  }

  update(_time: number, delta: number) {
    if (!this.isReady) return;

    this.updateTheaterVideoFrame();
    if (!this.cinema) this.handleWasd(delta);
    this.stepPlayerAlongPath(delta);
    this.updateLucyAI(delta);
    this.stepLucyAlongPath(delta);
    this.drawLucyPose();
    this.updateBowl();
    this.drawAmbience();
    if (this.playerContainer) this.drawExtras(this.playerContainer, this.gait, this.carry);
    this.remoteContainers.forEach((c, id) => {
      const p = this.remotes.find((r) => r.peerId === id);
      this.drawExtras(c, p?.gait ?? 'walk', p?.carry ?? '');
    });
    if (this.playerContainer) this.drawMouth(this.playerContainer, 'me');
    this.remoteContainers.forEach((c, id) => this.drawMouth(c, id));
    this.checkNearby();
    this.placeMenu();
    if (this.playerContainer) this.drawFrame(this.playerContainer);
    this.remoteContainers.forEach((c) => this.drawFrame(c));
    this.drawFire();
    this.drawClocks();
    if (this.localAction === 'walk' && !this.localPath.length && this.wasdCooldown < -80) {
      this.localAction = 'idle';
      this.syncPlayerPosition();
      this.callbacks?.onMovePlayer(this.localPos.x, this.localPos.y, 'idle');
    }
    if (this.playerContainer && this.localAction === 'walk') this.syncPlayerPosition();
  }

  // ─── Theater stream → cinema screen ─────────────────────────

  /** App calls this when local/remote screen-share starts or stops */
  public setTheaterStream(stream: MediaStream | null) {
    this.cinemaDismissed = false;
    this.theaterStream = stream;
    this.theaterHasVideoFrame = false;

    if (!stream) {
      this.detachTheaterVideo();
      this.drawTheaterPlaceholder();
      this.fitCamera();
      return;
    }

    this.attachTheaterVideo(stream);
    this.fitCamera();
  }

  private ensureTheaterTexture() {
    if (this.textures.exists(THEATER_STREAM_KEY)) {
      this.theaterCanvasTex = this.textures.get(THEATER_STREAM_KEY) as Phaser.Textures.CanvasTexture;
      return;
    }
    this.theaterCanvasTex = this.textures.createCanvas(
      THEATER_STREAM_KEY,
      THEATER_VIDEO_W,
      THEATER_VIDEO_H
    );
    const ctx = this.theaterCanvasTex!.getContext();
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, 0, THEATER_VIDEO_W, THEATER_VIDEO_H);
    this.theaterCanvasTex!.refresh();
  }

  private attachTheaterVideo(stream: MediaStream) {
    this.detachTheaterVideo(false);

    const video = document.createElement('video');
    video.playsInline = true;
    video.muted = true;
    video.autoplay = true;
    video.setAttribute('playsinline', 'true');
    video.srcObject = stream;

    const tryPlay = () => {
      video.play().catch(() => {
        /* gesture may be required once; frames still update when playing */
      });
    };

    video.addEventListener('loadedmetadata', tryPlay);
    video.addEventListener('playing', () => {
      this.theaterHasVideoFrame = true;
      if (this.theaterScreenImage) this.theaterScreenImage.setVisible(true);
      if (this.theaterPlaceholder) this.theaterPlaceholder.setVisible(false);
    });

    stream.getVideoTracks().forEach((track) => {
      track.addEventListener('ended', () => {
        if (this.theaterStream === stream) this.setTheaterStream(null);
      });
    });

    this.theaterVideoEl = video;
    tryPlay();
    this.layoutTheaterScreen();
  }

  private detachTheaterVideo(clearStream = true) {
    this.theaterVideoEl?.remove();
    if (this.theaterVideoEl) {
      try {
        this.theaterVideoEl.pause();
        this.theaterVideoEl.srcObject = null;
      } catch {
        /* ignore */
      }
      this.theaterVideoEl = null;
    }
    if (clearStream) this.theaterStream = null;
    this.theaterHasVideoFrame = false;

    if (this.theaterCanvasTex) {
      const ctx = this.theaterCanvasTex.getContext();
      ctx.fillStyle = '#0a0a12';
      ctx.fillRect(0, 0, THEATER_VIDEO_W, THEATER_VIDEO_H);
      this.theaterCanvasTex.refresh();
    }
  }

  private updateTheaterVideoFrame() {
    if (!this.theaterVideoEl || !this.theaterCanvasTex) return;
    const video = this.theaterVideoEl;
    if (video.readyState < 2) return;

    const ctx = this.theaterCanvasTex.getContext();
    try {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, THEATER_VIDEO_W, THEATER_VIDEO_H);

      const vw = video.videoWidth || THEATER_VIDEO_W;
      const vh = video.videoHeight || THEATER_VIDEO_H;
      if (vw < 2 || vh < 2) {
        ctx.restore();
        return;
      }

      // Contain-fit: whole picture, no stretching
      const scale = Math.min(THEATER_VIDEO_W / vw, THEATER_VIDEO_H / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      const dx = (THEATER_VIDEO_W - dw) / 2;
      const dy = (THEATER_VIDEO_H - dh) / 2;
      ctx.drawImage(video, dx, dy, dw, dh);
      ctx.restore();
      this.theaterCanvasTex.refresh();
      this.theaterHasVideoFrame = true;

      if (this.theaterScreenImage) this.theaterScreenImage.setVisible(true);
      if (this.theaterPlaceholder) this.theaterPlaceholder.setVisible(false);
    } catch {
      /* frame not ready */
    }
  }

  private layoutTheaterScreen() {
    const screenItem = this.furniture.find((f) => f.item_type === 'cinema_screen');
    if (!screenItem) return;

    const p = this.gridToScreen(screenItem.grid_x, screenItem.grid_y);
    const x = p.x + 3.5 * T;
    const y = p.y;
    this.theaterScreenWorldPos = { x, y };
    if (!this.theaterFrameGfx) this.theaterFrameGfx = this.add.graphics().setDepth(4);
    const f = this.theaterFrameGfx.clear();
    f.fillStyle(0x100c10).fillRect(x - 118, y - 6, 236, 108);
    f.fillStyle(0x8e1f2f);
    for (const cx of [x - 134, x + 118]) f.fillRect(cx, y - 8, 16, 112);
    if (!this.theaterScreenImage) {
      this.ensureTheaterTexture();
      this.theaterScreenImage = this.add.image(x, y, THEATER_STREAM_KEY).setOrigin(0.5, 0).setDisplaySize(170, 96).setDepth(5);
    } else this.theaterScreenImage.setPosition(x, y);
    if (!this.theaterPlaceholder) this.theaterPlaceholder = this.add.graphics().setDepth(4.5);

    if (this.theaterHasVideoFrame && this.theaterStream) {
      this.theaterScreenImage.setVisible(true);
      this.theaterPlaceholder.setVisible(false);
    } else {
      this.drawTheaterPlaceholder();
    }
  }

  private drawTheaterPlaceholder() {
    if (!this.theaterPlaceholder) return;
    const { x, y } = this.theaterScreenWorldPos;
    const g = this.theaterPlaceholder;
    g.clear();
    g.setVisible(true);

    g.fillStyle(0xd9d2c4).fillRect(x - 112, y, 224, 96);
    g.fillStyle(0x7a2e3a).fillTriangle(x - 12, y + 32, x - 12, y + 64, x + 18, y + 48);
    if (this.theaterScreenImage) this.theaterScreenImage.setVisible(false);
  }

  // ─── Public API ──────────────────────────────────────────────

  /** Closest piece of furniture within reach */
  private near(types: string[]): FurnitureItem | undefined {
    const { x, y } = this.standPos ?? this.localPos;
    return this.furniture.find((f) => {
      if (!types.includes(f.item_type)) return false;
      const [w, h] = this.size(f);
      const dx = Math.max(f.grid_x - x, 0, x - (f.grid_x + w - 1));
      const dy = Math.max(f.grid_y - y, 0, y - (f.grid_y + h - 1));
      return dx + dy <= 2;
    });
  }

  private nearPartner() {
    const p = this.remotes[0];
    return !!p && Math.abs(p.grid_x - this.localPos.x) + Math.abs(p.grid_y - this.localPos.y) <= 2.5;
  }

  private placeMenu() {
    const el = document.getElementById('action-bubble');
    const c = this.playerContainer;
    if (!el || !c) return;
    const cam = this.cameras.main;
    const x = (c.x - cam.worldView.x) * cam.zoom;
    const y = (c.y - 40 - cam.worldView.y) * cam.zoom;
    el.style.left = `${Phaser.Math.Clamp(x, 130, this.scale.width - 130)}px`;
    el.style.top = `${Math.max(y, el.offsetHeight + 8)}px`;
  }

  private ambience?: Phaser.GameObjects.Graphics;
  private lucyFx?: Phaser.GameObjects.Graphics;

  /** warm flickering light, plus Lucy's sleepy Zs and happy hearts */
  private drawAmbience() {
    this.ambience ??= this.add.graphics().setDepth(60).setBlendMode(Phaser.BlendModes.ADD);
    const g = this.ambience.clear();
    const flicker = 1 + Math.sin(this.time.now / 170) * 0.06 + Math.sin(this.time.now / 67) * 0.03;
    const light = (x: number, y: number, r: number, strength: number) => {
      for (let i = 3; i > 0; i--) g.fillStyle(0xffa54a, strength).fillCircle(x, y, (r * i) / 3);
    };
    for (const f of this.furniture) {
      const x = f.grid_x * T, y = f.grid_y * T;
      if (f.item_type === 'fireplace') light(x + 48, y + 52, 80 * flicker, 0.05);
      else if (!this.isDaytime && (f.item_type === 'lamp' || f.item_type === 'sconce')) light(x + 16, y + 4, 62, 0.05);
    }

    this.lucyFx ??= this.add.graphics().setDepth(70);
    const fx = this.lucyFx.clear();
    const cat = this.lucyContainer;
    if (!cat) return;
    const p = (this.time.now % 1600) / 1600;
    const x = cat.x + 8 + p * 8, y = cat.y - 14 - p * 20;
    if (this.lucyPose === 'sleeping') {
      fx.fillStyle(0xffffff, 1 - p).fillRect(x, y, 8, 2).fillRect(x + 3, y + 3, 2, 2).fillRect(x, y + 6, 8, 2);
    } else if (this.lucyPose === 'purring') {
      fx.fillStyle(0xf0618f, 1 - p).fillRect(x - 4, y, 4, 4).fillRect(x + 2, y, 4, 4).fillRect(x - 2, y + 2, 6, 6);
    }
  }

  private drawFire() {
    const f = this.furniture.find((i) => i.item_type === 'fireplace');
    if (!f) return;
    this.fire ??= this.add.graphics();
    const g = this.fire.clear().setDepth(14.1);
    const x = f.grid_x * T + 26, y = f.grid_y * T + 62;
    const t = Math.floor(this.time.now / 90);
    [[0xc2381f, 30], [0xf0822a, 22], [0xffd84a, 13]].forEach(([col, max], layer) => {
      g.fillStyle(col);
      for (let i = layer * 2; i < 11 - layer * 2; i++) {
        const tall = max * (0.45 + 0.55 * Math.abs(Math.sin(i * 2.3 + t * (0.7 + layer * 0.3)))) * (1 - Math.abs(i - 5) / 9);
        const h = Math.round(tall / 4) * 4;
        g.fillRect(x + i * 4, y - 6 - h, 4, h);
      }
    });
    g.fillStyle(0xffd84a).fillRect(x + ((t * 7) % 40), y - 34 - (t % 5) * 2, 2, 2);
    for (const [lx, ly] of [[0, -8], [20, -8], [10, -13]]) {
      g.fillStyle(0x2e1a12).fillRect(x + lx, y + ly, 24, 8);
      g.fillStyle(0x7a4a2a).fillRect(x + lx + 2, y + ly + 2, 16, 4);
      g.fillStyle(0xd9a56a).fillRect(x + lx + 18, y + ly + 2, 4, 4);
    }
  }

  /** two analog clocks on the living room wall */
  private drawClocks() {
    const second = Math.floor(Date.now() / 1000);
    if (second === this.clockSecond) return;
    this.clockSecond = second;
    this.clocks ??= this.add.graphics().setDepth(5);
    const g = this.clocks.clear();
    [['Sydney', 'Australia/Sydney'], ['Dumaguete', 'Asia/Manila']].forEach(([name, zone], i) => {
      const x = (20.4 + i * 1.6) * T, y = 11.6 * T;
      const [h, m, sec] = new Date().toLocaleTimeString('en-GB', { timeZone: zone }).split(':').map(Number);
      g.fillStyle(0x6b4128); pixelDisc(g, x, y, 18);
      g.fillStyle(0xfff3d6); pixelDisc(g, x, y, 14);
      [[(h % 12) / 12 + m / 720, 7, 3], [m / 60, 11, 2], [sec / 60, 12, 1]].forEach(([turn, len, wide]) => {
        const a = turn * Math.PI * 2;
        g.lineStyle(wide, wide === 1 ? 0xc0392b : 0x2e1a12).lineBetween(x, y, x + Math.sin(a) * len, y - Math.cos(a) * len);
      });
      if (this.clockNames.length < 2)
        this.clockNames.push(this.add.text(x, y + 24, name, { fontFamily: 'monospace', fontSize: '9px', color: '#fff8eb', backgroundColor: '#2a1810' }).setOrigin(0.5).setDepth(5).setResolution(3));
    });
  }

  private checkNearby() {
    const list: string[] = [];
    if (!this.cinema) {
      if (Math.abs(this.lucyPos.x - this.localPos.x) + Math.abs(this.lucyPos.y - this.localPos.y) <= 2.5) list.push('pet');
      if (this.near(SEATS)) list.push('sit');
      if (this.near(['bed'])) list.push('lie');
      if (this.near(['stove'])) list.push('cook');
      for (const [kind, , types] of ACTIVITIES)
        if (kind !== 'feed' && this.near(types)) list.push(kind);
      if (this.carry) list.push('put');
      else if (this.near(['basket', 'popcorn_stand', 'coffee_table', 'counter'])) list.push('pick');
      if (this.nearPartner()) list.push('hug', 'cuddle', 'kiss');
    }
    if (list.join() === this.nearby) return;
    this.nearby = list.join();
    this.callbacks?.onNearby(list);
  }

  /** side 1 = the partner who was asked */
  public doAction(kind: PlayerAction, side?: number): boolean {
    if (this.cinema) return false;
    const couple = kind === 'hug' || kind === 'kiss' || kind === 'cuddle';
    const i = side ?? (this.remotes.some((p) => p.action === kind) ? 1 : 0);
    const here = this.standPos ?? this.localPos;
    let spot: number[] = [this.localPos.x, this.localPos.y];
    if (couple) {
      const p = this.remotes[0];
      if (!p) return false;
      if (!i) spot = [p.grid_x - 0.45, p.grid_y];
    } else if (kind !== 'pet' && kind !== 'feed' && kind !== 'sweep' && kind !== 'floor') {
      const types =
        kind === 'sit' ? SEATS : kind === 'lie' ? ['bed'] : kind === 'cook' ? ['stove'] : ACTIVITIES.find((a) => a[0] === kind)?.[2];
      const f = types && this.near(types);
      if (!f) return false;
      const [w, h] = this.size(f);
      const seated = kind === 'sit' || kind === 'nap' || kind === 'watch';
      if (kind === 'lie') spot = [f.grid_x + (i ? w - 1.35 : 0.35), f.grid_y + 1.1];
      else if (kind === 'bathe' || kind === 'shower') spot = [f.grid_x + 1, f.grid_y + 0.4];
      else if (kind === 'toilet') spot = [f.grid_x, f.grid_y];
      else if (kind === 'warm' || kind === 'log') spot = [f.grid_x + 1, f.grid_y + 2];
      else if (seated && f.item_type === 'sofa' && f.room === 'library') spot = [f.grid_x + 0.4, f.grid_y + (i ? 1.6 : 0.5)];
      else if (seated && f.item_type === 'sofa') spot = [f.grid_x + (i ? w - 1.6 : 0.6), f.grid_y + 0.3];
      else if (seated) spot = [f.grid_x + (w - 1) / 2, f.grid_y + (h - 1) / 2 + 0.1];
      else {
        // stand on the free tile beside the item that is closest to us
        let best = Infinity;
        for (let x = f.grid_x - 1; x <= f.grid_x + w; x++)
          for (let y = f.grid_y - 1; y <= f.grid_y + h; y++) {
            const d = Math.abs(x - here.x) + Math.abs(y - here.y);
            if (d < best && this.isWalkable(x, y)) [best, spot] = [d, [x, y]];
          }
      }
    }
    this.standPos ??= this.localPos;
    this.localPath = [];
    this.feedGoal = false;
    this.localPos = { x: spot[0], y: spot[1] };
    this.localAction = kind;
    this.playerContainer?.setData('since', this.time.now);
    this.syncPlayerPosition();
    this.callbacks?.onMovePlayer(spot[0], spot[1], kind);
    this.enter(Math.round(spot[0]), Math.round(spot[1]));
    if (kind === 'feed') this.startBowlFill();
    return true;
  }

  /** walk to the cat bowl, then pour until it is full. Returns a message if it can't */
  public feedLucy(): string | null {
    if (this.cinema) return null;
    if (this.bowlStart !== undefined) return this.bowlFull ? "Lucy's bowl is full!" : 'Already filling it';
    const spots = this.bowlSpots();
    if (!spots.length) return "I can't reach a cat bowl";
    this.stand();
    const goal = spots[0];
    this.localPath = goal.path;
    this.feedGoal = true;
    if (goal.path.length) {
      this.localAction = 'walk';
      this.moveTimer = 0;
    } else this.arriveAtBowl();
    return null;
  }

  /** reachable tiles beside the bowl, nearest to the player first */
  private bowlSpots(): { x: number; y: number; path: GridPoint[] }[] {
    const bowl = this.furniture.find((f) => f.item_type === 'bowls');
    if (!bowl) return [];
    const [w, h] = this.size(bowl);
    const out: { x: number; y: number; path: GridPoint[] }[] = [];
    for (let x = bowl.grid_x - 1; x <= bowl.grid_x + w; x++)
      for (let y = bowl.grid_y - 1; y <= bowl.grid_y + h; y++) {
        if (!this.isWalkable(x, y)) continue;
        const here = x === this.localPos.x && y === this.localPos.y;
        const path = here ? [] : findPathAStar(this.localPos, { x, y }, this.isWalkable);
        if (here || path.length) out.push({ x, y, path });
      }
    return out.sort((a, b) => a.path.length - b.path.length);
  }

  private arriveAtBowl() {
    this.feedGoal = false;
    this.doAction('feed');
  }

  private startBowlFill() {
    if (this.bowlStart !== undefined) return;
    this.bowlStart = this.time.now;
    this.bowlFull = false;
    // Lucy comes to eat, on a free side of the bowl
    const spot = this.bowlSpots().find((s) => s.x !== this.localPos.x || s.y !== this.localPos.y);
    if (spot) this.lucyPath = findPathAStar(this.lucyPos, spot, this.isWalkable);
  }

  private updateBowl() {
    if (this.bowlStart === undefined) return;
    const bowl = this.furniture.find((f) => f.item_type === 'bowls');
    const age = this.time.now - this.bowlStart;
    this.bowlGfx ??= this.add.graphics().setDepth(45);
    const g = this.bowlGfx.clear();
    if (!bowl || age > 10000) {
      this.bowlStart = undefined; // Lucy finished eating
      return;
    }
    const { x, y } = this.gridToScreen(bowl.grid_x, bowl.grid_y);
    const filled = Math.min(1, age / 4000);
    const eaten = Math.max(0, (age - 5000) / 5000);
    const food = filled * (1 - eaten);
    g.fillStyle(0x8a5530).fillEllipse(x + 24, y + 18, 14 * food, 8 * food);
    g.fillStyle(0x2a1810).fillRect(x, y - 12, 34, 7);
    g.fillStyle(0xf4ead2).fillRect(x + 2, y - 10, 30 * filled, 3);
    if (filled === 1 && !this.bowlFull) {
      this.bowlFull = true;
      if (this.localAction === 'feed') this.stand();
      this.setBubble('Bowl is full!');
      this.showLucyLove();
    }
  }

  private stand() {
    if (!this.standPos) return;
    this.localPos = this.standPos;
    this.standPos = undefined;
    this.localAction = 'idle';
    this.syncPlayerPosition();
    this.callbacks?.onMovePlayer(this.localPos.x, this.localPos.y, 'idle');
  }

  public petLucy() {
    this.lucyPath = [];
    this.callbacks?.onPetLucy();
    this.doAction('pet');
    this.showLucyLove();
  }

  public showLucyLove() {
    if (!this.lucyContainer) return;
    this.lucyPose = 'purring';
    this.lucyTimer = 0;
    this.spawnHeartBurst(this.lucyContainer.x, this.lucyContainer.y - 20);
  }

  private pose(c: Phaser.GameObjects.Container, action: PlayerAction, x: number, y: number) {
    c.setPosition((x + 0.5) * T, (y + 0.5) * T);
    const posed = !['idle', 'walk', 'wave', 'dance'].includes(action);
    c.setDepth(posed ? 40 : 11.6 + y);
    const body = c.list[0] as Phaser.GameObjects.Image;
    const step = action === 'walk' ? 1 + (Math.floor(this.time.now / 140) % 2) : 0;
    // face the way we are walking; face the front again when stopped
    let dir: string = action === 'walk' || action === 'idle' ? (c.getData('dir') ?? 'down') : 'down';
    const dx = x - (c.getData('gx') ?? x);
    const dy = y - (c.getData('gy') ?? y);
    if (action === 'walk' && (dx || dy)) dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy < 0 ? 'up' : 'down';
    // steps arriving close together mean running: lean into it
    const quick = !!(dx || dy) && this.time.now - (c.getData('movedAt') ?? 0) < this.stepMs * 0.75;
    if (dx || dy || c.getData('action') !== action) c.setData('movedAt', this.time.now);
    // a small rise when getting up from a seat or bed
    if (action === 'idle' && ['sit', 'lie', 'nap', 'watch', 'floor'].includes(c.getData('action')))
      this.tweens.add({ targets: body, y: { from: 18, to: 10 }, duration: 350 });
    body.setAngle(quick && dir === 'right' ? 12 : quick && dir === 'left' ? -12 : 0);
    c.setData({ dir, gx: x, gy: y, posedAt: this.time.now });
    const seated = action === 'sit' || action === 'watch' || action === 'floor';
    const asleep = action === 'lie' || action === 'nap';
    const view = asleep ? 'sleep' : seated ? 'sit' : dir === 'up' ? 'back' : dir === 'down' ? 'front' : 'side';
    body.setTexture(sprite(this, c.getData('cfg'), step, view)).setFlipX(dir === 'left');
    if (c.getData('action') !== action) c.setData({ action, since: this.time.now });
    this.drawFrame(c);
  }

  private talking = new Set<string>();

  /** 'me' or the partner's id */
  public setTalking(who: string, on: boolean) {
    if (on) this.talking.add(who);
    else this.talking.delete(who);
  }

  /** open and close the mouth while that person's voice is heard */
  private drawMouth(c: Phaser.GameObjects.Container, who: string) {
    let m = c.getByName('mouth') as Phaser.GameObjects.Graphics | null;
    if (!m) {
      m = this.add.graphics().setName('mouth');
      c.add(m);
    }
    m.clear();
    const body = c.list[0] as Phaser.GameObjects.Image;
    const dir = c.getData('dir') ?? 'down';
    if (!this.talking.has(who) || dir === 'up' || body.angle !== 0 || Math.floor(this.time.now / 130) % 2) return;
    const x = body.x + (dir === 'right' ? 5 : dir === 'left' ? -5 : 0);
    m.fillStyle(0x2a1810).fillRect(x - 3, body.y - 26, 6, 5);
    m.fillStyle(0xb0484f).fillRect(x - 2, body.y - 23, 4, 2);
  }

  private drawFrame(c: Phaser.GameObjects.Container) {
    const body = c.list[0] as Phaser.GameObjects.Image;
    let g = c.getByName('prop') as Phaser.GameObjects.Graphics | null;
    if (!g) {
      g = this.add.graphics().setName('prop');
      c.addAt(g, 1);
    }
    g.clear();
    const action = (c.getData('action') ?? 'idle') as PlayerAction;
    if (action === 'walk' || this.tweens.isTweening(body)) return;
    if (action === 'idle') {
      body.setAngle(0).setPosition(0, 10 + (Math.floor(this.time.now / 700) % 2));
      return;
    }
    const other = this.remotes[0];
    animate(g, body, action, this.time.now - c.getData('since'), !other || c.x <= (other.grid_x + 0.5) * T);
  }

  public setCallbacks(cb: HouseSceneCallbacks) {
    this.callbacks = cb;
  }

  public setAvatarConfig(cfg: AvatarConfig) {
    this.localConfig = cfg;
    if (this.isReady && this.playerContainer) {
      this.playerContainer.destroy(true);
      this.createLocalPlayer();
    }
  }

  public setFurniture(items: FurnitureItem[]) {
    this.furniture = items.map((f) => ({ ...f }));
    if (this.isReady) {
      this.renderFurniture();
      this.layoutTheaterScreen();
    }
  }

  public setBuildMode(enabled: boolean) {
    this.buildMode = enabled;
    if (this.isReady) this.renderFurniture();
  }

  public setDaytime(isDaytime: boolean) {
    this.isDaytime = isDaytime;
    if (this.isReady) this.drawBeachWindow();
  }

  public setPetState(pet: PetState) {
    this.petState = pet;
    if (pet.mood !== 'purring' && this.isWalkable(pet.grid_x, pet.grid_y)) this.lucyPos = { x: pet.grid_x, y: pet.grid_y };
    if (pet.mood === 'purring') {
      this.lucyPose = 'purring';
      this.lucyTimer = 0;
    }
    this.syncLucyPosition();
  }

  public setBubble(text: string, peerId?: string) {
    const target = peerId ? this.remoteContainers.get(peerId) : this.playerContainer;
    if (!target) return;
    const cfg = target.getData('cfg') as AvatarConfig;
    this.bubbles.get(peerId ?? 'me')?.destroy(true);
    const label = this.add
      .text(0, 0, text.slice(0, 90), { fontFamily: 'monospace', fontSize: '11px', color: '#2a1810', wordWrap: { width: 130, useAdvancedWrap: true } })
      .setResolution(3);
    const w = label.width + 82, h = Math.max(label.height + 12, 72);
    label.setPosition(-w / 2 + 76, -h + 6);
    const g = this.add.graphics();
    g.fillStyle(0x2a1810).fillRect(-w / 2 - 2, -h - 2, w + 4, h + 4).fillRect(-4, 2, 8, 6);
    g.fillStyle(0xfff3d6).fillRect(-w / 2, -h, w, h).fillRect(-2, 0, 4, 6);
    const face = this.add.image(-w / 2 + 4, -h + 4, portrait(this, cfg)).setOrigin(0).setDisplaySize(64, 64);
    const home = this.avatarCopies.get(peerId ?? 'me');
    const host = this.cinema && home?.active ? home : target;
    const bubble = this.add.container(0, -40, [g, face, label]);
    if (host === target) bubble.setScale(Math.min(1, 1.2 / this.cameras.main.zoom));
    else {
      bubble.setScale(1 / host.scale);
      bubble.setPosition(((peerId ? 1 : -1) * (w / 2 + 40)) / host.scale, 0);
    }
    host.add(bubble);
    this.bubbles.set(peerId ?? 'me', bubble);
    this.time.delayedCall(4500, () => bubble.active && bubble.destroy(true));
  }

  public updateRemotePlayers(players: PlayerPresenceState[]) {
    const changed = players.map((p) => p.peerId).join() !== this.remotes.map((p) => p.peerId).join();
    this.remotes = players;
    if (!this.isReady) return; // drawn once the scene has finished loading
    if (changed && this.cinema) this.fitCamera();
    const seen = new Set<string>();
    for (const p of players) {
      const id = p.peerId;
      seen.add(id);
      let c = this.remoteContainers.get(id);
      if (!c) {
        c = this.buildAvatarContainer(p.config ?? this.localConfig, true);
        this.remoteContainers.set(id, c);
      }
      if (p.action === 'feed' && c.getData('action') !== 'feed') this.startBowlFill();
      this.pose(c, p.action, p.grid_x, p.grid_y);
      if (p.action === 'walk') {
        const posedAt = c.getData('posedAt');
        // stand still if no further step arrives
        this.time.delayedCall(450, () => {
          if (!c?.active || c.getData('posedAt') !== posedAt) return;
          const dir = c.getData('dir');
          const view = dir === 'up' ? 'back' : dir === 'down' ? 'front' : 'side';
          (c.list[0] as Phaser.GameObjects.Image).setTexture(sprite(this, c.getData('cfg'), 0, view)).setAngle(0);
        });
      }
    }
    this.remoteContainers.forEach((c, id) => {
      if (!seen.has(id)) {
        c.destroy(true);
        this.remoteContainers.delete(id);
      }
    });
  }

  public spawnHeartBurst(x: number, y: number) {
    for (let i = 0; i < 6; i++) {
      const heart = this.add
        .text(x + (Math.random() - 0.5) * 18, y, '♥', {
          fontSize: '14px',
          color: '#f472b6',
        })
        .setDepth(200);
      this.tweens.add({
        targets: heart,
        y: y - 36 - Math.random() * 24,
        alpha: 0,
        duration: 700 + Math.random() * 300,
        onComplete: () => heart.destroy(),
      });
    }
  }

  // ─── Grid / map helpers ──────────────────────────────────────

  private setupKeyboard() {
    const kb = this.input.keyboard;
    if (!kb) return;
    kb.disableGlobalCapture();
    this.keys = kb.addKeys({ up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', space: 'SPACE', shift: 'SHIFT' }, false) as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-SPACE', () => !this.typing() && this.callbacks?.onJump());
  }

  private typing() {
    return ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName ?? '');
  }

  /** on-screen arrows */
  public setPad(dx: number, dy: number) {
    this.pad = { x: dx, y: dy };
    if (dx || dy) this.wasdCooldown = Math.min(this.wasdCooldown, 0);
  }

  public toggleMap() {
    this.overview = !this.overview;
    this.fitCamera();
  }

  /** hands for clap, cheer, point, stretch and shrug */
  private gesture(c: Phaser.GameObjects.Container, kind: string) {
    (c.getData('gesture') as Phaser.GameObjects.Graphics | undefined)?.destroy();
    const g = this.add.graphics();
    c.add(g);
    c.setData('gesture', g);
    const skin = Phaser.Display.Color.HexStringToColor((c.getData('cfg') as AvatarConfig).skinTone).color;
    const hand = (x: number, y: number) => g.fillStyle(0x2a1810).fillRect(x - 3, y - 3, 7, 7).fillStyle(skin).fillRect(x - 2, y - 2, 5, 5);
    this.tweens.addCounter({
      from: 0,
      to: 1600,
      duration: 1600,
      onUpdate: (tween) => {
        if (!g.active) return;
        const t = tween.getValue() ?? 0;
        const beat = Math.floor(t / 160) % 2;
        g.clear();
        if (kind === 'laugh') for (let i = 0; i < 3; i++) g.fillStyle(0xffd84a).fillRect(-18 + i * 15, -48 - ((beat + i) % 2) * 5, 6, 3);
        if (kind === 'love') for (let i = 0; i < 3; i++) g.fillStyle(0xf0618f).fillRect(-16 + i * 13, -40 - ((t / 40 + i * 9) % 22), 6, 6);
        if (kind === 'sad') for (const x of [-7, 5]) g.fillStyle(0x6fb7e8).fillRect(x, -20 + ((t / 30) % 14), 3, 4);
        if (kind === 'wow') g.fillStyle(0xffd84a).fillRect(-2, -56, 5, 12).fillRect(-2, -42, 5, 4);
        if (kind === 'shy') g.fillStyle(0xf0618f, 0.7).fillRect(-12, -20, 7, 4).fillRect(5, -20, 7, 4);
        if (kind === 'clap') { hand(beat ? -3 : -9, -10); hand(beat ? 3 : 9, -10); }
        if (kind === 'cheer') {
          hand(-16, -34 - beat * 4); hand(16, -34 - beat * 4);
          for (let i = 0; i < 6; i++) g.fillStyle([0xffd84a, 0xf0618f, 0x8cc7d8][i % 3]).fillRect(-22 + i * 8, -52 + ((t / 25 + i * 9) % 20), 3, 3);
        }
        if (kind === 'point') { hand(18 + beat * 2, -10); g.fillStyle(skin).fillRect(20 + beat * 2, -11, 6, 3); }
        if (kind === 'stretch') { const rise = Math.sin((t / 1600) * Math.PI) * 22; hand(-14, -12 - rise); hand(14, -12 - rise); }
        if (kind === 'shrug') { hand(-17, -12); hand(17, -12); g.fillStyle(0xfff3d6).fillRect(12, -48, 6, 2).fillRect(16, -46, 2, 4).fillRect(14, -42, 2, 3).fillRect(14, -37, 2, 2); }
      },
      onComplete: () => g.destroy(),
    });
  }

  /** jump, wave, dance and other gestures */
  public emote(kind: string, peerId?: string) {
    const c = peerId ? this.remoteContainers.get(peerId) : this.playerContainer;
    if (!c || this.cinema) return;
    const body = c.list[0] as Phaser.GameObjects.Image;
    this.tweens.killTweensOf(body);
    body.setY(10).setFlipX(false);
    if (['clap', 'cheer', 'point', 'stretch', 'shrug', 'laugh', 'love', 'sad', 'wow', 'shy'].includes(kind)) this.gesture(c, kind);
    if (kind === 'jump') this.tweens.add({ targets: body, y: -10, duration: 180, yoyo: true });
    if (kind === 'dance')
      this.tweens.add({ targets: body, y: 4, duration: 160, yoyo: true, repeat: 7, onRepeat: () => body.toggleFlipX(), onComplete: () => body.setFlipX(false) });
    if (kind === 'wave') {
      const hand = this.add.text(12, -34, '👋', { fontSize: '14px' }).setOrigin(0.5, 1);
      c.add(hand);
      this.tweens.add({ targets: hand, angle: 30, duration: 180, yoyo: true, repeat: 4, onComplete: () => hand.destroy() });
    }
  }

  private enter(x: number, y: number) {
    const found = (Object.keys(ROOM_ZONES) as RoomId[]).find((id) => {
      const z = ROOM_ZONES[id];
      return x >= z.minX && x <= z.maxX && y >= z.minY && y <= z.maxY;
    });
    if (!found || found === this.lastRoom) return; // stairs keep the current view
    this.lastRoom = found;
    this.callbacks?.onRoomChange(found);
    this.fitCamera();
  }

  private computeOrigin() {
    this.originX = 0;
    this.originY = 0;
  }

  /** Whole house normally; full-window cinema while a screen is shared */
  private fitCamera() {
    const cam = this.cameras.main;
    const { width, height } = this.scale;
    this.cinema?.destroy(true);
    if (this.theaterEl) {
      this.theaterEl.remove();
      void this.theaterEl.play().catch(() => {});
      this.theaterEl = undefined;
    }
    this.cinema = undefined;
    const watching = !!this.theaterStream && !this.cinemaDismissed;
    document.body.classList.toggle('cinema', watching);
    if (!watching) {
      if (this.beforeCinema) {
        this.localPos = this.beforeCinema;
        this.beforeCinema = undefined;
        this.syncPlayerPosition();
        this.callbacks?.onMovePlayer(this.localPos.x, this.localPos.y, 'idle');
        this.lastRoom = this.detectRoom(this.localPos.x, this.localPos.y);
        this.callbacks?.onRoomChange(this.lastRoom);
      }
      const z = ROOM_ZONES[this.lastRoom];
      const all = this.overview || this.lastRoom === 'living';
      const x0 = all ? 0 : z.minX * T - 16;
      const y0 = all ? 0 : (z.minY - 2) * T - 16;
      const w = all ? GRID_COLS * T : (z.maxX - z.minX + 1) * T + 32;
      const h = all ? GRID_ROWS * T : (z.maxY - z.minY + 3) * T + 32;
      cam.pan(x0 + w / 2, y0 + h / 2, 350, 'Sine.easeInOut', true);
      cam.zoomTo(Math.min(width / w, height / h) * 0.92, 350, 'Sine.easeInOut', true);
      return;
    }
    if (!this.beforeCinema) {
      this.beforeCinema = this.localPos;
      this.localPath = [];
      this.localPos = { x: 4, y: 6 };
      this.syncPlayerPosition();
      this.callbacks?.onMovePlayer(4, 6, 'sit');
      this.lastRoom = 'theater';
      this.callbacks?.onRoomChange('theater');
    }
    cam.panEffect.reset();
    cam.zoomEffect.reset();
    this.buildCinema(width, height);
    cam.setZoom(1);
    cam.centerOn(5000 + width / 2, height / 2);
  }

  private closeCinema() {
    if (!this.cinema) return;
    this.cinemaDismissed = true;
    this.fitCamera();
  }

  private buildCinema(width: number, height: number) {
    const c = this.add.container(5000, 0).setDepth(500);
    // screen area: most of the window, leaving a strip for the sofa
    const sw = width * 0.88;
    const sh = height * 0.76;
    const vw = Math.min(sw, (sh * 16) / 9);
    const cx = width / 2;
    const top = height * 0.02;
    const g = this.add.graphics();
    g.fillStyle(0x140d12).fillRect(0, 0, width, height);
    g.fillStyle(0x7d1f2e).fillRect(0, 0, (width - sw) / 2 - 6, height).fillRect((width + sw) / 2 + 6, 0, (width - sw) / 2, height);
    g.fillStyle(0x000000).fillRect(cx - sw / 2 - 6, top - 6, sw + 12, sh + 12);
    c.add(g);
    const video = this.theaterVideoEl;
    const canvas = this.game.canvas;
    if (video && canvas.parentElement) {
      // a real video element keeps the share at its full resolution
      Object.assign(video.style, {
        position: 'absolute', objectFit: 'contain', background: '#000', pointerEvents: 'none',
        left: `${canvas.offsetLeft + cx - sw / 2}px`, top: `${canvas.offsetTop + top}px`,
        width: `${sw}px`, height: `${sh}px`,
      });
      canvas.parentElement.style.position ||= 'relative';
      canvas.parentElement.appendChild(video);
      this.theaterEl = video;
      void video.play().catch(() => {});
    }

    // two viewers seen from behind, seated on one sofa
    const u = height * 0.01;
    const viewers = [this.localConfig, ...this.remotes.slice(0, 1).map((p) => p.config)];
    viewers.forEach((cfg, i) => {
      const a = this.buildAvatarContainer(cfg ?? this.localConfig, i > 0);
      (a.list[0] as Phaser.GameObjects.Image).setTexture(sprite(this, cfg ?? this.localConfig, 0, 'back'));
      this.avatarCopies.set(i ? this.remotes[0].peerId : 'me', a);
      a.setScale(u * 0.25).setPosition(cx + (i === 0 ? -9 : 9) * u, height - 8 * u);
      c.add(a);
    });
    const sofa = this.add.graphics();
    sofa.fillStyle(0x8e2a36).fillRoundedRect(cx - 24 * u, height - 11 * u, 48 * u, 12 * u, 2 * u);
    sofa.fillStyle(0xa93a46).fillRoundedRect(cx - 28 * u, height - 9 * u, 7 * u, 10 * u, 2 * u).fillRoundedRect(cx + 21 * u, height - 9 * u, 7 * u, 10 * u, 2 * u);
    sofa.lineStyle(2, 0x4a1219).lineBetween(cx, height - 11 * u, cx, height);
    c.add(sofa);

    const exit = this.add
      .text(width - 12, height - 12, 'Back to house (Esc)', { fontSize: '13px', color: '#fff8eb', backgroundColor: '#000000aa', padding: { x: 8, y: 6 } })
      .setOrigin(1, 1)
      .setInteractive({ useHandCursor: true });
    exit.on('pointerdown', () => this.closeCinema());
    c.add(exit);
    this.cinema = c;
  }

  private gridToScreen(gx: number, gy: number): { x: number; y: number } {
    return { x: this.originX + gx * T, y: this.originY + gy * T };
  }

  private screenToGrid(sx: number, sy: number): GridPoint {
    return { x: Math.floor(sx / T), y: Math.floor(sy / T) };
  }

  private inWalkableBounds(x: number, y: number): boolean {
    return (
      Object.values(ROOM_ZONES).some((z) => x >= z.minX && x <= z.maxX && y >= z.minY && y <= z.maxY) ||
      DOORWAYS.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d)
    );
  }

  private size(f: FurnitureItem): [number, number] {
    const [w, h] = SIZES[f.item_type] ?? [1, 1];
    return [f.w ?? w, f.h ?? h];
  }

  private isCellOccupied(x: number, y: number, ignoreId?: string): boolean {
    return this.furniture.some((f) => {
      if (f.id === ignoreId || f.item_type === 'rug') return false;
      const [w, h] = this.size(f);
      return x >= f.grid_x && x < f.grid_x + w && y >= f.grid_y && y < f.grid_y + h;
    });
  }

  private isWalkable = (x: number, y: number): boolean =>
    this.inWalkableBounds(x, y) && !this.isCellOccupied(x, y);

  private detectRoom(x: number, y: number): RoomId {
    for (const [id, z] of Object.entries(ROOM_ZONES) as [RoomId, (typeof ROOM_ZONES)[RoomId]][]) {
      if (x >= z.minX && x <= z.maxX && y >= z.minY && y <= z.maxY) return id;
    }
    return 'living';
  }

  private rebuildStaticMap() {
    if (!this.floorGraphics || !this.labelsLayer) return;
    const g = this.floorGraphics.clear();
    this.labelsLayer.removeAll(true);
    const look: Record<RoomId, number[]> = {
      // floor, floor shade, wallpaper, wallpaper pattern
      bathroom: [0xdcebec, 0xb9d3d8, 0xcfe3df, 0x7fa9a6],
      living: [0xc08247, 0xb47640, 0xe9d3a8, 0x9caf88],
      kitchen: [0xf1e4c4, 0xd8c39a, 0xdfe3c8, 0x8fa878],
      library: [0x6b4128, 0x5e3822, 0xcdb187, 0x6e4a32],
      bedroom: [0xd29a5c, 0xc78f52, 0xf3d9d6, 0xd98c98],
      theater: [0x4a1f2b, 0x421b26, 0x2b262d, 0x453c48],
    };
    (Object.keys(ROOM_ZONES) as RoomId[]).forEach((id) => {
      const z = ROOM_ZONES[id];
      const [a, b, wall, dot] = look[id];
      const x0 = z.minX * T, y0 = z.minY * T, w = (z.maxX - z.minX + 1) * T, h = (z.maxY - z.minY + 1) * T;
      g.fillStyle(0x5a3320).fillRect(x0 - 8, y0 - 2 * T - 8, w + 16, h + 2 * T + 16);
      g.fillStyle(wall).fillRect(x0, y0 - 2 * T, w, 2 * T);
      g.fillStyle(dot);
      for (let x = x0 + 6; x < x0 + w - 4; x += 16) {
        g.fillRect(x, y0 - 58, 3, 34);
        g.fillRect(x + 7, y0 - 44, 3, 3);
      }
      g.fillStyle(0x7a4a2a).fillRect(x0, y0 - 18, w, 18);
      const key = floorTile(this, id, a, b);
      for (let y = z.minY; y <= z.maxY; y++)
        for (let x = z.minX; x <= z.maxX; x++)
          this.labelsLayer!.add(this.add.image(x * T, y * T, key).setOrigin(0).setScale(2));
    });
    for (const [a, b, c, d] of DOORWAYS) {
      const x = a * T, y = b * T, w = (c - a + 1) * T, h = (d - b + 1) * T;
      const up = h > w; // stairs running up and down the screen
      g.fillStyle(0xc98d4f).fillRect(x, y, w, h);
      for (let i = 0; i < (up ? h : w); i += 8) {
        g.fillStyle(0xf0c283);
        if (up) g.fillRect(x, y + i, w, 2);
        else g.fillRect(x + i, y, 2, h);
        g.fillStyle(0x5a3320);
        if (up) g.fillRect(x, y + i + 5, w, 3);
        else g.fillRect(x + i + 5, y, 3, h);
      }
      g.fillStyle(0x2e1a12);
      if (up) g.fillRect(x - 4, y, 5, h).fillRect(x + w - 1, y, 5, h);
      else g.fillRect(x, y - 4, w, 5).fillRect(x, y + h - 1, w, 5);
    }
    this.drawBeachWindow();
  }

  private drawBeachWindow() {
    if (!this.windowGraphics) return;
    this.windowGraphics.clear();

    const p = this.gridToScreen(22, 2.4);
    const w = 56;
    const h = 40;
    const x = Math.round(p.x - w / 2);
    const y = Math.round(p.y - 58);

    this.windowGraphics.fillStyle(0x4a3020, 1);
    this.windowGraphics.fillRect(x - 4, y - 4, w + 8, h + 8);

    if (this.isDaytime) {
      this.windowGraphics.fillStyle(0x6bb8f0, 1);
      this.windowGraphics.fillRect(x, y, w, Math.floor(h * 0.55));
      this.windowGraphics.fillStyle(0xf5c84a, 1);
      this.windowGraphics.fillRect(x + w - 18, y + 8, 12, 12);
      this.windowGraphics.fillStyle(0x1a8fd0, 1);
      this.windowGraphics.fillRect(x, y + Math.floor(h * 0.55), w, Math.floor(h * 0.25));
      this.windowGraphics.fillStyle(0xf5ecd8, 1);
      this.windowGraphics.fillRect(x, y + Math.floor(h * 0.8), w, Math.ceil(h * 0.2));
    } else {
      this.windowGraphics.fillStyle(0x0c1220, 1);
      this.windowGraphics.fillRect(x, y, w, Math.floor(h * 0.65));
      this.windowGraphics.fillStyle(0xf0e8a0, 1);
      this.windowGraphics.fillRect(x + 20, y + 10, 10, 10);
      this.windowGraphics.fillStyle(0xffffff, 1);
      this.windowGraphics.fillRect(x + 36, y + 8, 2, 2);
      this.windowGraphics.fillRect(x + 44, y + 16, 2, 2);
      this.windowGraphics.fillStyle(0x1a3050, 1);
      this.windowGraphics.fillRect(x, y + Math.floor(h * 0.65), w, Math.floor(h * 0.2));
      this.windowGraphics.fillStyle(0xb8c4d0, 1);
      this.windowGraphics.fillRect(x, y + Math.floor(h * 0.85), w, Math.ceil(h * 0.15));
    }
  }

  // ─── Furniture ───────────────────────────────────────────────

  private renderFurniture() {
    this.furnitureContainers.forEach((c) => c.destroy(true));
    this.furnitureContainers.clear();

    for (const item of this.furniture) {
      if (item.item_type === 'cinema_screen') {
        const p = this.gridToScreen(item.grid_x, item.grid_y);
        const hit = this.add.container(p.x, p.y).setDepth(6);
        hit.setInteractive(new Phaser.Geom.Rectangle(0, 0, 7 * T, 3 * T), Phaser.Geom.Rectangle.Contains);
        hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.callbacks?.onSelectFurniture(item, pointer.x, pointer.y));
        this.furnitureContainers.set(item.id, hit);
        continue;
      }

      const c = this.drawFurnitureItem(item);
      this.furnitureContainers.set(item.id, c);
    }

    this.layoutTheaterScreen();
  }

  private drawFurnitureItem(item: FurnitureItem): Phaser.GameObjects.Container {
    const p = this.gridToScreen(item.grid_x, item.grid_y);
    const c = this.add.container(p.x, p.y);
    const g = this.add.graphics();
    const type = item.item_type;
    const [tw, th] = this.size(item);
    const W = tw * T, H = th * T;
    c.setDepth(type === 'rug' ? 3 : 10 + item.grid_y + th);
    // outlined block with a top highlight
    const r = (x: number, y: number, w: number, h: number, col: number) => {
      g.fillStyle(0x2e1a12).fillRect(x, y, w, h);
      g.fillStyle(col).fillRect(x + 2, y + 2, w - 4, h - 4);
      g.fillStyle(0xffffff, 0.2).fillRect(x + 2, y + 2, w - 4, 2);
    };
    const dot = (x: number, y: number, rad: number, col: number) => { g.fillStyle(col); pixelDisc(g, x, y, rad); };
    const glow = (x: number, y: number) => {
      g.fillStyle(0xffd27a, 0.12); pixelDisc(g, x, y, 34);
      g.fillStyle(0xffd27a, 0.2); pixelDisc(g, x, y, 18);
    };
    const lamp = (x: number, y: number) => {
      glow(x, y);
      r(x - 2, y, 5, 16, 0x6b4128);
      r(x - 9, y - 10, 19, 12, 0xffd98a);
    };
    const plant = (x: number, y: number) => {
      for (const [dx, dy] of [[-8, -6], [8, -8], [0, -17], [-5, -13], [6, -2]]) {
        dot(x + dx, y + dy, 8, 0x25502f);
        dot(x + dx - 1, y + dy - 2, 5, 0x4f8a4b);
      }
      r(x - 8, y, 16, 13, 0xbd6a45);
    };
    const books = (x: number, y: number, n: number) => {
      const cols = [0x9e3b3b, 0x3f6b8a, 0xd1a13a, 0x57794a, 0x7d5a8c];
      for (let i = 0; i < n; i++) r(x + i * 6, y + (i % 3) * 2, 7, 15 - (i % 3) * 2, cols[i % 5]);
    };
    switch (type) {
      case 'sofa': {
        if (item.room === 'library') {
          r(0, 0, 22, H, 0xd4b48e); r(16, 0, W - 20, 16, 0xe6cfae); r(16, H - 16, W - 20, 16, 0xe6cfae);
          r(18, 14, W - 22, H / 2 - 14, 0xe6cfae); r(18, H / 2, W - 22, H / 2 - 14, 0xe6cfae);
          r(16, 18, 14, 22, 0x9caf88); r(16, H - 40, 14, 22, 0xc9818a); r(30, H / 2 - 8, W - 34, 22, 0x8e3b46);
          break;
        }
        if (item.room === 'theater') {
          r(0, 22, W, H - 22, 0x8e2a36); r(0, 14, 16, H - 14, 0xa93a46); r(W - 16, 14, 16, H - 14, 0xa93a46);
          r(W / 2 - 1, 24, 3, H - 26, 0x4a1219);
          break;
        }
        const lib = (item.room as RoomId) === 'library';
        const col = lib ? 0xe6cfae : 0xc9818a;
        r(0, 14, W, H - 18, col);
        r(8, 6, W / 2 - 8, 30, col); r(W / 2, 6, W / 2 - 8, 30, col);
        r(0, 18, 14, H - 20, col); r(W - 14, 18, 14, H - 20, col);
        r(8, 34, W - 16, H - 38, lib ? 0xd4b48e : 0xb06a75);
        r(20, 18, 22, 18, 0x9caf88); r(W - 44, 18, 22, 18, 0xf0e0bc);
        r(W - 16, 20, 15, 30, 0x8e3b46);
        r(6, H - 5, 8, 7, 0x6b4128); r(W - 14, H - 5, 8, 7, 0x6b4128);
        r(44, 24, 16, 14, 0xd1a13a);
        if (!lib) { r(W - 66, 24, 16, 14, 0xf3d9d6); r(14, 36, 22, 18, 0x7f9670); }
        break;
      }
      case 'tv': {
        r(4, 0, W - 8, 46, 0x1d1b20);
        if (this.textures.exists('tv_picture')) c.add([g, this.add.image(W / 2, 23, 'tv_picture').setDisplaySize(W - 18, 38)]);
        else {
          // original placeholder scene
          g.fillStyle(0x8cc7d8).fillRect(9, 4, W - 18, 38);
          dot(32, 16, 7, 0xffe28a);
          g.fillStyle(0x5f8f4e).fillEllipse(38, 40, 60, 22).fillEllipse(92, 42, 70, 18);
          r(80, 18, 12, 22, 0xd9c7b0); r(96, 24, 10, 16, 0xd9c7b0);
          g.fillStyle(0x9e3b3b).fillTriangle(78, 19, 86, 8, 94, 19).fillTriangle(94, 25, 101, 17, 108, 25);
        }
        const m = this.add.graphics();
        m.fillStyle(0x2e1a12).fillRect(0, 47, W, 17);
        m.fillStyle(0x8a5530).fillRect(2, 49, W - 4, 13);
        for (const x of [8, W - 20]) m.fillStyle(0x2a2630).fillRect(x, 40, 12, 14);
        m.fillStyle(0xd1a13a).fillRect(40, 54, 8, 3).fillRect(W - 48, 54, 8, 3);
        c.add(m);
        break;
      }
      case 'rug':
        g.fillStyle(0x7d2f3a).fillRect(2, 2, W - 4, H - 4);
        g.fillStyle(0xe8d3a6).fillRect(8, 8, W - 16, H - 16);
        g.fillStyle(0x93404a).fillRect(12, 12, W - 24, H - 24);
        for (let x = 26; x < W - 20; x += 24)
          for (let y = 24; y < H - 16; y += 24) { dot(x, y, 5, 0xd1a13a); dot(x, y, 2, 0xf3d9d6); }
        break;
      case 'bed':
        r(0, 0, W, 26, 0x6b4128); r(4, 18, W - 8, H - 20, 0xf4ead2);
        r(10, 24, 34, 18, 0xffffff); r(W - 44, 24, 34, 18, 0xffffff);
        r(4, 46, W - 8, H - 50, 0xc9818a); r(4, H - 24, W - 8, 12, 0x9caf88);
        r(20, 36, 22, 14, 0x9caf88); r(W - 42, 36, 22, 14, 0xe59aa6);
        break;
      case 'bookshelf_classics':
        r(0, 0, W, H, 0x6b4128);
        for (let y = 5; y < H - 16; y += 19) { books(6, y, 7); dot(W - 11, y + 9, 5, 0xbd6a45); r(3, y + 15, W - 6, 5, 0x8a5530); }
        if (item.room === 'library' && item.grid_x > 14) plant(W - 16, -10);
        break;
      case 'fireplace':
        glow(W / 2, H - 12);
        r(4, 6, W - 8, H - 6, 0xa85a44);
        for (let y = 16; y < H; y += 9) g.fillStyle(0xe0b8a0, 0.5).fillRect(8, y, W - 16, 1);
        r(0, 4, W, 10, 0x6b4128); r(24, 24, W - 48, H - 24, 0x241310);
        r(10, -6, 7, 11, 0xf4ead2); r(W - 17, -6, 7, 11, 0xf4ead2); dot(W / 2, -2, 8, 0xd1a13a);
        break;
      case 'coffee_table':
      case 'dining_table':
        r(5, H - 12, 6, 14, 0x4a2a1a); r(W - 11, H - 12, 6, 14, 0x4a2a1a);
        r(0, 4, W, H - 12, 0x8a5530);
        r(W / 2 - 10, 6, 20, H - 16, 0xe8d3a6);
        dot(14, H / 2, 6, 0xf4ead2); dot(W - 14, H / 2, 6, 0xf4ead2);
        if (type === 'dining_table') { dot(W / 2, H / 2, 10, 0xf4ead2); dot(W / 2 - 4, H / 2 - 2, 4, 0xc0392b); dot(W / 2 + 4, H / 2, 4, 0xe8a13a); }
        else dot(W / 2, H / 2 - 8, 5, 0xe59aa6); dot(W / 2 + 5, H / 2 - 4, 4, 0xffd98a);
        break;
      case 'reading_chair':
      case 'theater_seat': {
        if (item.room === 'library') {
          r(W - 22, 2, 22, H - 4, 0x7f9670); r(8, 0, W - 24, 16, 0x8fa878); r(8, H - 16, W - 24, 16, 0x8fa878);
          r(12, 14, W - 32, H - 28, 0x8fa878); r(W - 32, 20, 14, 24, 0xf0e0bc);
          break;
        }
        const col = type === 'theater_seat' ? 0xa22c36 : 0x7f9670;
        r(6, 4, W - 12, 34, col); r(0, 22, 14, H - 24, col); r(W - 14, 22, 14, H - 24, col);
        r(12, 32, W - 24, H - 36, col); if (item.room === 'living' && type === 'reading_chair') r(34, 8, 20, 34, 0xe8d3a6); dot(7, 27, 4, 0x1d1b20); dot(W - 7, 27, 4, 0x1d1b20);
        break;
      }
      case 'chair': r(6, 2, 20, 18, 0x6b4128); r(4, 16, 24, 14, 0xbd6a45); break;
      case 'stove':
        r(0, -4, W, H + 4, 0xb8bcc0);
        for (const [x, y] of [[9, 3], [23, 3], [9, 12], [23, 12]]) dot(x, y, 4, 0x2a2630);
        r(5, 18, 22, 11, 0x3a3038); r(10, -12, 13, 12, 0x9e3b3b);
        break;
      case 'sink':
      case 'counter':
        r(0, 8, W, H - 8, 0x8fa878); r(0, 0, W, 12, 0xb9804a);
        for (let x = 10; x < W; x += 32) r(x, 17, 12, 5, 0xd1a13a);
        if (type === 'sink') { r(5, 1, 22, 9, 0xcfd8dc); r(14, -10, 5, 12, 0xcfd8dc); }
        else if (item.room === 'bedroom') { r(8, -6, 24, 8, 0xd1a13a); dot(16, -3, 3, 0xe59aa6); dot(25, -3, 3, 0x8cc7d8); r(W - 20, -12, 9, 14, 0xf3d9d6); }
        else { r(6, -12, 14, 14, 0x3a3038); r(W - 22, -8, 16, 11, 0xf4ead2); if (W > 70) plant(W / 2, -10); }
        break;
      case 'fridge':
        r(2, 0, W - 4, H, 0xe9e4da); r(2, 24, W - 4, 3, 0xb8bcc0); r(22, 30, 4, 16, 0x8a8f94);
        dot(10, 10, 3, 0x9e3b3b); dot(18, 15, 3, 0x3f6b8a); r(8, 36, 11, 13, 0xffd98a);
        break;
      case 'wardrobe':
        r(0, -8, W, H + 8, 0x8a5530); r(W / 2 - 1, -4, 3, H, 0x4a2a1a);
        dot(W / 2 - 6, H / 2, 2, 0xd1a13a); dot(W / 2 + 6, H / 2, 2, 0xd1a13a);
        break;
      case 'desk':
        r(0, 4, W, 20, 0x8a5530); r(3, 22, 6, 10, 0x4a2a1a); r(W - 9, 22, 6, 10, 0x4a2a1a);
        r(10, 7, 22, 12, 0xf4ead2); lamp(W - 14, -2);
        break;
      case 'nightstand':
      case 'side_table':
        r(2, 10, 28, 20, 0x8a5530); r(12, 18, 8, 4, 0xd1a13a); lamp(12, -4); r(20, 3, 9, 9, 0xf4ead2);
        break;
      case 'lamp': glow(16, -6); r(14, -4, 5, 32, 0x6b4128); r(5, -16, 23, 16, 0xffd98a); break;
      case 'plant': plant(16, 17); break;
      case 'popcorn_stand':
        r(2, -10, 28, 40, 0xc0392b); r(6, -5, 20, 17, 0xcfe8ee);
        for (let i = 0; i < 6; i++) dot(10 + (i % 3) * 6, 5 + Math.floor(i / 3) * 4, 3, 0xffe28a);
        break;
      case 'painting':
        r(1, 2, 30, 26, 0xd1a13a); r(5, 6, 22, 18, 0x8cc7d8); g.fillStyle(0x57794a).fillEllipse(16, 21, 20, 8); break;
      case 'clock': dot(16, 14, 12, 0x6b4128); dot(16, 14, 9, 0xf4ead2); r(15, 7, 3, 9, 0x2e1a12); r(15, 13, 9, 3, 0x2e1a12); break;
      case 'sconce': glow(16, 16); r(11, 8, 11, 12, 0xffd98a); r(13, 20, 7, 5, 0xd1a13a); break;
      case 'shelf':
        r(0, 22, 64, 6, 0x8a5530); books(4, 7, 4); dot(36, 16, 6, 0xf4ead2); r(48, 8, 11, 14, 0xbd6a45); break;
      case 'console': r(0, 12, 32, 16, 0x8a5530); dot(10, 9, 7, 0x3f6b8a); dot(9, 8, 3, 0xd1a13a); lamp(23, -4); break;
      case 'shoe_rack': r(1, 10, 30, 20, 0x8a5530); r(5, 14, 10, 6, 0x3a3038); r(18, 22, 10, 6, 0x9e3b3b); break;
      case 'coat_rack': r(14, -18, 5, 46, 0x6b4128); r(3, -12, 14, 26, 0x3f6b8a); r(17, -8, 12, 24, 0xbd6a45); break;
      case 'bathtub': r(0, 10, W, H - 12, 0xf4f1ea); r(8, 18, W - 16, H - 30, 0x8cc7d8); r(6, 0, 6, 16, 0xb8bcc0); for (let i = 0; i < 6; i++) dot(20 + i * 11, 26 + (i % 2) * 6, 5, 0xffffff); break;
      case 'basin': r(3, -22, 26, 20, 0xcfe8ee); r(2, 4, 28, 10, 0xf4f1ea); r(10, 14, 12, 18, 0xd9d2c4); r(14, -2, 4, 8, 0xb8bcc0); break;
      case 'toilet': r(6, -8, 20, 16, 0xf4f1ea); r(4, 8, 24, 14, 0xffffff); r(9, 20, 14, 10, 0xd9d2c4); break;
      case 'ottoman': r(4, 8, 24, 18, 0x7f9670); r(7, 25, 5, 5, 0x6b4128); r(20, 25, 5, 5, 0x6b4128); break;
      case 'basket': r(3, 4, 12, 14, 0x9caf88); r(15, 2, 12, 16, 0xc9818a); r(2, 14, 28, 17, 0xb9804a); r(2, 18, 28, 4, 0x8a5530); break;
      case 'bench': r(2, 6, W - 4, 16, 0xc9818a); r(6, 21, 6, 9, 0x6b4128); r(W - 12, 21, 6, 9, 0x6b4128); break;
      case 'stool': r(7, 6, 18, 10, 0xbd6a45); r(9, 15, 4, 15, 0x6b4128); r(19, 15, 4, 15, 0x6b4128); break;
      case 'tall_plant': plant(16, -6); plant(16, 16); break;
      case 'island': r(0, 6, W, H - 6, 0x8fa878); r(-3, 0, W + 6, 12, 0xb9804a); r(8, -5, 22, 8, 0xe8d3a6); dot(46, -2, 7, 0xc0392b); r(10, 18, 16, 4, 0xd1a13a); break;
      case 'rack': r(2, 4, 28, 26, 0x8a5530); books(5, 7, 4); r(6, 20, 20, 7, 0xf4ead2); break;
      case 'herbs': for (const x of [2, 18]) { r(x + 6, 0, 2, 10, 0x6b4128); dot(x + 7, 14, 8, 0x4f8a4b); r(x + 1, 16, 13, 10, 0xbd6a45); } break;
      case 'door': r(2, 0, W - 4, 24, 0x6b4128); dot(W - 14, 12, 3, 0xd1a13a); break;
      case 'cat_tree': r(12, 8, 9, H - 14, 0xd9c7b0); r(0, 0, 32, 12, 0x9caf88); r(2, H - 12, 28, 12, 0x9caf88); dot(27, 20, 5, 0xe59aa6); break;
      case 'cat_bed': g.fillStyle(0xbd6a45).fillEllipse(W / 2, 17, 56, 28); g.fillStyle(0xf3d9d6).fillEllipse(W / 2, 17, 40, 18); break;
      case 'bowls': dot(9, 20, 8, 0x3f6b8a); dot(9, 19, 4, 0xbd6a45); dot(24, 20, 8, 0x9e3b3b); dot(24, 19, 4, 0x8cc7d8); break;
    }
    if (!c.exists(g)) c.addAt(g, 0);

    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, W, H), Phaser.Geom.Rectangle.Contains);

    c.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.dragItemId) return;
      pointer.event?.stopPropagation?.();
      if (!this.buildMode) {
        this.callbacks?.onSelectFurniture(item, pointer.x, pointer.y);
      }
    });

    if (this.buildMode && this.inWalkableBounds(item.grid_x, item.grid_y)) this.enableDrag(c, item);

    return c;
  }

  /** Build-mode drag — snap to free grid cells only (no overlaps) */
  private enableDrag(container: Phaser.GameObjects.Container, item: FurnitureItem) {
    this.input.setDraggable(container);
    container.setData('itemId', item.id);

    container.on('dragstart', () => {
      this.dragItemId = item.id;
      container.setAlpha(0.7);
    });

    container.on('drag', (_pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
      container.x = dragX;
      container.y = dragY;
      const g = this.screenToGrid(dragX + T / 2, dragY + T / 2);
      const free =
        this.canPlace(item, g.x, g.y);
      container.setAlpha(free ? 0.85 : 0.4);
    });

    container.on('dragend', () => {
      const g = this.screenToGrid(container.x + T / 2, container.y + T / 2);
      const free =
        this.canPlace(item, g.x, g.y);

      if (free) {
        const room = this.detectRoom(g.x, g.y);
        const updated: FurnitureItem = {
          ...item,
          grid_x: g.x,
          grid_y: g.y,
          room,
        };
        // Optimistic local update
        this.furniture = this.furniture.map((f) => (f.id === item.id ? updated : f));
        this.callbacks?.onFurnitureMoved(updated);
      }

      this.dragItemId = null;
      this.renderFurniture();
    });
  }

  private canPlace(item: FurnitureItem, x: number, y: number): boolean {
    const [w, h] = this.size(item);
    for (let dx = 0; dx < w; dx++)
      for (let dy = 0; dy < h; dy++)
        if (!this.inWalkableBounds(x + dx, y + dy) || this.isCellOccupied(x + dx, y + dy, item.id)) return false;
    return true;
  }

  // ─── Player ──────────────────────────────────────────────────

  private createLocalPlayer() {
    this.playerContainer = this.buildAvatarContainer(this.localConfig, false);
    this.syncPlayerPosition();
  }

  private buildAvatarContainer(cfg: AvatarConfig, isRemote: boolean): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0);
    const body = this.add.image(0, 10, sprite(this, cfg)).setOrigin(0.5, 1).setScale(0.5);
    c.add(body);
    c.setData('cfg', cfg);

    const name = this.add
      .text(0, 14, isRemote ? cfg.name : cfg.name, {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: isRemote ? '#c4b5fd' : '#fff8eb',
        backgroundColor: '#00000055',
        padding: { x: 3, y: 1 },
      })
      .setOrigin(0.5, 0);
    c.add(name);
    c.setDepth(50);
    return c;
  }

  private syncPlayerPosition() {
    if (!this.playerContainer) return;
    this.pose(this.playerContainer, this.localAction, this.localPos.x, this.localPos.y);
  }

  private stepPlayerAlongPath(delta: number) {
    if (!this.localPath.length) return;
    this.moveTimer += delta;
    if (this.moveTimer < this.stepMs) return;
    this.moveTimer = 0;

    const next = this.localPath.shift()!;
    this.localPos = next;
    this.localAction = this.localPath.length ? 'walk' : 'idle';
    this.syncPlayerPosition();
    this.callbacks?.onMovePlayer(this.localPos.x, this.localPos.y, this.localAction);

    this.enter(this.localPos.x, this.localPos.y);
    if (this.feedGoal && !this.localPath.length) this.arriveAtBowl();
  }

  private handleWasd(delta: number) {
    this.wasdCooldown -= delta;
    if (this.wasdCooldown > 0) return;
    // pressing an arrow cancels the walk to the bowl
    const k0 = this.keys;
    if (this.feedGoal && (this.pad.x || this.pad.y || (k0 && (k0.up.isDown || k0.down.isDown || k0.left.isDown || k0.right.isDown)))) {
      this.feedGoal = false;
      this.localPath = [];
    }
    if (this.localPath.length) return;

    let dx = this.pad.x;
    let dy = this.pad.y;
    const k = this.keys;
    if (k && !this.typing()) {
      if (k.up.isDown) dy = -1;
      else if (k.down.isDown) dy = 1;
      if (k.left.isDown) dx = -1;
      else if (k.right.isDown) dx = 1;
    }

    if (dx === 0 && dy === 0) return;
    this.stand();

    const nx = this.localPos.x + dx;
    const ny = this.localPos.y + dy;
    if (!this.isWalkable(nx, ny)) return;

    this.localPos = { x: nx, y: ny };
    this.localAction = 'walk';
    this.syncPlayerPosition();
    this.callbacks?.onMovePlayer(nx, ny, 'walk');
    this.wasdCooldown = this.pace();

    this.enter(nx, ny);
  }

  // ─── Lucy (cat AI) ───────────────────────────────────────────

  private createLucy() {
    this.lucyContainer = this.add.container(0, 0);
    this.lucyBody = this.add.graphics();
    this.lucyContainer.add(this.lucyBody);
    const tag = this.add
      .text(0, 12, 'Lucy', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#fde68a',
        backgroundColor: '#00000055',
        padding: { x: 2, y: 1 },
      })
      .setOrigin(0.5, 0);
    this.lucyContainer.add(tag);
    this.syncLucyPosition();
    this.drawLucyPose();
  }

  private syncLucyPosition() {
    if (!this.lucyContainer) return;
    this.lucyContainer.setPosition((this.lucyPos.x + 0.5) * T, (this.lucyPos.y + 0.5) * T);
    this.lucyContainer.setDepth(11.05 + this.lucyPos.y);
  }

  private drawLucyPose() {
    if (!this.lucyBody) return;
    const g = this.lucyBody.clear();
    const moving = this.lucyPath.length > 0;
    const asleep = this.lucyPose === 'sleeping';
    // k outline, w fur, o ginger patch, p pink, e eye
    const art = asleep
      ? ['................', '....kkkkkk......', '..kkwwooookk.k.k', '.kwwwwoooowwkwkk', 'kwwwwwwoowwwwwwk', 'kowwwwwwwwwkkpkk', '.koooowwwwwwwwk.', '..kkkkkkkkkkkk..']
      : ['..........k...k.', '.........kpk.kpk', '.kk......kwwwwwk', 'kok......kwewewk', 'kok......kwwpwwk', '.kok.kkkkkkwwwk.', '..kokwwoooowwk..', '...kwwwooowwwk..', '...kwwwwwwwwwk..', '...kwk.kk.kwk...'];
    const legs = moving && Math.floor(this.lucyAnimT / 150) % 2 ? '....kwk...kwk...' : '...kk.....kk....';
    const rows = asleep ? art : [...art, legs];
    const colors: Record<string, number> = { k: 0x3a2418, w: 0xfff6ea, o: 0xe8964a, p: 0xf29bb0, e: 0x2e6b45 };
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const col = colors[row[i]];
        if (col === undefined) continue;
        g.fillStyle(col).fillRect((this.lucyFacing > 0 ? i : 15 - i) * 2 - 16, (j - rows.length) * 2 + 8, 2, 2);
      }
    });
  }

  private updateLucyAI(delta: number) {
    this.lucyAnimT += delta;
    this.lucyTimer += delta;

    if (this.bowlStart !== undefined) {
      this.lucyTimer = 0; // stay by the bowl
      return;
    }
    if (this.lucyPath.length) return;
    if (this.lucyPose === 'purring' && this.lucyTimer < 2500) return;

    // Follow player sometimes
    const dist =
      Math.abs(this.lucyPos.x - this.localPos.x) + Math.abs(this.lucyPos.y - this.localPos.y);

    if (this.lucyTimer > 4000) {
      this.lucyTimer = 0;
      const roll = Math.random();

      if (dist > 6 && roll < 0.45) {
        this.lucyPose = 'following';
        const path = findPathAStar(this.lucyPos, this.localPos, this.isWalkable);
        this.lucyPath = path.slice(0, Math.min(path.length, 8));
      } else if (roll < 0.6) {
        this.lucyPose = 'walking';
        const tx = Phaser.Math.Clamp(this.lucyPos.x + Phaser.Math.Between(-3, 3), 11, 26);
        const ty = Phaser.Math.Clamp(this.lucyPos.y + Phaser.Math.Between(-3, 3), 13, 21);
        this.lucyPath = findPathAStar(this.lucyPos, { x: tx, y: ty }, this.isWalkable);
      } else if (roll < 0.75) {
        this.lucyPose = 'sitting';
      } else if (roll < 0.85) {
        this.lucyPose = 'sleeping';
      } else if (roll < 0.92) {
        this.lucyPose = 'stretching';
      } else {
        this.lucyPose = 'playing';
      }
    }
  }

  private stepLucyAlongPath(delta: number) {
    if (!this.lucyPath.length) return;
    this.lucyMoveTimer += delta;
    if (this.lucyMoveTimer < this.lucyStepMs) return;
    this.lucyMoveTimer = 0;

    const next = this.lucyPath.shift()!;
    if (next.x !== this.lucyPos.x) this.lucyFacing = next.x > this.lucyPos.x ? 1 : -1;
    this.lucyPos = next;
    this.syncLucyPosition();

    if (!this.lucyPath.length) {
      this.lucyPose = this.lucyPose === 'following' ? 'idle' : 'sitting';
      this.petState = {
        ...this.petState,
        grid_x: this.lucyPos.x,
        grid_y: this.lucyPos.y,
      };
    }
  }
}
