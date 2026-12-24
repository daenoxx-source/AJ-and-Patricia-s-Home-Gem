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

 private drawFurnitureSprite(
  g: Phaser.GameObjects.Graphics,
  type: string
) {
  const C = {
    dark: 0x3b2314,
    wood: 0x8c562c,
    lightWood: 0xc18a58,
    cream: 0xfff1d5,
    gold: 0xf6cb72,
    sage: 0x668c69,
    leaf: 0x327a50,
    pink: 0xc87583,
    brick: 0xa34d3f,
  };

  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    color: number
  ) => {
    g.fillStyle(color, 1);
    g.fillRect(x, y, w, h);
  };

  const round = (
    x: number,
    y: number,
    w: number,
    h: number,
    color: number,
    radius = 4
  ) => {
    g.fillStyle(color, 1);
    g.fillRoundedRect(x, y, w, h, radius);
  };

  const circle = (
    x: number,
    y: number,
    radius: number,
    color: number
  ) => {
    g.fillStyle(color, 1);
    g.fillCircle(x, y, radius);
  };

  switch (type) {

    // =====================================
    // SOFAS AND CINEMA SEATING
    // =====================================

    case 'cozy_couch':
    case 'loveseat':
    case 'cinema_couch': {
      const cinema = type === 'cinema_couch';

      const width =
        cinema ? 62 : type === 'loveseat' ? 52 : 66;

      const fabric = cinema
        ? 0x963d49
        : type === 'loveseat'
          ? 0xd8b49b
          : C.pink;

      round(-width / 2, -15, width, 33, C.dark, 7);

      round(
        -width / 2 + 4,
        -13,
        width - 8,
        24,
        fabric,
        6
      );

      const seats = type === 'loveseat' ? 2 : 3;

      for (let i = 0; i < seats; i++) {
        const seatWidth = (width - 12) / seats;

        round(
          -width / 2 + 6 + i * seatWidth,
          -8,
          seatWidth - 2,
          17,
          cinema ? 0xb54d5a : 0xe6a6a1,
          4
        );

        round(
          -width / 2 + 7 + i * seatWidth,
          11,
          seatWidth - 3,
          5,
          cinema ? 0x7b2c38 : 0xa95c6b,
          2
        );
      }

      rect(-width / 2, -10, 6, 23, C.wood);
      rect(width / 2 - 6, -10, 6, 23, C.wood);

      if (!cinema) {
        circle(-width / 2 + 15, -6, 4, C.cream);
        circle(width / 2 - 14, -4, 4, C.gold);
      }

      break;
    }

    // =====================================
    // WALL-MOUNTED TV AND CINEMA SCREEN
    // =====================================

    case 'flatscreen_tv':
    case 'cinema_screen': {
      const big = type === 'cinema_screen';

      const w = big ? 148 : 58;
      const h = big ? 53 : 33;

      round(
        -w / 2 - 3,
        -h / 2 - 3,
        w + 6,
        h + 6,
        C.dark,
        3
      );

      rect(
        -w / 2,
        -h / 2,
        w,
        h,
        big ? 0x203047 : 0x406c4d
      );

      if (!big) {
        // Green fairy-tale character placeholder.
        // Replace with a licensed Shrek image if available.

        circle(0, -3, 10, 0x6cc94b);
        circle(-9, -10, 4, 0x6cc94b);
        circle(9, -10, 4, 0x6cc94b);

        circle(-4, -4, 2, C.dark);
        circle(4, -4, 2, C.dark);

        rect(-8, 8, 16, 5, 0x6a4b2e);
      } else {
        rect(
          -w / 2 + 7,
          h / 2 - 14,
          w - 14,
          5,
          0x455a6b
        );
      }

      rect(-w / 2, h / 2 + 3, w, 3, C.wood);

      break;
    }

    // =====================================
    // COFFEE TABLES AND TV CONSOLE
    // =====================================

    case 'coffee_table':
    case 'table_for_two_vase':
    case 'tv_console': {
      const w = type === 'tv_console' ? 52 : 42;

      round(-w / 2, -12, w, 27, C.dark, 4);

      round(
        -w / 2 + 3,
        -10,
        w - 6,
        21,
        C.lightWood,
        3
      );

      rect(-w / 2 + 5, 13, 5, 5, C.wood);
      rect(w / 2 - 10, 13, 5, 5, C.wood);

      if (type === 'tv_console') {
        rect(-12, -4, 24, 9, C.wood);
        circle(0, 0, 2, C.gold);
      } else {
        // Flowers, books and small decorations.
        circle(0, -1, 5, C.sage);
        circle(-3, -5, 3, C.pink);
        circle(4, -5, 3, C.gold);

        rect(-16, 4, 9, 5, 0xf2dfb8);
      }

      break;
    }

    // =====================================
    // INDOOR PLANTS
    // =====================================

    case 'potted_plant': {
      rect(-9, 3, 18, 13, 0xb96546);
      rect(-11, 2, 22, 4, C.gold);

      const leaves = [
        [0, -11, 10],
        [-10, -5, 7],
        [10, -7, 8],
        [-5, -17, 7],
        [6, -20, 7],
      ];

      leaves.forEach(([x, y, radius]) => {
        circle(x, y, radius, C.leaf);
      });

      g.lineStyle(2, 0x83bb72, 1);
      g.lineBetween(0, 3, 0, -23);

      break;
    }

    // =====================================
    // WALL CLOCKS
    // =====================================

    case 'wall_clock_sydney':
    case 'wall_clock_dumaguete': {
      circle(0, 0, 13, C.dark);
      circle(0, 0, 10, C.cream);

      g.lineStyle(2, C.dark, 1);
      g.lineBetween(0, 0, 0, -7);
      g.lineBetween(0, 0, 6, 2);

      circle(0, 0, 2, C.dark);

      break;
    }

    // =====================================
    // REFRIGERATORS
    // =====================================

    case 'classic_fridge':
    case 'mini_fridge': {
      const h = type === 'mini_fridge' ? 27 : 48;

      round(-15, -h / 2, 30, h, 0xe9e7de, 3);

      g.lineStyle(2, C.dark, 1);
      g.strokeRect(-15, -h / 2, 30, h);

      rect(-14, -h / 2 + 19, 28, 2, 0x8d9b9b);
      rect(8, -h / 2 + 7, 2, 8, 0x718b92);

      // Refrigerator magnets.
      circle(-5, -h / 2 + 9, 2, C.pink);
      circle(2, -h / 2 + 12, 2, C.sage);

      break;
    }

    // =====================================
    // KITCHEN COUNTER AND SINK
    // =====================================

    case 'kitchen_sink':
    case 'counter': {
      round(-23, -14, 46, 29, C.sage, 2);

      rect(-23, -14, 46, 7, C.lightWood);

      if (type === 'kitchen_sink') {
        rect(-14, -10, 28, 12, 0xb9d2d4);
        rect(-10, -8, 20, 8, 0x7c9da7);

        g.lineStyle(3, 0xdde3df, 1);
        g.lineBetween(0, -10, 0, -18);
      } else {
        rect(-16, 1, 14, 10, 0x45664d);
        rect(4, 1, 14, 10, 0x45664d);

        circle(-9, 6, 1, C.gold);
        circle(11, 6, 1, C.gold);
      }

      break;
    }

    // =====================================
    // STOVE AND OVEN
    // =====================================

    case 'stove': {
      round(-17, -21, 34, 42, 0xe9e2d4, 3);

      rect(-15, -17, 30, 14, 0x525458);

      for (const x of [-8, 8]) {
        for (const y of [-13, -7]) {
          circle(x, y, 3, 0x232629);
        }
      }

      rect(-12, 3, 24, 13, 0x536475);
      rect(-10, 5, 20, 9, 0x8494a0);

      break;
    }

    // =====================================
    // DOUBLE BED
    // =====================================

    case 'double_bed': {
      round(-28, -27, 56, 58, C.dark, 5);

      rect(-24, -23, 48, 50, 0xe7c8b7);

      // Two pillows.
      round(-23, -22, 22, 15, C.cream, 4);
      round(1, -22, 22, 15, C.cream, 4);

      // Dusty rose blanket.
      rect(-24, -4, 48, 27, C.pink);

      // Decorative blanket border.
      rect(-24, 19, 48, 5, 0x9e5868);

      circle(-17, -15, 3, 0xffe6d4);
      circle(17, -15, 3, 0xffe6d4);

      break;
    }

    // =====================================
    // BEDSIDE TABLE WITH LAMP
    // =====================================

    case 'nightstand_lamp': {
      round(-13, -3, 26, 19, C.wood, 2);

      rect(-10, 1, 20, 9, C.lightWood);
      circle(0, 6, 2, C.gold);

      rect(-2, -16, 4, 12, C.dark);

      g.fillStyle(C.gold, 1);
      g.fillTriangle(-12, -12, 12, -12, 6, -23);
      g.fillTriangle(-12, -12, 6, -23, -6, -23);

      break;
    }

    // =====================================
    // BOOKSHELVES, PANTRY AND WARDROBE
    // =====================================

    case 'bookshelf_classics':
    case 'pantry':
    case 'wardrobe': {
      const tall = type !== 'bookshelf_classics';

      rect(-21, -27, 42, 54, C.dark);

      rect(
        -18,
        -24,
        36,
        48,
        tall ? C.wood : 0x79513d
      );

      if (tall) {
        rect(-1, -22, 2, 43, C.dark);

        circle(-5, 0, 2, C.gold);
        circle(5, 0, 2, C.gold);
      } else {
        const bookColors = [
          C.pink,
          C.gold,
          C.sage,
          0x7da6b4,
          0xb3a0c9,
        ];

        for (let row = 0; row < 3; row++) {
          rect(
            -19,
            -10 + row * 15,
            38,
            3,
            C.lightWood
          );

          for (let col = 0; col < 5; col++) {
            rect(
              -16 + col * 7,
              -22 + row * 15,
              5,
              12,
              bookColors[(row + col) % bookColors.length]
            );
          }
        }
      }

      break;
    }

    // =====================================
    // LIBRARY LADDER
    // =====================================

    case 'moving_ladder': {
      rect(-11, -26, 4, 53, C.wood);
      rect(8, -26, 4, 53, C.wood);

      for (let y = -21; y < 25; y += 10) {
        rect(-10, y, 21, 3, C.gold);
      }

      break;
    }

    // =====================================
    // BRICK FIREPLACE
    // =====================================

    case 'fireplace': {
      rect(-26, -27, 52, 51, C.brick);

      // Brick texture.
      for (let y = -23; y < 22; y += 10) {
        for (let x = -23; x < 22; x += 14) {
          rect(
            x + (y % 3),
            y,
            11,
            2,
            0xd98769
          );
        }
      }

      // Fireplace opening.
      round(-17, -11, 34, 29, C.dark, 5);

      // Fire.
      g.fillStyle(0xf8a24e, 1);
      g.fillTriangle(-9, 12, 0, -9, 10, 12);

      g.fillStyle(C.gold, 1);
      g.fillTriangle(-4, 12, 1, 0, 5, 12);

      // Wooden mantel.
      rect(-29, -28, 58, 7, C.lightWood);

      break;
    }

    // =====================================
    // ARMCHAIRS AND DINING CHAIRS
    // =====================================

    case 'armchair':
    case 'dining_chair': {
      const w = type === 'armchair' ? 29 : 23;

      round(-w / 2, -15, w, 29, C.dark, 5);

      round(
        -w / 2 + 3,
        -12,
        w - 6,
        23,
        type === 'armchair' ? C.pink : C.sage,
        4
      );

      rect(-w / 2 + 3, 10, w - 6, 5, C.wood);

      break;
    }

    // =====================================
    // FLOOR LAMPS AND WALL LIGHTS
    // =====================================

    case 'floor_lamp':
    case 'wall_sconce': {
      rect(-2, -9, 4, 27, C.wood);
      rect(-11, 16, 22, 3, C.dark);

      g.fillStyle(C.gold, 1);
      g.fillTriangle(-12, -8, 12, -8, 7, -24);
      g.fillTriangle(-12, -8, 7, -24, -7, -24);

      circle(0, -10, 4, 0xffe9a2);

      break;
    }

    // =====================================
    // DECORATIVE WALL SHELVES
    // =====================================

    case 'wall_shelf': {
      rect(-22, 7, 44, 5, C.wood);

      // Books and ornaments.
      rect(-18, -5, 10, 12, 0x8c677e);
      rect(-5, -10, 8, 17, C.sage);
      rect(8, -2, 9, 9, C.gold);

      circle(14, -7, 5, C.leaf);

      break;
    }

    // =====================================
    // PAINTINGS AND MOVIE POSTERS
    // =====================================

    case 'painting':
    case 'movie_poster': {
      rect(-18, -23, 36, 46, C.dark);
      rect(-15, -20, 30, 40, C.gold);

      rect(
        -12,
        -17,
        24,
        34,
        type === 'painting'
          ? 0x80b9ae
          : 0x583c62
      );

      if (type === 'painting') {
        g.fillStyle(C.sage, 1);
        g.fillTriangle(-12, 14, 0, -5, 12, 14);

        circle(6, -9, 4, C.cream);
      } else {
        circle(0, -8, 8, C.pink);
        rect(-9, 4, 18, 8, C.cream);
      }

      break;
    }

    // =====================================
    // BEDROOM VANITY
    // =====================================

    case 'vanity': {
      rect(-18, -23, 36, 24, C.wood);

      // Mirror.
      round(-12, -21, 24, 20, 0xb6d9df, 6);

      // Dressing table.
      rect(-22, 1, 44, 13, C.lightWood);

      rect(-18, 14, 5, 10, C.wood);
      rect(13, 14, 5, 10, C.wood);

      circle(12, 5, 2, C.gold);

      break;
    }

    // =====================================
    // SMALL KITCHEN APPLIANCES
    // =====================================

    case 'coffee_machine':
    case 'toaster': {
      round(
        -13,
        -14,
        26,
        28,
        type === 'toaster'
          ? 0xc5d3d5
          : 0x4c5b5d,
        3
      );

      rect(-8, -9, 16, 9, C.dark);
      rect(-6, -7, 12, 5, 0x8cabae);

      circle(7, 8, 2, C.gold);

      break;
    }

    // =====================================
    // FRUIT BOWL
    // =====================================

    case 'fruit_bowl': {
      round(-14, -1, 28, 12, C.wood, 5);

      circle(-7, -4, 6, C.pink);
      circle(1, -8, 6, C.gold);
      circle(8, -4, 6, C.leaf);

      break;
    }

    // =====================================
    // DECORATIVE BASKET
    // =====================================

    case 'basket': {
      round(-13, -7, 26, 22, 0xb77b4d, 4);

      for (let x = -9; x < 12; x += 6) {
        rect(x, -4, 2, 15, C.gold);
      }

      break;
    }

    // =====================================
    // CANDLES
    // =====================================

    case 'candle': {
      rect(-5, -7, 10, 18, C.cream);
      circle(0, -11, 4, C.gold);

      break;
    }

    // =====================================
    // LUCY'S CAT BED
    // =====================================

    case 'cat_bed': {
      round(-21, -12, 42, 25, C.pink, 11);
      round(-15, -7, 30, 15, C.cream, 8);

      circle(0, 0, 5, C.gold);

      break;
    }

    // =====================================
    // LUCY'S FOOD BOWL
    // =====================================

    case 'pet_bowl': {
      round(-13, -4, 26, 12, 0x8b9fa5, 5);
      round(-9, -2, 18, 6, C.gold, 3);

      break;
    }

    // =====================================
    // CINEMA SPEAKERS
    // =====================================

    case 'speaker': {
      round(-12, -26, 24, 52, C.dark, 3);

      circle(0, -12, 6, 0x5e6672);
      circle(0, 11, 10, 0x5e6672);
      circle(0, 11, 5, 0x24262c);

      break;
    }

    // =====================================
    // POPCORN MACHINE
    // =====================================

    case 'popcorn': {
      rect(-17, -25, 34, 46, C.brick);
      rect(-13, -21, 26, 23, 0xffe2ae);

      for (let i = 0; i < 6; i++) {
        circle(
          -10 + (i % 3) * 9,
          -16 + Math.floor(i / 3) * 9,
          4,
          C.cream
        );
      }

      rect(-17, 20, 34, 5, C.dark);

      break;
    }

    // =====================================
    // ANTIQUE GLOBE
    // =====================================

    case 'globe': {
      circle(0, -9, 14, 0x5c9fb0);
      circle(-5, -10, 6, C.sage);

      rect(-2, 5, 4, 13, C.wood);
      rect(-12, 17, 24, 3, C.dark);

      break;
    }

    // =====================================
    // FLOOR MATS
    // =====================================

    case 'floor_mat':
    case 'welcome_mat': {
      round(
        -21,
        -9,
        42,
        18,
        type === 'welcome_mat'
          ? 0x9d684f
          : 0x8c9c75,
        2
      );

      g.lineStyle(2, C.gold, 1);
      g.strokeRect(-18, -6, 36, 12);

      break;
    }

    // =====================================
    // FALLBACK FURNITURE
    // =====================================

    default: {
      round(-16, -14, 32, 28, C.lightWood, 4);

      g.lineStyle(2, C.dark, 1);
      g.strokeRect(-16, -14, 32, 28);

      break;
    }
  }
}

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
