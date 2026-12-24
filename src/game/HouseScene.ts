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

const TILE_W = 44;
const TILE_H = 22;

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
  private labelsLayer?: Phaser.GameObjects.Container;
  private windowGraphics?: Phaser.GameObjects.Graphics;
  private originX = 640;
  private originY = 125;

  constructor() {
    super({ key: 'HouseScene' });
  }

  create() {
    this.computeOrigin();
    this.floorGraphics = this.add.graphics().setDepth(0);
    this.labelsLayer = this.add.container(0, 0).setDepth(1);
    this.windowGraphics = this.add.graphics().setDepth(2);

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
    this.originX = Math.max(260, w * 0.5);
    this.originY = 105;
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

  private rebuildStaticMap() {
    if (!this.isReady || !this.floorGraphics || !this.labelsLayer) return;

    this.floorGraphics.clear();
    this.labelsLayer.removeAll(true);

    const roomColors: Record<RoomId, number> = {
      living: 0xf4e4c1,
      kitchen: 0xfff3d6,
      bedroom: 0xfde2e4,
      library: 0xd8c3a5,
      theater: 0x3d3452,
    };

    for (let y = 4; y < GRID_ROWS - 1; y++) {
      for (let x = 1; x < GRID_COLS - 1; x++) {
        const room = this.detectRoom(x, y);
        const baseColor = roomColors[room];
        const shade =
          (x + y) % 2 === 0
            ? baseColor
            : Phaser.Display.Color.ValueToColor(baseColor).darken(5).color;
        const p = this.gridToScreen(x, y);

        this.floorGraphics.fillStyle(shade, 1);
        this.floorGraphics.lineStyle(1, 0x000000, 0.12);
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
      const center = this.gridToScreen((z.minX + z.maxX) / 2, z.minY + 0.25);
      const label = this.add
        .text(center.x, center.y - 18, z.name.toUpperCase(), {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: roomId === 'theater' ? '#fde68a' : '#4a3525',
          backgroundColor: roomId === 'theater' ? '#1e1b2e99' : '#fff8ebcc',
          padding: { x: 6, y: 2 },
        })
        .setOrigin(0.5);
      this.labelsLayer?.add(label);
    });

    this.drawBeachWindow();
  }

  private drawBeachWindow() {
    if (!this.windowGraphics) return;
    this.windowGraphics.clear();
    const p = this.gridToScreen(10.5, 4);
    const w = 136;
    const h = 44;
    const x = p.x - w / 2;
    const y = p.y - 66;

    this.windowGraphics.fillStyle(0x5c3a21, 1);
    this.windowGraphics.fillRect(x - 4, y - 4, w + 8, h + 8);

    if (this.isDaytime) {
      this.windowGraphics.fillStyle(0x7cc6fe, 1);
      this.windowGraphics.fillRect(x, y, w, h * 0.55);
      this.windowGraphics.fillStyle(0xf9c74f, 1);
      this.windowGraphics.fillCircle(x + w - 24, y + 14, 9);
      this.windowGraphics.fillStyle(0x1d9bf0, 1);
      this.windowGraphics.fillRect(x, y + h * 0.55, w, h * 0.25);
      this.windowGraphics.fillStyle(0xfff8eb, 1);
      this.windowGraphics.fillRect(x, y + h * 0.8, w, h * 0.2);
    } else {
      this.windowGraphics.fillStyle(0x0f172a, 1);
      this.windowGraphics.fillRect(x, y, w, h * 0.65);
      this.windowGraphics.fillStyle(0xfef9c3, 1);
      this.windowGraphics.fillCircle(x + 26, y + 14, 8);
      this.windowGraphics.fillStyle(0xffffff, 1);
      this.windowGraphics.fillRect(x + 56, y + 8, 2, 2);
      this.windowGraphics.fillRect(x + 90, y + 18, 2, 2);
      this.windowGraphics.fillStyle(0x1e3a5f, 1);
      this.windowGraphics.fillRect(x, y + h * 0.65, w, h * 0.2);
      this.windowGraphics.fillStyle(0xcbd5e1, 1);
      this.windowGraphics.fillRect(x, y + h * 0.85, w, h * 0.15);
    }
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
    if (this.isReady) this.drawBeachWindow();
  }

  private renderFurniture() {
    this.furnitureContainers.forEach((c) => c.destroy());
    this.furnitureContainers.clear();

    const colorMap: Record<string, number> = {
      cozy_couch: 0xe07a5f,
      flatscreen_tv: 0x1f2937,
      coffee_table: 0xb07d4f,
      potted_plant: 0x2a9d8f,
      wall_clock_sydney: 0xfef3c7,
      wall_clock_dumaguete: 0xfde68a,
      classic_fridge: 0xf4a261,
      kitchen_sink: 0x94a3b8,
      table_for_two_vase: 0xd4a373,
      double_bed: 0xf28482,
      nightstand_lamp: 0xf6bd60,
      bookshelf_classics: 0x6f4e37,
      moving_ladder: 0xc9ada7,
      cinema_screen: 0x111827,
      cinema_couch: 0x9b2226,
    };

    for (const item of this.furniture) {
      const p = this.gridToScreen(item.grid_x, item.grid_y);
      const container = this.add.container(p.x, p.y);
      const g = this.add.graphics();
      const col = colorMap[item.item_type] ?? 0x8d99ae;

      g.fillStyle(col, 1);
      g.lineStyle(2, 0x2b2d42, 0.85);
      g.fillRoundedRect(-22, -22, 44, 28, 5);
      g.strokeRoundedRect(-22, -22, 44, 28, 5);

      const tag = this.add
        .text(0, -8, item.label.split(' ')[0], {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#ffffff',
        })
        .setOrigin(0.5);

      container.add([g, tag]);
      container.setSize(48, 36);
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

  private createLocalPlayer() {
    const p = this.gridToScreen(this.localPos.x, this.localPos.y);
    this.playerContainer = this.add.container(p.x, p.y);
    this.drawAvatarBody(this.playerContainer, this.localConfig, this.localConfig.name || 'You');

    this.playerBubble = this.add.container(0, -56);
    this.playerBubble.setVisible(false);
    const bg = this.add.graphics();
    bg.fillStyle(0xfffbeb, 0.96);
    bg.lineStyle(2, 0x3d2c2e, 1);
    bg.fillRoundedRect(-76, -24, 152, 28, 8);
    bg.strokeRoundedRect(-76, -24, 152, 28, 8);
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
    g.fillRect(-8, -4, 6, 12);
    g.fillRect(2, -4, 6, 12);

    g.fillStyle(shirt, 1);
    g.fillRoundedRect(-11, -20, 22, 18, 4);

    g.fillStyle(skin, 1);
    g.fillCircle(0, -29, 10);

    g.fillStyle(hair, 1);
    g.fillRect(-10, -40, 20, 7);

    const nameTag = this.add
      .text(0, 14, label, {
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
    g.fillRoundedRect(-10, -10, 20, 12, 5);
    g.fillCircle(6, -12, 7);
    g.fillTriangle(2, -16, 5, -23, 8, -17);
    g.fillTriangle(7, -17, 11, -23, 12, -16);
    g.strokeRoundedRect(-10, -10, 20, 12, 5);

    const label = this.add
      .text(0, 6, 'Lucy 🐱', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#fef3c7',
        backgroundColor: '#3d2c2ecc',
        padding: { x: 3, y: 1 },
      })
      .setOrigin(0.5);

    this.lucyContainer.add([g, label]);
    this.lucyContainer.setSize(32, 28);
    this.lucyContainer.setInteractive({ useHandCursor: true });
    this.lucyContainer.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      pointer.event.stopPropagation();
      this.spawnHeartBurst(this.lucyContainer!.x, this.lucyContainer!.y - 18);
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
    if (this.localPath.length > 0 && this.moveTimer > 170) {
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
