import Phaser from 'phaser';
import { GRID_COLS, GRID_ROWS, ROOM_ZONES } from '../data/defaultHouse';
import {
  AvatarConfig,
  FurnitureItem,
  PetState,
  PlayerAction,
  PlayerPresenceState,
  RoomId,
} from '../types/game';
import { findPathAStar, GridPoint } from './pathfinding';

export interface HouseSceneCallbacks {
  onSelectFurniture: (item: FurnitureItem, screenX: number, screenY: number) => void;
  onPetLucy: () => void;
  onMovePlayer: (x: number, y: number, action: PlayerAction) => void;
  onFurnitureMoved: (item: FurnitureItem) => void;
  onRoomChange: (room: RoomId) => void;
}

const TILE_W = 48;
const TILE_H = 24;

const THEATER_STREAM_KEY = 'theater_stream_tex';
const THEATER_VIDEO_W = 320;
const THEATER_VIDEO_H = 180;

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

  private localPos: GridPoint = { x: 12, y: 14 };
  private localAction: PlayerAction = 'idle';
  private localPath: GridPoint[] = [];
  private moveTimer = 0;
  private readonly stepMs = 140;

  private playerContainer?: Phaser.GameObjects.Container;
  private playerBubble?: Phaser.GameObjects.Container;
  private remoteContainers = new Map<string, Phaser.GameObjects.Container>();

  private lucyContainer?: Phaser.GameObjects.Container;
  private lucyBody?: Phaser.GameObjects.Graphics;
  private lucyPos: GridPoint = { x: 10, y: 15 };
  private lucyPath: GridPoint[] = [];
  private lucyPose: LucyPose = 'idle';
  private lucyTimer = 0;
  private lucyAnimT = 0;
  private lucyFacing = 1;
  private lucyMoveTimer = 0;
  private readonly lucyStepMs = 220;
  private petState: PetState = {
    id: 'lucy',
    grid_x: 10,
    grid_y: 15,
    mood: 'happy',
    last_petted_at: new Date().toISOString(),
  };

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyW?: Phaser.Input.Keyboard.Key;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyS?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;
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

  private dragItemId: string | null = null;
  private dragGhost?: Phaser.GameObjects.Container;
  private lastRoom: RoomId = 'living';

  constructor() {
    super({ key: 'HouseScene' });
  }

  // ─── Lifecycle ───────────────────────────────────────────────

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
    this.createLucy();
    this.setupKeyboard();
    this.layoutTheaterScreen();

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.rightButtonDown()) return;

      if (this.lucyContainer) {
        const bounds = this.lucyContainer.getBounds();
        if (Phaser.Geom.Rectangle.Contains(bounds, pointer.worldX, pointer.worldY)) {
          this.callbacks?.onPetLucy();
          this.lucyPose = 'purring';
          this.lucyTimer = 0;
          this.spawnHeartBurst(this.lucyContainer.x, this.lucyContainer.y - 20);
          return;
        }
      }

      if (this.buildMode) return;

      const grid = this.screenToGrid(pointer.worldX, pointer.worldY);
      if (!this.inWalkableBounds(grid.x, grid.y)) return;
      if (!this.isWalkable(grid.x, grid.y)) return;
      this.walkTo(grid.x, grid.y, 'idle');
    });

    this.scale.on('resize', () => {
      this.computeOrigin();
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
    this.handleWasd(delta);
    this.stepPlayerAlongPath(delta);
    this.updateLucyAI(delta);
    this.stepLucyAlongPath(delta);
    this.drawLucyPose();
  }

  // ─── Theater stream → cinema screen ─────────────────────────

  /** App calls this when local/remote screen-share starts or stops */
  public setTheaterStream(stream: MediaStream | null) {
    this.theaterStream = stream;
    this.theaterHasVideoFrame = false;

    if (!stream) {
      this.detachTheaterVideo();
      this.drawTheaterPlaceholder();
      return;
    }

    this.attachTheaterVideo(stream);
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

      // Cover-fit
      const scale = Math.max(THEATER_VIDEO_W / vw, THEATER_VIDEO_H / vh);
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
    const x = Math.round(p.x);
    const y = Math.round(p.y - 10);
    this.theaterScreenWorldPos = { x, y };

    const depth = 12 + screenItem.grid_x + screenItem.grid_y;

    // Outer wooden/purple bezel
    if (!this.theaterFrameGfx) {
      this.theaterFrameGfx = this.add.graphics().setDepth(depth);
    }
    this.theaterFrameGfx.clear().setDepth(depth);
    this.theaterFrameGfx.fillStyle(0x2a1838, 1);
    this.theaterFrameGfx.fillRoundedRect(x - 44, y - 56, 88, 52, 4);
    this.theaterFrameGfx.lineStyle(2, 0x7c3aed, 0.95);
    this.theaterFrameGfx.strokeRoundedRect(x - 44, y - 56, 88, 52, 4);
    // Stand
    this.theaterFrameGfx.fillStyle(0x1a1020, 1);
    this.theaterFrameGfx.fillRect(x - 6, y - 4, 12, 8);

    if (!this.theaterScreenImage) {
      this.ensureTheaterTexture();
      this.theaterScreenImage = this.add
        .image(x, y - 8, THEATER_STREAM_KEY)
        .setOrigin(0.5, 1)
        .setDisplaySize(80, 44)
        .setDepth(depth + 0.5);
    } else {
      this.theaterScreenImage.setPosition(x, y - 8).setDepth(depth + 0.5);
    }

    if (!this.theaterPlaceholder) {
      this.theaterPlaceholder = this.add.graphics().setDepth(depth + 0.4);
    } else {
      this.theaterPlaceholder.setDepth(depth + 0.4);
    }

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

    g.fillStyle(0x0c1020, 1);
    g.fillRect(x - 40, y - 52, 80, 44);
    g.lineStyle(1, 0xa78bfa, 0.7);
    g.strokeRect(x - 40, y - 52, 80, 44);
    // Play diamond
    g.fillStyle(0xa78bfa, 0.9);
    g.fillTriangle(x - 6, y - 42, x - 6, y - 22, x + 12, y - 32);
    // Soft glow bar
    g.fillStyle(0x6d28d9, 0.35);
    g.fillRect(x - 28, y - 16, 56, 3);

    if (this.theaterScreenImage) this.theaterScreenImage.setVisible(false);
  }

  // ─── Public API ──────────────────────────────────────────────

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
    this.lucyPos = { x: pet.grid_x, y: pet.grid_y };
    if (pet.mood === 'purring') {
      this.lucyPose = 'purring';
      this.lucyTimer = 0;
    }
    this.syncLucyPosition();
  }

  public setBubble(text: string) {
    if (!this.playerContainer) return;
    if (this.playerBubble) {
      this.playerBubble.destroy(true);
      this.playerBubble = undefined;
    }
    const bubble = this.add.container(0, -48);
    const label = this.add
      .text(0, 0, text.slice(0, 56), {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#1e1b18',
        backgroundColor: '#fff8eb',
        padding: { x: 6, y: 4 },
        wordWrap: { width: 130 },
      })
      .setOrigin(0.5, 1);
    bubble.add(label);
    this.playerContainer.add(bubble);
    this.playerBubble = bubble;
    this.time.delayedCall(3200, () => {
      if (this.playerBubble === bubble) {
        bubble.destroy(true);
        this.playerBubble = undefined;
      }
    });
  }

  public updateRemotePlayers(players: PlayerPresenceState[]) {
    const seen = new Set<string>();
    for (const p of players) {
      const id = p.peerId;
      seen.add(id);
      let c = this.remoteContainers.get(id);
      if (!c) {
        c = this.buildAvatarContainer(p.config ?? this.localConfig, true);
        this.remoteContainers.set(id, c);
      }
      const pos = this.gridToScreen(p.grid_x, p.grid_y);
      c.setPosition(Math.round(pos.x), Math.round(pos.y));
      c.setDepth(20 + p.grid_x + p.grid_y);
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
    if (!this.input.keyboard) return;
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
    this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
  }

  private computeOrigin() {
    const w = this.scale.width || window.innerWidth || 1280;
    this.originX = Math.max(280, Math.floor(w * 0.5));
    this.originY = 80;
  }

  private gridToScreen(gx: number, gy: number): { x: number; y: number } {
    return {
      x: this.originX + (gx - gy) * (TILE_W / 2),
      y: this.originY + (gx + gy) * (TILE_H / 2),
    };
  }

  private screenToGrid(sx: number, sy: number): GridPoint {
    const dx = sx - this.originX;
    const dy = sy - this.originY;
    const gx = Math.round((dx / (TILE_W / 2) + dy / (TILE_H / 2)) / 2);
    const gy = Math.round((dy / (TILE_H / 2) - dx / (TILE_W / 2)) / 2);
    return { x: gx, y: gy };
  }

  private inWalkableBounds(x: number, y: number): boolean {
    return x >= 1 && y >= 4 && x < GRID_COLS - 1 && y < GRID_ROWS - 1;
  }

  private isCellOccupied(x: number, y: number, ignoreId?: string): boolean {
    return this.furniture.some(
      (f) => f.grid_x === x && f.grid_y === y && f.id !== ignoreId && f.item_type !== 'rug'
    );
  }

  private isWalkable = (x: number, y: number): boolean => {
    if (!this.inWalkableBounds(x, y)) return false;
    // Rugs are walkable; solid furniture is not
    return !this.furniture.some(
      (f) => f.grid_x === x && f.grid_y === y && f.item_type !== 'rug'
    );
  };

  private detectRoom(x: number, y: number): RoomId {
    for (const [id, z] of Object.entries(ROOM_ZONES) as [RoomId, (typeof ROOM_ZONES)[RoomId]][]) {
      if (x >= z.minX && x <= z.maxX && y >= z.minY && y <= z.maxY) return id;
    }
    return 'living';
  }

  private rebuildStaticMap() {
    if (!this.floorGraphics || !this.labelsLayer) return;
    this.floorGraphics.clear();
    this.labelsLayer.removeAll(true);

    const roomColors: Record<RoomId, number> = {
      living: 0xe8d4a8,
      kitchen: 0xf0e0c0,
      bedroom: 0xe8c8d0,
      library: 0xc8b090,
      theater: 0x3a3450,
    };

    for (let y = 4; y < GRID_ROWS - 1; y++) {
      for (let x = 1; x < GRID_COLS - 1; x++) {
        const room = this.detectRoom(x, y);
        const base = roomColors[room];
        const shade =
          (x + y) % 2 === 0 ? base : Phaser.Display.Color.ValueToColor(base).darken(8).color;
        const p = this.gridToScreen(x, y);
        this.floorGraphics.fillStyle(shade, 1);
        this.floorGraphics.lineStyle(1, 0x2a2018, 0.35);
        this.floorGraphics.beginPath();
        this.floorGraphics.moveTo(p.x, p.y);
        this.floorGraphics.lineTo(p.x + TILE_W / 2, p.y + TILE_H / 2);
        this.floorGraphics.lineTo(p.x, p.y + TILE_H);
        this.floorGraphics.lineTo(p.x - TILE_W / 2, p.y + TILE_H / 2);
        this.floorGraphics.closePath();
        this.floorGraphics.fillPath();
        this.floorGraphics.strokePath();
      }
    }

    (Object.keys(ROOM_ZONES) as RoomId[]).forEach((roomId) => {
      const z = ROOM_ZONES[roomId];
      const center = this.gridToScreen((z.minX + z.maxX) / 2, z.minY + 0.15);
      const label = this.add
        .text(Math.round(center.x), Math.round(center.y - 16), z.name.toUpperCase(), {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: roomId === 'theater' ? '#fde68a' : '#3d2c2e',
          backgroundColor: roomId === 'theater' ? '#1e1b2e99' : '#fff8ebcc',
          padding: { x: 4, y: 2 },
        })
        .setOrigin(0.5);
      this.labelsLayer!.add(label);
    });

    this.drawBeachWindow();
  }

  private drawBeachWindow() {
    if (!this.windowGraphics) return;
    this.windowGraphics.clear();

    const p = this.gridToScreen(13.5, 10);
    const w = 128;
    const h = 40;
    const x = Math.round(p.x - w / 2);
    const y = Math.round(p.y - 58);

    this.windowGraphics.fillStyle(0x4a3020, 1);
    this.windowGraphics.fillRect(x - 4, y - 4, w + 8, h + 8);

    if (this.isDaytime) {
      this.windowGraphics.fillStyle(0x6bb8f0, 1);
      this.windowGraphics.fillRect(x, y, w, Math.floor(h * 0.55));
      this.windowGraphics.fillStyle(0xf5c84a, 1);
      this.windowGraphics.fillRect(x + w - 28, y + 8, 12, 12);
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
      this.windowGraphics.fillRect(x + 50, y + 8, 2, 2);
      this.windowGraphics.fillRect(x + 80, y + 16, 2, 2);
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
      // Cinema screen visual is handled by layoutTheaterScreen (video layer)
      if (item.item_type === 'cinema_screen') {
        // Still register a clickable hit area
        const p = this.gridToScreen(item.grid_x, item.grid_y);
        const hit = this.add.container(Math.round(p.x), Math.round(p.y - 20));
        const g = this.add.graphics();
        g.fillStyle(0xffffff, 0.001);
        g.fillRect(-42, -40, 84, 56);
        hit.add(g);
        hit.setSize(84, 56);
        hit.setDepth(11 + item.grid_x + item.grid_y);
        hit.setInteractive(
          new Phaser.Geom.Rectangle(-42, -40, 84, 56),
          Phaser.Geom.Rectangle.Contains
        );
        hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
          pointer.event?.stopPropagation?.();
          this.callbacks?.onSelectFurniture(item, pointer.x, pointer.y);
        });
        if (this.buildMode) this.enableDrag(hit, item);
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
    const c = this.add.container(Math.round(p.x), Math.round(p.y));
    const g = this.add.graphics();
    const depth = 10 + item.grid_x + item.grid_y;
    c.setDepth(depth);

    const type = item.item_type;
    // Simple isometric-ish props
    switch (type) {
      case 'sofa':
        g.fillStyle(0xc47a6a, 1);
        g.fillRect(-22, -10, 44, 16);
        g.fillStyle(0xa85a4c, 1);
        g.fillRect(-22, -18, 10, 10);
        g.fillRect(12, -18, 10, 10);
        break;
      case 'coffee_table':
        g.fillStyle(0x8b5a2b, 1);
        g.fillRect(-12, -4, 24, 12);
        break;
      case 'tv_stand':
        g.fillStyle(0x3d2c2e, 1);
        g.fillRect(-16, -8, 32, 14);
        g.fillStyle(0x111827, 1);
        g.fillRect(-12, -22, 24, 14);
        break;
      case 'plant':
        g.fillStyle(0x8b5a2b, 1);
        g.fillRect(-5, 0, 10, 8);
        g.fillStyle(0x3d8b5a, 1);
        g.fillCircle(0, -8, 10);
        break;
      case 'dining_table':
        g.fillStyle(0xa67c52, 1);
        g.fillRect(-16, -6, 32, 14);
        break;
      case 'chair':
      case 'reading_chair':
      case 'theater_seat':
        g.fillStyle(type === 'theater_seat' ? 0x5b21b6 : 0x7c5c4a, 1);
        g.fillRect(-8, -6, 16, 12);
        g.fillRect(-8, -14, 16, 8);
        break;
      case 'stove':
        g.fillStyle(0x6b7280, 1);
        g.fillRect(-12, -10, 24, 16);
        g.fillStyle(0xef4444, 1);
        g.fillCircle(-5, -4, 3);
        g.fillCircle(5, -4, 3);
        break;
      case 'fridge':
        g.fillStyle(0xe5e7eb, 1);
        g.fillRect(-10, -24, 20, 32);
        g.fillStyle(0x9ca3af, 1);
        g.fillRect(6, -10, 2, 8);
        break;
      case 'bed':
        g.fillStyle(0xf8fafc, 1);
        g.fillRect(-18, -12, 36, 20);
        g.fillStyle(0x93c5fd, 1);
        g.fillRect(-18, -16, 36, 8);
        break;
      case 'nightstand':
        g.fillStyle(0x92400e, 1);
        g.fillRect(-8, -8, 16, 14);
        break;
      case 'wardrobe':
        g.fillStyle(0x78350f, 1);
        g.fillRect(-14, -28, 28, 36);
        g.lineStyle(1, 0x451a03, 1);
        g.strokeRect(-14, -28, 28, 36);
        g.lineBetween(0, -28, 0, 8);
        break;
      case 'bookshelf_classics':
        g.fillStyle(0x5c4033, 1);
        g.fillRect(-14, -28, 28, 36);
        g.fillStyle(0xdc2626, 1);
        g.fillRect(-12, -24, 6, 10);
        g.fillStyle(0x2563eb, 1);
        g.fillRect(-4, -24, 6, 10);
        g.fillStyle(0xca8a04, 1);
        g.fillRect(4, -24, 6, 10);
        g.fillStyle(0x16a34a, 1);
        g.fillRect(-12, -10, 6, 10);
        g.fillStyle(0x7c3aed, 1);
        g.fillRect(-4, -10, 6, 10);
        break;
      case 'desk':
        g.fillStyle(0x92400e, 1);
        g.fillRect(-18, -8, 36, 14);
        g.fillRect(-16, 4, 4, 8);
        g.fillRect(12, 4, 4, 8);
        break;
      case 'popcorn_stand':
        g.fillStyle(0xfbbf24, 1);
        g.fillRect(-10, -16, 20, 22);
        g.fillStyle(0xef4444, 1);
        g.fillRect(-10, -16, 20, 4);
        break;
      case 'rug':
        g.fillStyle(0xc4a484, 0.85);
        g.fillEllipse(0, 4, 40, 18);
        break;
      case 'lamp':
        g.fillStyle(0x44403c, 1);
        g.fillRect(-2, -4, 4, 14);
        g.fillStyle(0xfde68a, 1);
        g.fillCircle(0, -12, 8);
        break;
      default:
        g.fillStyle(0x78716c, 1);
        g.fillRect(-10, -8, 20, 14);
    }

    c.add(g);

    if (item.label) {
      const t = this.add
        .text(0, 14, item.label, {
          fontFamily: 'monospace',
          fontSize: '8px',
          color: '#fff8eb',
          backgroundColor: '#00000066',
          padding: { x: 2, y: 1 },
        })
        .setOrigin(0.5, 0);
      c.add(t);
    }

    const hitW = 40;
    const hitH = 36;
    c.setSize(hitW, hitH);
    c.setInteractive(
      new Phaser.Geom.Rectangle(-hitW / 2, -hitH / 2, hitW, hitH),
      Phaser.Geom.Rectangle.Contains
    );

    c.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.dragItemId) return;
      pointer.event?.stopPropagation?.();
      if (!this.buildMode) {
        this.callbacks?.onSelectFurniture(item, pointer.x, pointer.y);
      }
    });

    if (this.buildMode) this.enableDrag(c, item);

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
      const g = this.screenToGrid(dragX, dragY);
      const free =
        this.inWalkableBounds(g.x, g.y) && !this.isCellOccupied(g.x, g.y, item.id);
      container.setAlpha(free ? 0.85 : 0.4);
    });

    container.on('dragend', () => {
      const g = this.screenToGrid(container.x, container.y);
      const free =
        this.inWalkableBounds(g.x, g.y) && !this.isCellOccupied(g.x, g.y, item.id);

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

  // ─── Player ──────────────────────────────────────────────────

  private createLocalPlayer() {
    this.playerContainer = this.buildAvatarContainer(this.localConfig, false);
    this.syncPlayerPosition();
  }

  private buildAvatarContainer(cfg: AvatarConfig, isRemote: boolean): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0);
    const g = this.add.graphics();

    const skin = Phaser.Display.Color.HexStringToColor(cfg.skinTone).color;
    const hair = Phaser.Display.Color.HexStringToColor(cfg.hairColor).color;
    const shirt = Phaser.Display.Color.HexStringToColor(cfg.shirtColor).color;
    const pants = Phaser.Display.Color.HexStringToColor(cfg.pantsColor).color;

    // Shadow
    g.fillStyle(0x000000, 0.25);
    g.fillEllipse(0, 6, 18, 8);
    // Legs
    g.fillStyle(pants, 1);
    g.fillRect(-6, 0, 5, 10);
    g.fillRect(1, 0, 5, 10);
    // Body
    g.fillStyle(shirt, 1);
    g.fillRect(-7, -12, 14, 14);
    // Head
    g.fillStyle(skin, 1);
    g.fillCircle(0, -18, 7);
    // Hair
    g.fillStyle(hair, 1);
    g.fillCircle(0, -22, 7);
    g.fillRect(-7, -22, 14, 6);

    c.add(g);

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
    const p = this.gridToScreen(this.localPos.x, this.localPos.y);
    this.playerContainer.setPosition(Math.round(p.x), Math.round(p.y));
    this.playerContainer.setDepth(20 + this.localPos.x + this.localPos.y);
  }

  private walkTo(tx: number, ty: number, endAction: PlayerAction) {
    const path = findPathAStar(this.localPos, { x: tx, y: ty }, this.isWalkable);
    this.localPath = path;
    this.localAction = path.length ? 'walk' : endAction;
    this.moveTimer = 0;
    if (!path.length) {
      this.localAction = endAction;
      this.callbacks?.onMovePlayer(this.localPos.x, this.localPos.y, this.localAction);
    }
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

    const room = this.detectRoom(this.localPos.x, this.localPos.y);
    if (room !== this.lastRoom) {
      this.lastRoom = room;
      this.callbacks?.onRoomChange(room);
    }
  }

  private handleWasd(delta: number) {
    this.wasdCooldown -= delta;
    if (this.wasdCooldown > 0) return;
    if (this.localPath.length) return;

    let dx = 0;
    let dy = 0;
    if (this.keyW?.isDown || this.cursors?.up.isDown) dy = -1;
    else if (this.keyS?.isDown || this.cursors?.down.isDown) dy = 1;
    if (this.keyA?.isDown || this.cursors?.left.isDown) dx = -1;
    else if (this.keyD?.isDown || this.cursors?.right.isDown) dx = 1;

    if (dx === 0 && dy === 0) return;

    const nx = this.localPos.x + dx;
    const ny = this.localPos.y + dy;
    if (!this.isWalkable(nx, ny)) return;

    this.localPos = { x: nx, y: ny };
    this.localAction = 'walk';
    this.syncPlayerPosition();
    this.callbacks?.onMovePlayer(nx, ny, 'walk');
    this.wasdCooldown = this.stepMs;

    const room = this.detectRoom(nx, ny);
    if (room !== this.lastRoom) {
      this.lastRoom = room;
      this.callbacks?.onRoomChange(room);
    }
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
    const p = this.gridToScreen(this.lucyPos.x, this.lucyPos.y);
    this.lucyContainer.setPosition(Math.round(p.x), Math.round(p.y));
    this.lucyContainer.setDepth(19 + this.lucyPos.x + this.lucyPos.y);
  }

  private drawLucyPose() {
    if (!this.lucyBody) return;
    const g = this.lucyBody;
    g.clear();
    const t = this.lucyAnimT;
    const face = this.lucyFacing;

    g.fillStyle(0x000000, 0.2);
    g.fillEllipse(0, 5, 14, 6);

    const bodyY =
      this.lucyPose === 'sleeping'
        ? 2
        : this.lucyPose === 'sitting'
          ? 1
          : this.lucyPose === 'stretching'
            ? 0
            : Math.sin(t * 0.02) * (this.lucyPose === 'walking' || this.lucyPose === 'following' ? 1.5 : 0.4);

    // Tail
    g.lineStyle(3, 0xf5f5f4, 1);
    const tailWag =
      this.lucyPose === 'playing' || this.lucyPose === 'purring' ? Math.sin(t * 0.03) * 6 : Math.sin(t * 0.01) * 2;
    g.beginPath();
    g.moveTo(-8 * face, bodyY - 2);
    g.lineTo(-14 * face, bodyY - 8 + tailWag);
    g.strokePath();

    // Body
    g.fillStyle(0xf5f5f4, 1);
    if (this.lucyPose === 'sleeping') {
      g.fillEllipse(0, bodyY, 18, 10);
    } else if (this.lucyPose === 'sitting') {
      g.fillEllipse(0, bodyY, 12, 12);
    } else if (this.lucyPose === 'stretching') {
      g.fillEllipse(0, bodyY, 22, 8);
    } else {
      g.fillEllipse(0, bodyY, 14, 10);
    }

    // Head
    const headX = this.lucyPose === 'sleeping' ? 8 * face : 10 * face;
    const headY = this.lucyPose === 'sleeping' ? bodyY : bodyY - 8;
    g.fillStyle(0xf5f5f4, 1);
    g.fillCircle(headX, headY, 6);
    // Ears
    g.fillStyle(0xe7e5e4, 1);
    g.fillTriangle(headX - 5, headY - 2, headX - 2, headY - 10, headX + 1, headY - 4);
    g.fillTriangle(headX - 1, headY - 4, headX + 2, headY - 10, headX + 5, headY - 2);
    // Eyes
    if (this.lucyPose !== 'sleeping') {
      g.fillStyle(0x1c1917, 1);
      g.fillCircle(headX - 2 * face, headY - 1, this.lucyPose === 'purring' ? 1.2 : 1.6);
      g.fillCircle(headX + 2 * face, headY - 1, this.lucyPose === 'purring' ? 1.2 : 1.6);
    } else {
      g.lineStyle(1, 0x1c1917, 1);
      g.lineBetween(headX - 3, headY, headX - 1, headY);
      g.lineBetween(headX + 1, headY, headX + 3, headY);
    }

    if (this.lucyPose === 'purring') {
      g.fillStyle(0xf9a8d4, 0.8);
      g.fillCircle(4, -16 - Math.sin(t * 0.05) * 3, 2);
    }
  }

  private updateLucyAI(delta: number) {
    this.lucyAnimT += delta;
    this.lucyTimer += delta;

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
        const tx = Phaser.Math.Clamp(this.lucyPos.x + Phaser.Math.Between(-3, 3), 2, GRID_COLS - 3);
        const ty = Phaser.Math.Clamp(this.lucyPos.y + Phaser.Math.Between(-3, 3), 5, GRID_ROWS - 3);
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
