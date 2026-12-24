import Phaser from 'phaser';
import { GRID_COLS, GRID_ROWS, ROOM_ZONES } from '../data/defaultHouse';
import { AvatarConfig, FurnitureItem, PetState, PlayerAction, PlayerPresenceState, RoomId } from '../types/game';
import { findPathAStar, GridPoint } from './pathfinding';

export interface HouseSceneCallbacks {
  onSelectFurniture: (item: FurnitureItem, screenX: number, screenY: number) => void;
  onPetLucy: () => void;
  onMovePlayer: (x: number, y: number, action: PlayerAction) => void;
  onFurnitureMoved: (item: FurnitureItem) => void;
  onRoomChange: (room: RoomId) => void;
}

const TILE = 34;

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
  private localPos: GridPoint = { x: 10, y: 8 };
  private localAction: PlayerAction = 'idle';
  private localPath: GridPoint[] = [];
  private moveTimer = 0;

  private playerContainer?: Phaser.GameObjects.Container;
  private playerBubble?: Phaser.GameObjects.Container;
  private playerBubbleText?: Phaser.GameObjects.Text;
  private remoteContainers = new Map<string, Phaser.GameObjects.Container>();

  private lucyContainer?: Phaser.GameObjects.Container;
  private lucyPos: GridPoint = { x: 11, y: 8 };
  private lucyTimer = 0;

  private buildMode = false;
  private isDaytime = true;
  private isReady = false;
  private floorGraphics?: Phaser.GameObjects.Graphics;
  private wallGraphics?: Phaser.GameObjects.Graphics;
  private originX = 120;
  private originY = 70;

  constructor() {
    super({ key: 'HouseScene' });
  }

  create() {
    this.computeOrigin();
    this.floorGraphics = this.add.graphics().setDepth(0);
    this.wallGraphics = this.add.graphics().setDepth(1);

    this.isReady = true;
    this.rebuildStaticMap();
    this.renderFurniture();
    this.createLocalPlayer();
    this.createLucy();

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.buildMode) return;
      const grid = this.screenToGrid(pointer.worldX, pointer.worldY);
      if (grid.x < 1 || grid.y < 4 || grid.x >= GRID_COLS - 1 || grid.y >= GRID_ROWS - 1) return;
      this.walkTo(grid.x, grid.y, 'idle');
    });

    this.scale.on('resize', () => {
      this.computeOrigin();
      this.rebuildStaticMap();
      this.renderFurniture();
      this.syncPlayerPosition();
      this.syncLucyPosition();
    });
  }

  private computeOrigin() {
    const w = this.scale.width || window.innerWidth || 1280;
    const h = this.scale.height || window.innerHeight || 720;
    const mapW = (GRID_COLS - 2) * TILE;
    const mapH = (GRID_ROWS - 4) * TILE;
    this.originX = Math.max(40, (w - mapW) * 0.5);
    this.originY = Math.max(54, (h - mapH) * 0.5 - 8);
  }

  private gridToScreen(gx: number, gy: number): { x: number; y: number } {
    return {
      x: this.originX + (gx - 1) * TILE + TILE / 2,
      y: this.originY + (gy - 4) * TILE + TILE / 2,
    };
  }

  private screenToGrid(sx: number, sy: number): GridPoint {
    const gx = Math.floor((sx - this.originX) / TILE) + 1;
    const gy = Math.floor((sy - this.originY) / TILE) + 4;
    return { x: gx, y: gy };
  }

  private rebuildStaticMap() {
    if (!this.isReady || !this.floorGraphics || !this.wallGraphics) return;

    this.floorGraphics.clear();
    this.wallGraphics.clear();

    const cols = GRID_COLS - 2;
    const rows = GRID_ROWS - 4;
    const totalW = cols * TILE;
    const totalH = rows * TILE;

    // Outer cozy plum frame like reference pixel house
    this.floorGraphics.fillStyle(0x3a252b, 1);
    this.floorGraphics.fillRect(this.originX - 18, this.originY - 18, totalW + 36, totalH + 36);

    // Draw plank/tile floors per room zone (no room text labels)
    for (let y = 4; y < GRID_ROWS - 1; y++) {
      for (let x = 1; x < GRID_COLS - 1; x++) {
        const room = this.detectRoom(x, y);
        const p = this.gridToScreen(x, y);
        const left = p.x - TILE / 2;
        const top = p.y - TILE / 2;

        if (room === 'kitchen') {
          const isEven = (x + y) % 2 === 0;
          this.floorGraphics.fillStyle(isEven ? 0xf3efe6 : 0xd8d2c7, 1);
          this.floorGraphics.fillRect(left, top, TILE, TILE);
          this.floorGraphics.lineStyle(1, 0xb8b0a4, 0.45);
          this.floorGraphics.strokeRect(left, top, TILE, TILE);
        } else if (room === 'theater') {
          const isEven = (x + y) % 2 === 0;
          this.floorGraphics.fillStyle(isEven ? 0x2c2238 : 0x231b2e, 1);
          this.floorGraphics.fillRect(left, top, TILE, TILE);
        } else if (room === 'bedroom') {
          this.floorGraphics.fillStyle(y % 2 === 0 ? 0xd99b66 : 0xc98954, 1);
          this.floorGraphics.fillRect(left, top, TILE, TILE);
          this.floorGraphics.fillStyle(0x9e6234, 0.35);
          this.floorGraphics.fillRect(left, top + TILE - 2, TILE, 2);
        } else if (room === 'library') {
          this.floorGraphics.fillStyle(y % 2 === 0 ? 0xc88a55 : 0xb87a47, 1);
          this.floorGraphics.fillRect(left, top, TILE, TILE);
          this.floorGraphics.fillStyle(0x8c562c, 0.35);
          this.floorGraphics.fillRect(left, top + TILE - 2, TILE, 2);
        } else {
          // Living room warm wood planks
          this.floorGraphics.fillStyle(y % 2 === 0 ? 0xd89c66 : 0xc98c57, 1);
          this.floorGraphics.fillRect(left, top, TILE, TILE);
          this.floorGraphics.fillStyle(0x9b6234, 0.35);
          this.floorGraphics.fillRect(left, top + TILE - 2, TILE, 2);
        }
      }
    }

    // Woven rugs (living & bedroom/theater accents)
    this.drawRug(7.5, 11.5, 4.2, 2.4, 0xb84a39, 0xf2c14e);
    this.drawRug(15.5, 10.5, 3.2, 2.2, 0x9c4221, 0xe9c46a);
    this.drawRug(3.5, 11.5, 3.4, 2.2, 0x5c2d4a, 0xd4a373);

    // Outer wooden walls & trim
    this.wallGraphics.lineStyle(6, 0xf4a261, 1);
    this.wallGraphics.strokeRect(this.originX - 3, this.originY - 3, totalW + 6, totalH + 6);
    this.wallGraphics.lineStyle(2, 0x5c3a21, 1);
    this.wallGraphics.strokeRect(this.originX, this.originY, totalW, totalH);

    // Subtle interior room divider walls with doorways
    this.wallGraphics.fillStyle(0x8c562c, 1);
    this.wallGraphics.fillRect(this.originX + 6 * TILE - 3, this.originY, 6, 4 * TILE);
    this.wallGraphics.fillRect(this.originX + 6 * TILE - 3, this.originY + 6 * TILE, 6, (rows - 6) * TILE);
    this.wallGraphics.fillRect(this.originX + 12 * TILE - 3, this.originY, 6, 5 * TILE);
    this.wallGraphics.fillRect(this.originX + 12 * TILE - 3, this.originY + 7 * TILE, 6, (rows - 7) * TILE);

    // Beachfront window on upper-right wall (day/night)
    const winX = this.originX + totalW - 122;
    const winY = this.originY + 6;
    this.wallGraphics.fillStyle(0x5c3a21, 1);
    this.wallGraphics.fillRect(winX - 3, winY - 3, 114, 30);
    if (this.isDaytime) {
      this.wallGraphics.fillStyle(0x7cc6fe, 1);
      this.wallGraphics.fillRect(winX, winY, 108, 15);
      this.wallGraphics.fillStyle(0xf9c74f, 1);
      this.wallGraphics.fillCircle(winX + 90, winY + 7, 5);
      this.wallGraphics.fillStyle(0x2a9d8f, 1);
      this.wallGraphics.fillRect(winX, winY + 15, 108, 6);
      this.wallGraphics.fillStyle(0xfff8eb, 1);
      this.wallGraphics.fillRect(winX, winY + 21, 108, 3);
    } else {
      this.wallGraphics.fillStyle(0x16213e, 1);
      this.wallGraphics.fillRect(winX, winY, 108, 17);
      this.wallGraphics.fillStyle(0xfef9c3, 1);
      this.wallGraphics.fillCircle(winX + 20, winY + 8, 5);
      this.wallGraphics.fillStyle(0x1e3a5f, 1);
      this.wallGraphics.fillRect(winX, winY + 17, 108, 7);
    }
  }

  private drawRug(gx: number, gy: number, wTiles: number, hTiles: number, mainColor: number, borderColor: number) {
    if (!this.floorGraphics) return;
    const p = this.gridToScreen(gx, gy);
    const w = wTiles * TILE;
    const h = hTiles * TILE;
    this.floorGraphics.fillStyle(mainColor, 0.92);
    this.floorGraphics.fillRect(p.x - w / 2, p.y - h / 2, w, h);
    this.floorGraphics.lineStyle(3, borderColor, 0.85);
    this.floorGraphics.strokeRect(p.x - w / 2 + 4, p.y - h / 2 + 4, w - 8, h - 8);
  }

  private detectRoom(x: number, y: number): RoomId {
    for (const [id, z] of Object.entries(ROOM_ZONES) as [RoomId, (typeof ROOM_ZONES)[RoomId]][]) {
      if (x >= z.minX && x <= z.maxX && y >= z.minY && y <= z.maxY) return id;
    }
    return 'living';
  }

  public setCallbacks(callbacks: HouseSceneCallbacks) {
    this.callbacks = callbacks;
  }

  public setAvatarConfig(cfg: AvatarConfig) {
    this.localConfig = cfg;
    if (this.isReady && this.playerContainer) {
      this.playerContainer.destroy();
      this.createLocalPlayer();
    }
  }

  public setFurniture(items: FurnitureItem[]) {
    this.furniture = items;
    if (this.isReady) {
      this.renderFurniture();
    }
  }

  public setBuildMode(enabled: boolean) {
    this.buildMode = enabled;
    if (this.isReady) {
      this.renderFurniture();
    }
  }

  public setDaytime(isDaytime: boolean) {
    this.isDaytime = isDaytime;
    if (this.isReady) this.rebuildStaticMap();
  }

  private renderFurniture() {
    this.furnitureContainers.forEach((c) => c.destroy());
    this.furnitureContainers.clear();

    for (const item of this.furniture) {
      const p = this.gridToScreen(item.grid_x, item.grid_y);
      const container = this.add.container(p.x, p.y);
      const g = this.add.graphics();
      this.drawFurnitureSprite(g, item.item_type);

      container.add(g);
      container.setSize(TILE * 1.4, TILE * 1.2);
      container.setInteractive({ useHandCursor: true });

      if (this.buildMode) {
        this.input.setDraggable(container);
        container.on('drag', (_pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
          container.x = dragX;
          container.y = dragY;
        });
        container.on('dragend', () => {
          const snapped = this.screenToGrid(container.x, container.y);
          const updated: FurnitureItem = {
            ...item,
            grid_x: Math.max(1, Math.min(GRID_COLS - 2, snapped.x)),
            grid_y: Math.max(4, Math.min(GRID_ROWS - 2, snapped.y)),
          };
          this.callbacks?.onFurnitureMoved(updated);
        });
      } else {
        container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
          pointer.event.stopPropagation();
          this.callbacks?.onSelectFurniture(item, pointer.worldX, pointer.worldY);
        });
      }

      container.setDepth(item.grid_y + 2);
      this.furnitureContainers.set(item.id, container);
    }
  }

  private drawFurnitureSprite(g: Phaser.GameObjects.Graphics, type: string) {
    g.lineStyle(2, 0x3b2314, 1);

    switch (type) {
      case 'cozy_couch':
      case 'cinema_couch': {
        const cushion = type === 'cinema_couch' ? 0x9b2226 : 0xd96b43;
        g.fillStyle(0x5c3a21, 1);
        g.fillRoundedRect(-26, -12, 52, 24, 5);
        g.fillStyle(cushion, 1);
        g.fillRoundedRect(-22, -14, 44, 16, 4);
        g.fillStyle(0x7f4f24, 1);
        g.fillRect(-26, -12, 6, 22);
        g.fillRect(20, -12, 6, 22);
        break;
      }
      case 'flatscreen_tv':
      case 'cinema_screen': {
        const w = type === 'cinema_screen' ? 66 : 46;
        const h = type === 'cinema_screen' ? 28 : 22;
        g.fillStyle(0x1f2937, 1);
        g.fillRect(-w / 2, -h / 2, w, h);
        g.fillStyle(0x56cfe1, 0.85);
        g.fillRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);
        break;
      }
      case 'coffee_table':
      case 'table_for_two_vase': {
        g.fillStyle(0x8c562c, 1);
        g.fillRoundedRect(-18, -12, 36, 24, 4);
        g.fillStyle(0xb07d4f, 1);
        g.fillRoundedRect(-15, -9, 30, 18, 3);
        if (type === 'table_for_two_vase') {
          g.fillStyle(0x2a9d8f, 1);
          g.fillCircle(0, 0, 5);
          g.fillStyle(0xf4a261, 1);
          g.fillCircle(-3, -3, 2.5);
          g.fillCircle(3, -2, 2.5);
        }
        break;
      }
      case 'potted_plant': {
        g.fillStyle(0xc9643b, 1);
        g.fillRect(-8, 2, 16, 12);
        g.fillStyle(0x2a9d8f, 1);
        g.fillCircle(0, -4, 11);
        g.fillCircle(-7, 0, 7);
        g.fillCircle(7, 0, 7);
        break;
      }
      case 'wall_clock_sydney':
      case 'wall_clock_dumaguete': {
        g.fillStyle(0xfff8eb, 1);
        g.fillCircle(0, 0, 11);
        g.lineStyle(2, 0x3b2314, 1);
        g.strokeCircle(0, 0, 11);
        g.lineBetween(0, 0, 0, -6);
        g.lineBetween(0, 0, 5, 0);
        break;
      }
      case 'classic_fridge': {
        g.fillStyle(0xe5e7eb, 1);
        g.fillRoundedRect(-14, -22, 28, 42, 4);
        g.lineBetween(-14, -4, 14, -4);
        break;
      }
      case 'kitchen_sink': {
        g.fillStyle(0xb07d4f, 1);
        g.fillRect(-20, -14, 40, 28);
        g.fillStyle(0x94a3b8, 1);
        g.fillRect(-13, -8, 26, 14);
        break;
      }
      case 'double_bed': {
        g.fillStyle(0x7f4f24, 1);
        g.fillRoundedRect(-24, -22, 48, 44, 5);
        g.fillStyle(0xf28482, 1);
        g.fillRect(-20, -4, 40, 22);
        g.fillStyle(0xfff8eb, 1);
        g.fillRoundedRect(-18, -18, 16, 11, 3);
        g.fillRoundedRect(2, -18, 16, 11, 3);
        break;
      }
      case 'nightstand_lamp': {
        g.fillStyle(0x8c562c, 1);
        g.fillRect(-11, -4, 22, 18);
        g.fillStyle(0xfde68a, 1);
        g.fillTriangle(-9, -6, 9, -6, 0, -20);
        break;
      }
      case 'bookshelf_classics': {
        g.fillStyle(0x6f4e37, 1);
        g.fillRect(-20, -22, 40, 42);
        const colors = [0xe76f51, 0x2a9d8f, 0xe9c46a, 0x457b9d];
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 4; col++) {
            g.fillStyle(colors[(row + col) % colors.length], 1);
            g.fillRect(-15 + col * 8, -16 + row * 12, 6, 8);
          }
        }
        break;
      }
      case 'moving_ladder': {
        g.fillStyle(0xb07d4f, 1);
        g.fillRect(-10, -20, 4, 40);
        g.fillRect(6, -20, 4, 40);
        for (let y = -14; y <= 14; y += 9) {
          g.fillRect(-10, y, 20, 3);
        }
        break;
      }
      default: {
        g.fillStyle(0xb07d4f, 1);
        g.fillRoundedRect(-16, -14, 32, 28, 4);
      }
    }
  }

  private createLocalPlayer() {
    const p = this.gridToScreen(this.localPos.x, this.localPos.y);
    this.playerContainer = this.add.container(p.x, p.y);
    this.drawAvatarBody(this.playerContainer, this.localConfig, this.localConfig.name || 'You');

    this.playerBubble = this.add.container(0, -44);
    this.playerBubble.setVisible(false);
    const bg = this.add.graphics();
    bg.fillStyle(0xfffbeb, 0.96);
    bg.lineStyle(2, 0x3d2c2e, 1);
    bg.fillRoundedRect(-76, -22, 152, 24, 7);
    bg.strokeRoundedRect(-76, -22, 152, 24, 7);
    this.playerBubbleText = this.add
      .text(0, -10, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#3d2c2e',
        wordWrap: { width: 140 },
      })
      .setOrigin(0.5);
    this.playerBubble.add([bg, this.playerBubbleText]);
    this.playerContainer.add(this.playerBubble);
    this.playerContainer.setDepth(50);
  }

  private drawAvatarBody(container: Phaser.GameObjects.Container, cfg: AvatarConfig, label: string) {
    const g = this.add.graphics();
    const pants = Phaser.Display.Color.HexStringToColor(cfg.pantsColor || '#2b2d42').color;
    const shirt = Phaser.Display.Color.HexStringToColor(cfg.shirtColor || '#f4a261').color;
    const skin = Phaser.Display.Color.HexStringToColor(cfg.skinTone || '#f1c27d').color;
    const hair = Phaser.Display.Color.HexStringToColor(cfg.hairColor || '#4a2c2a').color;

    g.fillStyle(pants, 1);
    g.fillRect(-7, 2, 5, 9);
    g.fillRect(2, 2, 5, 9);

    g.fillStyle(shirt, 1);
    g.fillRoundedRect(-9, -11, 18, 14, 3);

    g.fillStyle(skin, 1);
    g.fillCircle(0, -19, 8);

    g.fillStyle(hair, 1);
    g.fillRect(-8, -28, 16, 6);

    const nameTag = this.add
      .text(0, 17, label, {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#ffffff',
        backgroundColor: '#00000088',
        padding: { x: 3, y: 1 },
      })
      .setOrigin(0.5);

    container.add([g, nameTag]);
  }

  private createLucy() {
    const p = this.gridToScreen(this.lucyPos.x, this.lucyPos.y);
    this.lucyContainer = this.add.container(p.x, p.y);
    const g = this.add.graphics();
    g.fillStyle(0xf6bd60, 1);
    g.lineStyle(1.5, 0x3d2c2e, 1);
    g.fillRoundedRect(-9, -7, 18, 11, 4);
    g.fillCircle(5, -9, 6);
    g.fillTriangle(2, -13, 4, -19, 7, -14);
    g.fillTriangle(6, -14, 9, -19, 10, -13);
    g.strokeRoundedRect(-9, -7, 18, 11, 4);

    const label = this.add
      .text(0, 11, 'Lucy', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#fef3c7',
        backgroundColor: '#3d2c2ecc',
        padding: { x: 3, y: 1 },
      })
      .setOrigin(0.5);

    this.lucyContainer.add([g, label]);
    this.lucyContainer.setSize(28, 24);
    this.lucyContainer.setInteractive({ useHandCursor: true });
    this.lucyContainer.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      pointer.event.stopPropagation();
      this.spawnHeartBurst(this.lucyContainer!.x, this.lucyContainer!.y - 16);
      this.callbacks?.onPetLucy();
    });
    this.lucyContainer.setDepth(45);
  }

  public spawnHeartBurst(x: number, y: number) {
    if (!this.isReady) return;
    for (let i = 0; i < 6; i++) {
      const heart = this.add
        .text(x + (Math.random() - 0.5) * 24, y, '♥', {
          fontFamily: 'monospace',
          fontSize: '14px',
          color: '#fb7185',
        })
        .setDepth(80);
      this.tweens.add({
        targets: heart,
        y: y - 36,
        alpha: 0,
        duration: 850,
        delay: i * 75,
        onComplete: () => heart.destroy(),
      });
    }
  }

  public walkTo(gx: number, gy: number, action: PlayerAction) {
    const blocked = new Set<string>();
    this.localPath = findPathAStar(this.localPos, { x: gx, y: gy }, blocked);
    this.localAction = action;
    this.callbacks?.onRoomChange(this.detectRoom(gx, gy));
  }

  public setBubble(text: string) {
    if (!this.isReady || !this.playerBubbleText || !this.playerBubble) return;
    this.playerBubbleText.setText(text);
    this.playerBubble.setVisible(true);
    this.time.delayedCall(4500, () => {
      this.playerBubble?.setVisible(false);
    });
  }

  public updateRemotePlayers(players: PlayerPresenceState[]) {
    if (!this.isReady) return;
    const activeIds = new Set(players.map((p) => p.peerId));
    this.remoteContainers.forEach((c, id) => {
      if (!activeIds.has(id)) {
        c.destroy();
        this.remoteContainers.delete(id);
      }
    });

    for (const p of players) {
      let c = this.remoteContainers.get(p.peerId);
      const pos = this.gridToScreen(p.grid_x, p.grid_y);
      if (!c) {
        c = this.add.container(pos.x, pos.y);
        this.drawAvatarBody(c, p.config, p.config.name || 'Partner');
        c.setDepth(48);
        this.remoteContainers.set(p.peerId, c);
      } else {
        c.setPosition(pos.x, pos.y);
      }
    }
  }

  public setPetState(pet: PetState) {
    this.lucyPos = { x: pet.grid_x, y: pet.grid_y };
    this.syncLucyPosition();
  }

  private syncPlayerPosition() {
    if (!this.playerContainer) return;
    const p = this.gridToScreen(this.localPos.x, this.localPos.y);
    this.playerContainer.setPosition(p.x, p.y);
    this.playerContainer.setDepth(this.localPos.y + 10);
  }

  private syncLucyPosition() {
    if (!this.lucyContainer) return;
    const p = this.gridToScreen(this.lucyPos.x, this.lucyPos.y);
    this.lucyContainer.setPosition(p.x, p.y);
    this.lucyContainer.setDepth(this.lucyPos.y + 8);
  }

  update(_time: number, delta: number) {
    if (!this.isReady) return;

    this.moveTimer += delta;
    if (this.localPath.length > 0 && this.moveTimer > 165) {
      this.moveTimer = 0;
      const next = this.localPath.shift()!;
      this.localPos = next;
      this.syncPlayerPosition();
      const actionToSend: PlayerAction = this.localPath.length === 0 ? this.localAction : 'walking';
      this.callbacks?.onMovePlayer(next.x, next.y, actionToSend);
    }

    this.lucyTimer += delta;
    if (this.lucyTimer > 4500) {
      this.lucyTimer = 0;
      const room = ROOM_ZONES.living;
      this.lucyPos = {
        x: Phaser.Math.Between(room.minX + 1, room.maxX - 1),
        y: Phaser.Math.Between(room.minY + 2, room.maxY - 1),
      };
      this.syncLucyPosition();
    }
  }
}
