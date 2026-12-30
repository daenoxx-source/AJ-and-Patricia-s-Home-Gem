import { SPRITE_ATLAS } from './spriteAtlas';
import { ALL_OUTFIT_FRAMES, outfitFrame, outfitTexture, loadOutfitImage } from './outfitRenderer';
import { actionToPose, poseAnimFrames } from './poseRenderer';
import { DEFAULT_WARDROBE, resolveOutfit, isSpriteAssetTop, isSpriteAssetBottom } from '../data/outfits';
import { webp } from '../data/houseAssets';
import Phaser from 'phaser';
import { GRID_COLS, GRID_ROWS, ROOM_ZONES, DOORWAYS } from '../data/defaultHouse';
import { CUSTOM_FURNITURE_SPRITES, getCustomSpriteSpec, HOUSE_BG } from '../data/customFurnitureSprites';
import { STORAGE_FURNITURE_SPRITES } from '../data/storageSprites';
import { ALL_DIRECTIONAL_TEXTURES, getDirectionalOverride } from '../data/directionalSprites';
import {
  AvatarConfig,
  Dir,
  Emotion,
  EmotionState,
  FurnitureItem,
  PetState,
  PlayerAction,
  PlayerPresenceState,
  RoomId,
} from '../types/game';
import { floorTile, pixelDisc, portrait, sprite } from './pixelArt';
import { avatarRenderKey, isDefaultLook, renderBathingSprite, renderStyledSprite, usesBathingAppearance, whoFromConfig } from './avatarRenderer';
import { animate } from './animations';
import { drawFireplaceEffect } from './furnitureEffects';
import { drawDiningMeal, drawKitchenEffect, fridgeOpenAmount, FRIDGE_DURATION, SIP_FRIDGE_DURATION } from './kitchenEffects';
import { buildCroppedHouseCanvas, ExteriorBeachLayer } from './exteriorBeach';
import {
  AVATAR_BASE_SCALE, AVATAR_FALLBACK_SCALE, SEATED_HIP_TEX_Y, SEATED_POSE_HEIGHT,
  artworkSurfaceBounds, artworkSurfaceClosestPoint, artworkSurfacePoint, artworkSurfaceRise,
  bathPlacementForFurniture, bedAnchors, bedBlanketCropFraction, bedSleepPlacement,
  diningSeatDepth, furnitureSurfaceBottom, furnitureSurfaceInferred, seatPlacementForFurniture, seatSurfacePosition,
} from './spatial';
import { diningSeatCropHeight } from './avatarViews';
import { chooseLucyActivity, lucyFrame, lucyFurnitureApproaches, lucyRoute, normalizeLucyPose, LucyPose, LUCY_FRAME_HEIGHT, LUCY_FRAME_WIDTH } from './lucyBehavior';
import { chooseIdle, contextualEmotion, currentEmotion, emotionForAction, personalityFor } from './personality';
import { findPathAStar, GridPoint } from './pathfinding';
import { ACTIVITIES, COUPLE, isNearFurniture, isTaken, makeWalkable, pickSpot, reach, screenFor, seatFacing, selectionOptionsForAction, SEATS, sizeOf, Spot, spotsFor, toward } from './interactions';

export type SnapMode = 'free' | 'fine' | 'grid';

/** actions that end by themselves, in ms */
const DURATION: Partial<Record<PlayerAction, number>> = {
  hug: 5000, kiss: 4000, hold: 6500, duet: 7600, cuddle: 7500, compliment: 4200, gift: 4500,
  pet: 3500, brush_lucy: 4800, clean_litter: 5500, dance: 5200,
  play: 6000,
  toilet: 9000, flush: 2200, wash: 5000, wash_face: 5500, face_mask: 6500, toothbrush: 6500,
  mirror: 4000, bathe: 12000, shower: 12000, condition_hair: 8000, relax: 9000, laundry: 6500,
  make_bed: 5000, change_pillowcases: 5200, brew: 4800, bake: 7000, prep_lunch: 6200,
  popcorn: 4200, sketch: 6000, stretch: 6500, breathe: 6500, fresh_air: 5500, pick_movie: 4200,
  admire: 3800, time: 3000, tidy: 4800, water: 4500, log: 4500, sweep: 5200, dress: 3800,
  open_fridge: FRIDGE_DURATION,
  close_fridge: 900,
  sip: SIP_FRIDGE_DURATION,
};
const SEATED: PlayerAction[] = ['sit', 'watch', 'floor', 'eat', 'read', 'game', 'toilet', 'pee', 'poop', 'bathe', 'relax'];

export interface Context {
  /** partner is right beside you */
  close?: boolean;
 
  /** actions for things within reach */
  near: string[];
  /** actions possible in this room */
  room: string[];
  /** sitting, lying or busy with something: can get up */
  busy: boolean;
  dining?: boolean;
  fridge?: boolean;
  partner: boolean;
}

export interface LucyState {
  x: number;
  y: number;
  path: GridPoint[];
  pose: string;
  arrivalPose?: LucyPose;
  targetId?: string;
  restingOn?: string;
  socialTarget?: GridPoint;
  facing?: number;
  food?: { age: number; full: boolean; bowlId?: string } | null;
  request?: 'wait' | 'call' | 'play' | 'food' | 'cancel_food';
  requester?: string;
  notice?: string;
  recipient?: string;
}

export interface HouseSceneCallbacks {
  onSelectFurniture: (item: FurnitureItem, screenX: number, screenY: number) => void;
  onBuildSelect?: (item: FurnitureItem | null) => void;
  onPetLucy: () => void;
  onCarry: (item: string) => void;
  onMovePlayer: (
    x: number,
    y: number,
    action: PlayerAction,
    face: Dir,
    spot: string,
    destination?: GridPoint,
    interactionPhase?: 'moving' | 'arriving' | 'active' | 'cancelled',
    emotion?: EmotionState,
  ) => void;
  onCouple: (kind: PlayerAction, side: number) => void;
  onAutonomousEmote?: (kind: string) => void;
  onLucy: (lucy: LucyState) => void;
  onCinema: (open: boolean) => void;
  onFurnitureMoved: (item: FurnitureItem) => void;
  onRoomChange: (room: RoomId) => void;
  onContext: (context: Context) => void;
  onReady: () => void;
  onWardrobe?: () => void;
  onJump: () => void;
  onBookOpen?: (open: boolean, bounds: { left: number; top: number; width: number; height: number } | null) => void;
  onOpenBookshelf?: (open: boolean, bounds: { left: number; top: number; width: number; height: number } | null) => void;
  onTelescope?: (open: boolean, origin?: { x: number; y: number }) => void;
  onHouseBounds?: (bounds: { left: number; top: number; right: number; bottom: number; overview: boolean }) => void;
  onActionCompleted?: (
    action: PlayerAction,
    details: { itemType?: string; room?: RoomId; withPartner?: boolean; withLucy?: boolean; deck?: boolean },
  ) => void;
}

const T = 32;
const THEATER_STREAM_KEY = 'theater_stream_tex';
const THEATER_VIDEO_W = 1280;
const THEATER_VIDEO_H = 720;

/** house plus beach, wider than the walkable grid */
const VIEW_W = 1420;
/** Outer wall outline of the interior rooms (excludes exterior beach & surrounding backdrop) */
export const HOUSE_OUTLINE = { left: 14, top: 14, right: 1097, bottom: 720 } as const;

export class HouseScene extends Phaser.Scene {
  private callbacks?: HouseSceneCallbacks;
  private furniture: FurnitureItem[] = [];
  private furnitureContainers = new Map<string, Phaser.GameObjects.Container>();
  private bathFronts = new Map<string, Phaser.GameObjects.Image>();
  private bedFronts = new Map<string, Phaser.GameObjects.Image>();
  private lastHouseBoundsKey = '';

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
  private lucyArrivalPose: LucyPose = 'sitting';
  private lucyTargetId?: string;
  private lucyRestingOn?: string;
  private lucySocialTarget?: GridPoint;
  private lucyTween?: Phaser.Tweens.Tween;
  private bowlWaterGfx?: Phaser.GameObjects.Graphics;
  private bowlsUpgraded = false;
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
  private bathFx?: Phaser.GameObjects.Graphics;
  private diningHands?: Phaser.GameObjects.Graphics;
  private swingHands?: Phaser.GameObjects.Image;
  private clocks?: Phaser.GameObjects.Graphics;
  private clockNames: Phaser.GameObjects.Text[] = [];
  private clockSecond = 0;
  private wasdCooldown = 0;

  private buildMode = false;
  private isDaytime = true;
  private userZoom = 1;
  private lighting = true;
  private lucyArt?: Phaser.GameObjects.Image;
  private shade?: Phaser.GameObjects.Graphics;
  private isReady = false;
  private queuedTextures = new Set<string>();
  private streamingCatalog = false;
  private pendingTextureRender?: number;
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
  private movementDestination?: GridPoint;
  private interactionPhase: 'moving' | 'arriving' | 'active' | 'cancelled' = 'cancelled';
  private nearby = '';
  private nearbyFurnitureCache?: { furniture: FurnitureItem[]; room: RoomId; x: number; y: number; ids: Set<string> };
  /** what to do when the current walk ends */
  private goal?: () => void;
  private goalCancelled?: () => void;
  private seatArrival?: { onSeated?: () => void; onCancel?: () => void };
  private face: Dir = 'down';
  private spotId = '';
  private selfId = '';
  private actionSince = 0;
  private actionRevision = 0;
  private verifiedActionAt = -1;
  private partnerJoined = false;
  private spotCache = new Map<PlayerAction, Spot[]>();
  private lucyLeader = true;
  private lucyHeld = 0;
  private sofaBacks: (Phaser.GameObjects.Graphics | Phaser.GameObjects.Image)[] = [];
  private gait = 'walk';
  private carry = '';
  private emotion?: EmotionState;
  private lastHumanInput = 0;
  private nextIdleAt = 60000;
  private autoSitting = false;
  private autoSitUntil = 0;
  private startingAuto = false;
  private autonomyPaused = false;

  private onHumanInput = () => {
    this.lastHumanInput = this.time.now;
    this.nextIdleAt = this.time.now + 60000;
    this.stopAutonomousAction();
  };

  private stopAutonomousAction() {
    if (!this.autoSitting) return;
    this.autoSitting = false;
    this.autoSitUntil = 0;
    this.cancelGoal();
    if (this.standPos && this.localAction === 'sit') this.stand();
    else if (this.localAction === 'walk') {
      this.localAction = 'idle';
      this.syncPlayerPosition();
      this.report();
    }
  }

  public setAutonomyPaused(paused: boolean) {
    if (paused === this.autonomyPaused) return;
    this.autonomyPaused = paused;
    if (paused) this.stopAutonomousAction();
    else if (this.isReady) this.nextIdleAt = this.time.now + 60000;
  }

  public setMood(mood: Emotion | undefined) {
    this.emotion = mood ? { emotion: mood, since: Date.now(), manual: true } : undefined;
    this.playerContainer?.setData('emotion', this.emotion);
    this.report();
  }

  public setGait(gait: string) {
    this.gait = gait;
  }

  private pace() {
    // Calm life-sim movement only (no running/sprinting per Sprite Animation Master Prompt)
    const factor: Record<string, number> = { walk: 1, sneak: 1.8, tired: 2.2 };
    return this.stepMs * (factor[this.gait] ?? 1);
  }

  /** pick up what is beside us, or put down what we hold */
  public carryItem() {
    const from = this.near(['basket', 'popcorn_stand', 'coffee_table', 'counter'], 1);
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
    const isAtlasTexture = body.texture.key === 'sprites' || body.texture.key.startsWith('av2_') || body.texture.key.startsWith('outfit2_');
    const baseScale = (c.getData('poseScale') as number | undefined) ?? (isAtlasTexture ? AVATAR_BASE_SCALE : AVATAR_FALLBACK_SCALE);
    body.setScale(baseScale, gait === 'sneak' ? baseScale * 0.84 : baseScale);
    if (gait === 'tired') g.fillStyle(0x8cc7d8).fillRect(10, -32 + (Math.floor(this.time.now / 100) % 8), 3, 5);
    if (carry && c.getData('dir') !== 'up') {
      const color: Record<string, number> = { basket: 0xb9804a, popcorn_stand: 0xc0392b, coffee_table: 0xf4ead2, counter: 0x57794a };
      g.fillStyle(0x2a1810).fillRect(-8, -12, 16, 11).fillStyle(color[carry] ?? 0xb9804a).fillRect(-6, -10, 12, 7);
    }
    const mood = currentEmotion(c.getData('emotion') as EmotionState | undefined, Date.now());
    const symbols: Partial<Record<typeof mood, string>> = { happy: ' ♪', affectionate: ' ♥', playful: ' ♪', relaxed: ' ♫', sleepy: ' z', curious: ' ?' };
    const label = c.list.find((obj) => obj instanceof Phaser.GameObjects.Text) as Phaser.GameObjects.Text | undefined;
    const name = (c.getData('cfg') as AvatarConfig).name;
    const text = `${name}${symbols[mood] ?? ''}`;
    if (label && label.text !== text) label.setText(text);
    if (c.getData('action') !== 'idle' || this.tweens.isTweening(body)) return;
    const other = c === this.playerContainer ? this.remoteContainers.values().next().value : this.playerContainer;
    if (other && Phaser.Math.Distance.Between(c.x, c.y, other.x, other.y) < T * 2.2) {
      this.turn(c, toward(c, other));
      return;
    }
    const still = this.time.now - (c.getData('movedAt') ?? 0);
    if (still < 9000) return;
    const dir = ['down', 'left', 'down', 'right'][Math.floor(still / 2500) % 4];
    if (dir === c.getData('dir')) return;
    c.setData('dir', dir);
    this.stand_(c, dir as Dir);
  }
  private bowlStart?: number;
  private bowlFull = false;
  private bowlId?: string;
  private bowlGfx?: Phaser.GameObjects.Graphics;
  private theaterEl?: HTMLVideoElement;
  private exteriorBeach?: ExteriorBeachLayer;
  private musicNotesGfx?: Phaser.GameObjects.Graphics;
  private spotifyPlaying = false;

  private dragItemId: string | null = null;
  private dragGhost?: Phaser.GameObjects.Container;
  private lastRoom: RoomId = 'living';
  private selectedBuildId: string | null = null;
  private snapMode: SnapMode = 'fine';
  private showGrid = true;
  private gridOverlay?: Phaser.GameObjects.Graphics;
  private selectionGfx?: Phaser.GameObjects.Graphics;
  private resizeHandle?: Phaser.GameObjects.Arc;
  private resizingItemId: string | null = null;
  private furnitureBounds = new Map<string, { x: number; y: number; w: number; h: number }>();

  constructor() {
    super({ key: 'HouseScene' });
  }

  // ─── Lifecycle ───────────────────────────────────────────────

  preload() {
    this.queuedTextures.clear();
    this.streamingCatalog = false;
    this.load.image('sprites', webp('sprites.png'));
    this.load.svg('swing_joined_hands', 'avatars/swing-hands.svg');
    this.load.spritesheet('lucy_animated', webp('avatars/lucy-sprites.png'), {
      frameWidth: LUCY_FRAME_WIDTH, frameHeight: LUCY_FRAME_HEIGHT,
    });
    this.load.image('house', webp(HOUSE_BG.src));
  }

  create() {
    if (this.textures.exists('sprites')) {
      const sheet = this.textures.get('sprites');
      for (const [name, [x, y, w, h]] of Object.entries(SPRITE_ATLAS)) sheet.add(name, 0, x, y, w, h);
    }
    this.computeOrigin();
    this.floorGraphics = this.add.graphics().setDepth(0);
    this.labelsLayer = this.add.container(0, 0).setDepth(1);
    this.windowGraphics = this.add.graphics().setDepth(2);

    this.ensureTheaterTexture();
    this.ensureUpgradedBowlsTexture();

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
    this.lastHumanInput = this.time.now;
    this.nextIdleAt = this.time.now + 60000;
    document.addEventListener('pointerdown', this.onHumanInput, true);
    document.addEventListener('keydown', this.onHumanInput, true);
    this.events.once('shutdown', () => {
      document.removeEventListener('pointerdown', this.onHumanInput, true);
      document.removeEventListener('keydown', this.onHumanInput, true);
      if (this.pendingTextureRender !== undefined) window.clearTimeout(this.pendingTextureRender);
      this.lucyTween?.stop();
      this.lucyTween = undefined;
      this.bowlWaterGfx?.destroy();
      this.bowlWaterGfx = undefined;
      this.bowlsUpgraded = false;
      this.exteriorBeach?.destroy();
    });
    this.layoutTheaterScreen();

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isHudEvent(pointer) || pointer.rightButtonDown() || this.cinema) return;
      if (this.buildMode) {
        if (!this.dragItemId && !this.resizingItemId) this.selectBuildItem(null);
        return;
      }

      if (this.lucyContainer) {
        const l = this.lucyContainer;
        if (Phaser.Math.Distance.Between(pointer.worldX, pointer.worldY, l.x, l.y - 4) < 24) {
          this.petLucy();
          return;
        }
      }
    });

    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _gos: unknown, _dx: number, dy: number) => {
      if (this.cinema) return;
      const step = dy > 0 ? -0.1 : 0.1;
      const next = Phaser.Math.Clamp(Number((this.userZoom + step).toFixed(2)), 0.75, 2.2);
      if (next === this.userZoom) return;
      this.userZoom = next;
      if (this.overview && next > 1) this.overview = false;
      this.fitCamera();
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
    this.callbacks?.onReady();
    this.warmOutfitAssets();
    this.streamRemainingTextures();
  }

  private isHudEvent(pointer: Phaser.Input.Pointer): boolean {
    const target = pointer.event?.target;
    return target instanceof Element && Boolean(target.closest(
      '.cozy-direction-pad, .cozy-right-rail, .action-panel, .action-flyout, [data-action-panel], [data-action-picker], [data-reaction-picker], [data-spotify-player], .cozy-bottom-bar, .cozy-left-rail, .cozy-topbar, button, input, form',
    ));
  }

  private warmOutfitAssets() {
    void loadOutfitImage('/sprites.png').catch(() => undefined);
    const outfits: Array<{ wearer: 'man' | 'woman'; outfit: ReturnType<typeof resolveOutfit> }> = [
      { wearer: 'man', outfit: resolveOutfit('man', DEFAULT_WARDROBE.man) },
      { wearer: 'woman', outfit: resolveOutfit('woman', DEFAULT_WARDROBE.woman) },
    ];
    if (this.localConfig) {
      const wearer = whoFromConfig(this.localConfig) === 'aj' ? 'man' : 'woman';
      outfits.push({ wearer, outfit: resolveOutfit(wearer, this.localConfig.wardrobe ?? DEFAULT_WARDROBE[wearer]) });
    }
    for (const { wearer, outfit } of outfits) {
      for (const frame of ALL_OUTFIT_FRAMES) {
        void loadOutfitImage(`/avatars/outfits/${wearer}/base/${frame}.png`).catch(() => undefined);
        if (isSpriteAssetTop(wearer, outfit.top)) {
          void loadOutfitImage(`/avatars/outfits/${wearer}/tops/${outfit.top}/${frame}.png`).catch(() => undefined);
        }
        if (isSpriteAssetBottom(wearer, outfit.bottom)) {
          void loadOutfitImage(`/avatars/outfits/${wearer}/bottoms/${outfit.bottom}/${frame}.png`).catch(() => undefined);
        }
      }
    }
  }

  private queueLazyImage(key: string, src: string): boolean {
    if (this.textures.exists(key) || this.queuedTextures.has(key)) return false;
    this.queuedTextures.add(key);
    this.load.image(key, src);
    return true;
  }

  private scheduleTextureRefresh() {
    if (this.pendingTextureRender !== undefined) return;
    this.pendingTextureRender = window.setTimeout(() => {
      this.pendingTextureRender = undefined;
      if (!this.isReady) return;
      this.renderFurniture();
      this.syncLucyPosition();
      this.layoutTheaterScreen();
      this.syncPlayerPosition();
      this.updateRemotePlayers(this.remotes);
    }, 120);
  }

  private streamRemainingTextures() {
    const flushRefresh = () => {
      if (this.pendingTextureRender !== undefined) {
        window.clearTimeout(this.pendingTextureRender);
        this.pendingTextureRender = undefined;
      }
      if (!this.isReady) return;
      this.renderFurniture();
      this.syncLucyPosition();
      this.layoutTheaterScreen();
      this.syncPlayerPosition();
      this.updateRemotePlayers(this.remotes);
    };

    const onFile = () => this.scheduleTextureRefresh();
    const onBatchDone = () => {
      flushRefresh();
      if (!this.streamingCatalog) {
        this.streamingCatalog = true;
        let addedCatalog = false;
        for (const spec of Object.values(CUSTOM_FURNITURE_SPRITES)) {
          if (this.queueLazyImage(spec.key, webp(spec.src))) addedCatalog = true;
        }
        for (const spec of Object.values(STORAGE_FURNITURE_SPRITES)) {
          if (this.queueLazyImage(spec.key, webp(spec.src))) addedCatalog = true;
        }
        for (const d of ALL_DIRECTIONAL_TEXTURES) {
          if (this.queueLazyImage(d.texKey, webp(d.src))) addedCatalog = true;
        }
        if (addedCatalog && !this.load.isLoading()) {
          this.load.start();
          return;
        }
      }
      this.load.off('filecomplete', onFile);
      this.load.off('complete', onBatchDone);
    };

    this.load.on('filecomplete', onFile);
    this.load.on('complete', onBatchDone);

    // Priority batch 1: currently placed furniture
    let queued = false;
    for (const item of this.furniture) {
      const spec = getCustomSpriteSpec(item);
      if (!spec) continue;
      if (this.queueLazyImage(spec.key, webp(spec.src))) queued = true;
      const dirOverride = getDirectionalOverride(spec.key, item.rotation ?? 0);
      if (dirOverride) {
        const dirEntry = ALL_DIRECTIONAL_TEXTURES.find((d) => d.texKey === dirOverride.texKey);
        if (dirEntry && this.queueLazyImage(dirEntry.texKey, webp(dirEntry.src))) queued = true;
      }
    }

    if (queued) {
      if (!this.load.isLoading()) this.load.start();
    } else {
      onBatchDone();
    }
  }

  update(_time: number, delta: number) {
    if (!this.isReady) return;

    this.updateTheaterVideoFrame();
    if (!this.cinema) this.handleWasd(delta);
    this.stepPlayerAlongPath(delta);
    this.updateInteraction();
    this.updateAutonomousBehavior();
    this.updateLucyAI(delta);
    this.stepLucyAlongPath(delta);
    this.followPlayer();
    this.drawLucyPose();
    this.updateBowl();
    this.drawBowlWaterShimmer();
    this.drawSkyAndOcean();
    this.drawAmbience();
    this.drawMusicNotes();
    if (this.playerContainer) this.drawExtras(this.playerContainer, this.gait, this.carry);
    this.remoteContainers.forEach((c, id) => {
      const p = this.remotes.find((r) => r.peerId === id);
      this.drawExtras(c, p?.gait ?? 'walk', p?.carry ?? '');
    });
    if (this.playerContainer) this.drawMouth(this.playerContainer, 'me');
    this.remoteContainers.forEach((c, id) => this.drawMouth(c, id));
    this.checkNearby();
    this.placeActionBubble();
    if (this.playerContainer) this.drawFrame(this.playerContainer);
    this.remoteContainers.forEach((c) => this.drawFrame(c));
    this.drawBathroomEffects();
    this.drawBedroomEffects();
    this.drawKitchenEffects();
    this.drawDiningHands();
    this.drawSwingHands();
    this.drawFire();
    if (this.localAction === 'walk' && !this.localPath.length && !this.goal && this.wasdCooldown < -80) {
      this.localAction = 'idle';
      this.syncPlayerPosition();
      this.report();
    }
    if (this.playerContainer && this.localAction === 'walk') this.syncPlayerPosition();
    this.emitHouseBounds();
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
    if (this.textures.exists('house')) {
      // live picture sits inside the painted TV, keeping its shape; nothing is drawn otherwise
      this.ensureTheaterTexture();
      this.theaterScreenImage ??= this.add.image(0, 0, THEATER_STREAM_KEY).setOrigin(0.5, 0).setDepth(5);
      this.theaterScreenImage.setPosition(172, 55).setDisplaySize(104, 58).setVisible(!!(this.theaterHasVideoFrame && this.theaterStream));
      return;
    }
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
    if (this.textures.exists('house')) {
      this.theaterScreenImage?.setVisible(false);
      return;
    }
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

  private near(types: string[], range = 2): FurnitureItem | undefined {
    const { x, y } = this.standPos ?? this.localPos;
    return this.furniture.find((f) => {
      if (!types.includes(f.item_type)) return false;
      const [w, h] = this.size(f);
      const dx = Math.max(f.grid_x - x, 0, x - (f.grid_x + w - 1));
      const dy = Math.max(f.grid_y - y, 0, y - (f.grid_y + h - 1));
      return dx + dy <= range;
    });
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
    this.drawShade();
    if (!this.lighting) g.clear();
    for (const f of this.lighting ? this.furniture : []) {
      const x = f.grid_x * T, y = f.grid_y * T;
      if (f.item_type === 'fireplace') light(x + 48, y + 52, 92 * flicker, 0.065);
      else if (f.item_type === 'lamp' || f.item_type === 'sconce' || f.item_type === 'nightstand') {
        light(x + 16, y + (f.item_type === 'nightstand' ? -6 : 4), f.item_type === 'nightstand' ? 58 : 66, this.isDaytime ? 0.025 : 0.06);
      }
    }
    // Cozy drifting golden dust motes inside sunlit rooms & gentle stove steam
    const now = this.time.now;
    if (this.lighting) {
      for (let i = 0; i < 10; i++) {
        const mx = 160 + ((i * 97 + now * 0.012) % 860);
        const my = 120 + ((i * 61) % 480) + Math.sin(now / 1100 + i) * 14;
        const ma = (this.isDaytime ? 0.24 : 0.14) * (0.5 + 0.5 * Math.sin(now / 700 + i * 2.1));
        g.fillStyle(0xffe7a8, ma).fillRect(Math.round(mx), Math.round(my), 2, 2);
      }
      const stove = this.furniture.find((f) => f.item_type === 'stove');
      if (stove) {
        for (let i = 0; i < 3; i++) {
          const p = (now / 1800 + i / 3) % 1;
          const sx = stove.grid_x * T + 18 + Math.sin(p * 6 + i) * 5;
          const sy = stove.grid_y * T - 12 - p * 22;
          g.fillStyle(0xfdf8ee, (1 - p) * 0.22).fillRect(Math.round(sx), Math.round(sy), 4, 4);
        }
      }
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
    if (this.textures.exists('house')) {
      this.fire?.clear();
      for (const f of this.furniture.filter((item) => item.item_type === 'fireplace')) {
        const container = this.furnitureContainers.get(f.id);
        const art = container?.getByName('art');
        const fx = container?.getByName('fire-fx');
        if (!container || !(art instanceof Phaser.GameObjects.Image) || !(fx instanceof Phaser.GameObjects.Graphics)) continue;
        const geometry = this.localArtworkGeometry(container, art);
        const hearth = artworkSurfaceBounds(f, geometry, 'hearth');
        fx.clear().setPosition(art.x, art.y).setRotation(art.rotation).setScale(art.flipX ? -1 : 1, 1);
        if (hearth) drawFireplaceEffect(fx, hearth, this.time.now);
      }
      return;
    }
    const f = this.furniture.find((i) => i.item_type === 'fireplace');
    if (!f) {
      this.fire?.clear();
      return;
    }
    const spec = getCustomSpriteSpec(f);
    this.fire ??= this.add.graphics();
    const g = this.fire.clear().setDepth((spec?.depth ?? 14) + 0.1);
    const x = f.grid_x * T + (spec ? 32 : 26);
    const y = spec ? f.grid_y * T + T + (spec.offsetY ?? 0) - 10 : f.grid_y * T + 62;
    const t = Math.floor(this.time.now / 90);
    const scale = spec ? 0.85 : 1;
    const cols = spec ? 9 : 11;
    [[0xc2381f, 24], [0xf0822a, 18], [0xffd84a, 11]].forEach(([col, max], layer) => {
      g.fillStyle(col);
      for (let i = layer * 2; i < cols - layer * 2; i++) {
        const tall = max * scale * (0.45 + 0.55 * Math.abs(Math.sin(i * 2.3 + t * (0.7 + layer * 0.3)))) * (1 - Math.abs(i - (cols - 1) / 2) / (cols - 2));
        const h = Math.round(tall / 3) * 3;
        g.fillRect(x + i * 4, y - 6 - h, 4, h);
      }
    });
    g.fillStyle(0xffd84a).fillRect(x + ((t * 7) % (cols * 4 - 4)), y - 26 - (t % 5) * 2, 2, 2);
  }

  public setSpotifyPlaying(playing: boolean) {
    this.spotifyPlaying = playing;
  }

  public setInitialPosition(x: number, y: number, face: Dir = 'down') {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (this.isWalkable(Math.round(x), Math.round(y))) {
      this.localPos = { x: Math.round(x), y: Math.round(y) };
      this.face = face;
      this.lastRoom = this.detectRoom(this.localPos.x, this.localPos.y);
      this.syncPlayerPosition();
    }
  }

  /** Animated sky (sun & moon cycle), curved beach & rolling waves, sailing boat, and flapping seagulls */
  private drawSkyAndOcean() {
    if (!this.textures.exists('house')) return;
    if (!this.exteriorBeach) {
      this.exteriorBeach = new ExteriorBeachLayer(this);
      this.exteriorBeach.mount();
    }
    this.exteriorBeach.update(this.time.now, this.isDaytime);
  }

  /** Floating musical notes rising above any classic music player while Spotify is playing */
  private drawMusicNotes() {
    this.musicNotesGfx ??= this.add.graphics().setDepth(45);
    const g = this.musicNotesGfx.clear();
    if (!this.spotifyPlaying) return;
    const now = this.time.now;
    for (const f of this.furniture) {
      const key = `${f.id} ${f.spriteKey ?? ''} ${f.label ?? ''}`.toLowerCase();
      if (!key.includes('record_player') && !key.includes('gramophone') && !key.includes('radio') && !key.includes('music')) continue;
      const { x, y } = this.gridToScreen(f.grid_x + 0.5, f.grid_y);
      for (let i = 0; i < 3; i++) {
        const p = (now / 1500 + i / 3) % 1;
        const nx = x + Math.sin(p * 6 + i * 2) * 14;
        const ny = y - 8 - p * 36;
        const col = i % 2 === 0 ? 0x1ed760 : 0xffd84a;
        g.fillStyle(col, 1 - p).fillRect(nx, ny, 2, 8).fillRect(nx - 2, ny + 6, 4, 3).fillRect(nx, ny, 5, 2);
      }
    }
  }

  // ─── Interactions ───────────────────────────────────────────

  private spots(kind: PlayerAction) {
    let list = this.spotCache.get(kind);
    if (!list) this.spotCache.set(kind, (list = spotsFor(kind, this.furniture)));
    return list;
  }

  private here() {
    return this.standPos ?? this.localPos;
  }

  private partner() {
    const localWho = whoFromConfig(this.localConfig);
    return this.remotes.find((p) => {
      const n = p.config?.name?.trim().toLowerCase() ?? '';
      return (n === 'aj' || n === 'patricia') && whoFromConfig(p.config) !== localWho;
    }) ?? this.remotes[0];
  }

  private nearPartner(range = 3) {
    const p = this.partner();
    const h = this.here();
    return !!p && Math.abs(p.grid_x - h.x) + Math.abs(p.grid_y - h.y) <= range;
  }

  private nearLucy(range = 2.5) {
    const h = this.here();
    return Math.abs(this.lucyPos.x - h.x) + Math.abs(this.lucyPos.y - h.y) <= range;
  }

  /** Screen-space rect matching the red-outlined reading area in the fireplace/library room */
  public getLibraryBookBounds(): { left: number; top: number; width: number; height: number } | null {
    if (!this.cameras?.main) return null;
    const cam = this.cameras.main;
    // Grid coords matching the right side of the library from the reference screenshot (fireplace, rug, gramophone, right bookshelf)
    const gx0 = 13.55;
    const gy0 = 1.45;
    const gx1 = 18.85;
    const gy1 = 10.25;
    const left = (gx0 * T - cam.worldView.x) * cam.zoom;
    const top = (gy0 * T - cam.worldView.y) * cam.zoom;
    const right = (gx1 * T - cam.worldView.x) * cam.zoom;
    const bottom = (gy1 * T - cam.worldView.y) * cam.zoom;
    const w = Math.max(220, right - left);
    const h = Math.max(220, bottom - top);
    const canvasBounds = this.game.canvas.getBoundingClientRect();
    return {
      left: Math.round(canvasBounds.left + left),
      top: Math.round(canvasBounds.top + top),
      width: Math.round(w),
      height: Math.round(h),
    };
  }

  private placeActionBubble() {
    const el = document.getElementById('action-bubble');
    const player = this.playerContainer;
    if (!el || !player || !this.scale.width || !this.scale.height) return;
    const bounds = this.game.canvas.getBoundingClientRect();
    const cam = this.cameras.main;
    const scaleX = bounds.width / this.scale.width;
    const scaleY = bounds.height / this.scale.height;
    const x = bounds.left + (player.x - cam.worldView.x) * cam.zoom * scaleX;
    const y = bounds.top + (player.y - 34 - cam.worldView.y) * cam.zoom * scaleY;
    const gap = Math.max(16, 18 * cam.zoom * scaleX);
    el.style.maxHeight = `${Math.max(0, bounds.height - 8)}px`;
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    const bowl = this.localAction === 'feed' && this.bowlId ? this.furnitureContainers.get(this.bowlId) : undefined;
    const preferLeft = bowl && bowl.x >= player.x && x - gap - width >= bounds.left + 4;
    const left = !preferLeft && x + gap + width <= bounds.right - 4 ? x + gap : x - gap - width;
    el.style.left = `${Phaser.Math.Clamp(left, bounds.left + 4, Math.max(bounds.left + 4, bounds.right - width - 4))}px`;
    el.style.top = `${Phaser.Math.Clamp(y - 12, bounds.top + 4, Math.max(bounds.top + 4, bounds.bottom - height - 4))}px`;
    el.style.visibility = 'visible';
  }

  private checkNearby() {
    const context: Context = { near: [], room: [], busy: false, partner: false };
    if (!this.cinema) {
      const here = this.here();
      context.busy = !!this.standPos;
      context.fridge = context.busy && (this.localAction === 'open_fridge' || this.localAction === 'close_fridge');
      context.dining = !!this.standPos && this.furniture.some((f) =>
        f.id === this.spotId.split(/[#@]/)[0] && f.item_type === 'chair'
        && this.spots('eat').some((spot) => spot.id === this.spotId));
      context.partner = this.nearPartner();
      context.close = this.nearPartner(1);
      if (this.nearLucy(1.5)) context.near.push('pet', 'play_lucy');
      let cache = this.nearbyFurnitureCache;
      if (!cache || cache.furniture !== this.furniture || cache.room !== this.lastRoom || cache.x !== here.x || cache.y !== here.y) {
        cache = this.nearbyFurnitureCache = {
          furniture: this.furniture, room: this.lastRoom, x: here.x, y: here.y,
          ids: new Set(this.furniture
            .filter((item) => item.room === this.lastRoom && isNearFurniture(item, here))
            .map((item) => item.id)),
        };
      }
      if (this.localAction !== 'feed' && this.furniture.some((item) => item.item_type === 'bowls' && cache.ids.has(item.id))) {
        context.near.push('feed');
      }
      for (const [kind] of ACTIVITIES) {
        const spots = this.spots(kind).filter((s) => s.item.room === this.lastRoom);
        if (!spots.length) continue;
        context.room.push(kind);
        if (spots.some((s) => cache.ids.has(s.item.id))) context.near.push(kind);
      }
      context.room.push('call_lucy', 'play_lucy', 'pet', 'feed');
      context.room = [...new Set(context.room)];
      if (this.carry) context.near.push('put');
      else if (this.near(['basket', 'popcorn_stand', 'coffee_table', 'counter'])) context.near.push('pick');
    }
    const key = JSON.stringify(context);
    if (key === this.nearby) return;
    this.nearby = key;
    this.callbacks?.onContext(context);
  }

  /** tell the partner where we are and what we are doing */
  private report() {
    this.callbacks?.onMovePlayer(
      this.localPos.x,
      this.localPos.y,
      this.localAction,
      this.face,
      this.spotId,
      this.movementDestination,
      this.interactionPhase,
      this.emotion,
    );
  }

  private say(text: string) {
    this.setBubble(text);
  }

  private cancelGoal() {
    const cancelled = this.goalCancelled;
    this.goal = undefined;
    this.goalCancelled = undefined;
    this.localPath = [];
    this.movementDestination = undefined;
    this.interactionPhase = 'cancelled';
    cancelled?.();
  }

  /** walk somewhere, then run `then`. Cancelled by the arrows or another action */
  private walkTo(path: GridPoint[], then: () => void, onCancel?: () => void) {
    this.localPath = path.slice();
    this.goal = then;
    this.goalCancelled = onCancel;
    this.movementDestination = path.length ? path[path.length - 1] : this.localPos;
    this.interactionPhase = 'moving';
    if (path.length) {
      this.localAction = 'walk';
      this.moveTimer = 0;
    } else this.finishWalk();
  }

  private finishWalk() {
    const then = this.goal;
    this.goal = undefined;
    this.goalCancelled = undefined;
    this.interactionPhase = 'arriving';
    this.report();
    then?.();
  }

  /** start a pose at a spot; `from` is where we return to when we get up */
  private settle(kind: PlayerAction, x: number, y: number, face: Dir, spot: string, from: GridPoint) {
    this.cancelSeatArrival();
    if (this.localAction === 'read' && kind !== 'read') {
      this.callbacks?.onBookOpen?.(false, null);
      this.callbacks?.onOpenBookshelf?.(false, null);
    }
    if (this.localAction === 'stargaze' && kind !== 'stargaze') this.callbacks?.onTelescope?.(false);
    this.actionRevision++;
    this.standPos = from;
    this.localPos = { x, y };
    this.localAction = kind;
    const mood = emotionForAction(kind);
    if (mood) this.emotion = contextualEmotion(this.emotion, mood, Date.now());
    this.playerContainer?.setData('emotion', this.emotion);
    this.face = face;
    this.spotId = spot;
    this.movementDestination = { x, y };
    this.interactionPhase = 'active';
    this.actionSince = this.time.now;
    this.partnerJoined = false;
    this.playerContainer?.setData('since', this.time.now);
    this.playerContainer?.setData('spot', spot);
    this.syncPlayerPosition();
    this.report();
    this.enter(Math.round(from.x), Math.round(from.y));
    if (kind === 'read') {
      const revision = this.actionRevision;
      this.time.delayedCall(250, () => {
        if (this.localAction === 'read' && this.actionRevision === revision) {
          const bounds = this.lastRoom === 'library' ? this.getLibraryBookBounds() : null;
          if (this.callbacks?.onOpenBookshelf) {
            this.callbacks.onOpenBookshelf(true, bounds);
          } else {
            this.callbacks?.onBookOpen?.(true, bounds);
          }
        }
      });
    }
    if (kind === 'stargaze' && !this.startingAuto) {
      const revision = this.actionRevision;
      this.time.delayedCall(400, () => {
        if (this.localAction === 'stargaze' && this.actionRevision === revision) {
          const item = this.furniture.find((f) => f.id === spot.split(/[#@]/)[0]);
          const container = item && this.furnitureContainers.get(item.id);
          const art = container?.getByName('art');
          let origin: { x: number; y: number } | undefined;
          if (item && container && art instanceof Phaser.GameObjects.Image) {
            const objective = artworkSurfaceBounds(item, this.artworkGeometry(container, art), 'objective');
            const world = objective
              ? { x: objective.x + objective.width / 2, y: objective.y + objective.height / 2 }
              : { x: container.x + art.x, y: container.y + art.y };
            const cam = this.cameras.main;
            const screen = { x: cam.x + (world.x - cam.worldView.x) * cam.zoom, y: cam.y + (world.y - cam.worldView.y) * cam.zoom };
            const bounds = this.game.canvas.getBoundingClientRect();
            origin = { x: bounds.left + screen.x * bounds.width / this.scale.width, y: bounds.top + screen.y * bounds.height / this.scale.height };
          }
          this.callbacks?.onTelescope?.(true, origin);
        }
      });
    }
  }

  /** walk to the right piece of furniture and use it */
  public doAction(kind: PlayerAction, furnitureId?: string, onSeated?: () => void, onCancel?: () => void): boolean {
    if (!this.startingAuto) this.stopAutonomousAction();
    const autonomous = this.startingAuto;
    if (this.cinema) return false;
    if (kind === 'floor') {
      this.stand();
      this.cancelGoal();
      this.settle('floor', this.localPos.x, this.localPos.y, 'down', '', this.localPos);
      return true;
    }
    if (COUPLE.includes(kind)) return this.startCouple(kind);
    if (this.standPos && (kind === 'read' || kind === 'game')) {
      const current = this.spots('sit').find((spot) => spot.id === this.spotId);
      if (current && (kind === 'game' || current.item.item_type === 'sofa')) {
        this.settle(kind, current.x, current.y, current.face, current.id, this.standPos);
        this.afterSeated(kind, current.id, onSeated, onCancel);
        return true;
      }
    }
    if (this.standPos && (kind === 'eat' || kind === 'sit')
      && (!furnitureId || this.spotId.split(/[#@]/)[0] === furnitureId)) {
      const current = this.spots(kind).find((spot) => spot.id === this.spotId && spot.item.item_type === 'chair');
      if (current) {
        this.settle(kind, current.x, current.y, current.face, current.id, this.standPos);
        return true;
      }
    }
    this.stand();
    this.cancelGoal();
    const seatedActivity = kind === 'read' || kind === 'game';
    let spots = seatedActivity
      ? this.spots('sit').filter((spot) => kind !== 'read' || spot.item.item_type === 'sofa' || spot.item.item_type === 'reading_chair')
      : this.spots(kind).filter((spot) => !furnitureId || spot.item.id === furnitureId);
    if (autonomous && this.lucyRestingOn) spots = spots.filter((spot) => spot.item.id !== this.lucyRestingOn);
    const occupants = seatedActivity || autonomous
      ? [...this.remotes, { grid_x: this.lucyPos.x, grid_y: this.lucyPos.y }]
      : this.remotes;
    const choice = pickSpot(spots, this.localPos, this.lastRoom, this.furniture, occupants,
      selectionOptionsForAction(kind));
    if (typeof choice === 'string') {
      this.say(choice === 'taken' ? "That spot is taken" : choice === 'unreachable' ? "I can't get there" : "Nothing for that here");
      return false;
    }
    const { spot, stand, path } = choice;
    this.walkTo(path, () => {
      // the partner may have taken it, or it may have moved, while we walked
      const autoSeatUnavailable = autonomous && (this.lucyRestingOn === spot.item.id
        || !this.spots('sit').some((current) => current.id === spot.id && current.x === spot.x && current.y === spot.y));
      if (isTaken(spot, this.remotes) || autoSeatUnavailable) {
        this.localAction = 'idle';
        if (autonomous) {
          this.autoSitting = false;
          this.autoSitUntil = 0;
          this.syncPlayerPosition();
          this.report();
          return;
        }
        if (!this.doAction(kind, furnitureId, onSeated, onCancel)) {
          onCancel?.();
          this.report();
        }
        return;
      }
      this.settle(kind, spot.x, spot.y, spot.face, spot.id, stand);
      if (kind === 'dress' && !autonomous) this.callbacks?.onWardrobe?.();
      if (seatedActivity) this.afterSeated(kind, spot.id, onSeated, onCancel);
    }, onCancel);
    return true;
  }

  private afterSeated(kind: PlayerAction, spot: string, onSeated?: () => void, onCancel?: () => void) {
    if (!onSeated && !onCancel) return;
    const revision = this.actionRevision;
    const arrival = { onSeated, onCancel };
    this.seatArrival = arrival;
    this.time.delayedCall(250, () => {
      if (this.seatArrival !== arrival) return;
      this.seatArrival = undefined;
      if (this.localAction === kind && this.spotId === spot && this.actionRevision === revision) onSeated?.();
      else onCancel?.();
    });
  }

  private cancelSeatArrival() {
    const arrival = this.seatArrival;
    this.seatArrival = undefined;
    arrival?.onCancel?.();
  }

  private updateAutonomousBehavior() {
    if (this.autoSitting) {
      if (this.autonomyPaused || this.buildMode || this.cinema || document.hidden || this.localConfig.autonomous === false) {
        this.stopAutonomousAction();
      } else if (this.standPos && this.localAction === 'sit') {
        if (!this.autoSitUntil) this.autoSitUntil = this.time.now + 12000;
        if (this.time.now >= this.autoSitUntil) this.stopAutonomousAction();
      } else if (!this.goal && !this.localPath.length) {
        this.autoSitting = false;
        this.autoSitUntil = 0;
      }
      return;
    }
    if (this.autonomyPaused || this.buildMode || this.cinema || document.hidden || this.localConfig.autonomous === false
      || this.typing() || this.goal || this.localPath.length || this.standPos || this.localAction !== 'idle'
      || this.time.now < this.nextIdleAt || this.time.now - this.lastHumanInput < 60000) return;
    this.nextIdleAt = this.time.now + 30000 + Math.random() * 20000;
    const now = Date.now();
    const here = this.here();
    const nearby = this.remotes
      .map((player) => ({ player, distance: Math.abs(player.grid_x - here.x) + Math.abs(player.grid_y - here.y) }))
      .filter(({ distance }) => distance <= 3)
      .sort((a, b) => a.distance - b.distance)[0]?.player;
    const partnerMood = nearby ? currentEmotion(nearby.emotion, now) : undefined;
    const choice = chooseIdle(personalityFor(this.localConfig), currentEmotion(this.emotion, now), partnerMood, Math.random());
    if (choice !== 'sit') {
      this.startingAuto = true;
      try {
        this.emote(choice);
      } finally {
        this.startingAuto = false;
      }
      this.callbacks?.onAutonomousEmote?.(choice);
      return;
    }
    const occupants = [...this.remotes, { grid_x: this.lucyPos.x, grid_y: this.lucyPos.y }];
    const seat = pickSpot(this.spots('sit').filter((spot) => spot.item.id !== this.lucyRestingOn), this.localPos, this.lastRoom, this.furniture, occupants);
    if (typeof seat === 'string') return;
    this.autoSitting = true;
    this.startingAuto = true;
    try {
      if (!this.doAction('sit', seat.spot.item.id, undefined, () => {
        this.autoSitting = false;
        this.autoSitUntil = 0;
      })) this.autoSitting = false;
    } finally {
      this.startingAuto = false;
    }
  }

  /** stand up from whatever we are doing */
  public stand() {
    if (!this.standPos) return;
    this.cancelSeatArrival();
    this.actionRevision++;
    if (this.localAction === 'feed' && !this.bowlFull) this.cancelBowlFill();
    if (this.localAction === 'read') {
      this.callbacks?.onBookOpen?.(false, null);
      this.callbacks?.onOpenBookshelf?.(false, null);
    }
    if (this.localAction === 'stargaze') this.callbacks?.onTelescope?.(false);
    this.localPos = this.standPos;
    this.standPos = undefined;
    this.localAction = 'idle';
    this.spotId = '';
    this.playerContainer?.setData('spot', '');
    this.movementDestination = undefined;
    this.interactionPhase = 'cancelled';
    this.syncPlayerPosition();
    this.report();
  }

  public getUp() {
    this.cancelGoal();
    this.stand();
  }

  public closeFridge() {
    if (this.localAction !== 'open_fridge' || !this.standPos) return;
    const elapsed = this.time.now - this.actionSince;
    this.localAction = 'close_fridge';
    this.actionSince = this.time.now - 900 * (1 - fridgeOpenAmount(elapsed));
    this.syncPlayerPosition();
    this.playerContainer?.setData('since', this.actionSince);
    this.report();
  }

  private emitActionVerified(kind: PlayerAction) {
    if (kind === 'idle' || kind === 'walk' || kind === 'close_fridge') return;
    if (this.verifiedActionAt === this.actionSince) return;
    this.verifiedActionAt = this.actionSince;
    const itemId = this.spotId.split(/[#@]/)[0];
    const item = this.furniture.find((f) => f.id === itemId);
    const px = this.localPos.x;
    const py = this.localPos.y;
    const deck = px >= 28 && px <= 32 && py >= 14 && py <= 20;
    const room = this.detectRoom(px, py);
    const partner = this.partner();
    const withPartner = Boolean(
      partner &&
      this.detectRoom(partner.grid_x, partner.grid_y) === room &&
      Math.hypot(partner.grid_x - px, partner.grid_y - py) <= 4.5,
    );
    const withLucy = Math.hypot(this.lucyPos.x - px, this.lucyPos.y - py) <= 4.5;
    this.callbacks?.onActionCompleted?.(kind, {
      itemType: item?.item_type,
      room,
      withPartner,
      withLucy,
      deck,
    });
  }

  private updateInteraction() {
    const kind = this.localAction;
    const age = this.time.now - this.actionSince;
    if (!this.standPos) return;
    if (kind !== 'idle' && kind !== 'walk') {
      const targetMs = DURATION[kind] ? Math.min(DURATION[kind]!, 2200) : 2500;
      if (age >= targetMs) {
        this.emitActionVerified(kind);
      }
    }
    if (kind === 'open_fridge' && age >= FRIDGE_DURATION - 900) {
      this.closeFridge();
      return;
    }
    if (kind === 'toilet' && age > DURATION.toilet!) {
      this.emitActionVerified('toilet');
      const toilet = this.furniture.find((f) => f.id === this.spotId.split(/[#@]/)[0]);
      if (!toilet) return this.stand();
      this.localPos = this.standPos;
      this.face = toward(this.localPos, { x: toilet.grid_x, y: toilet.grid_y });
      this.localAction = 'flush';
      this.actionSince = this.time.now;
      this.syncPlayerPosition();
      this.report();
      return;
    }
    if (DURATION[kind] && age > DURATION[kind]!) {
      this.emitActionVerified(kind);
      return this.stand();
    }
    if (COUPLE.includes(kind)) {
      const p = this.partner();
      if (!p) return this.stand();
      if (p.action === kind) this.partnerJoined = true;
      else if (this.partnerJoined || age > 6000) this.stand();
    }
  }

  // ─── Together ───────────────────────────────────────────────

  private startCouple(kind: PlayerAction): boolean {
    const p = this.partner();
    if (!p) {
      this.say("They're not here yet");
      return false;
    }
    if (p.spot || !['idle', 'wave', 'dance'].includes(p.action)) {
      this.say(p.action === 'walk' ? 'Wait for them to stop' : 'Wait until they are free');
      return false;
    }
    this.stand();
    this.cancelGoal();
    const walkable = makeWalkable(this.furniture);
    const px = Math.round(p.grid_x);
    const py = Math.round(p.grid_y);
    // stand just left or right of them
    const options = [-1, 1]
      .filter((side) => walkable(px + side, py))
      .map((side) => {
        const at = this.localPos.x === px + side && this.localPos.y === py;
        return { side, at, path: at ? [] : findPathAStar(this.localPos, { x: px + side, y: py }, walkable, 2000) };
      })
      .filter((o) => o.at || o.path.length)
      .sort((a, b) => a.path.length - b.path.length);
    const best = options[0];
    if (!best) {
      this.say("There's no room next to them");
      return false;
    }
    this.walkTo(best.path, () => {
      const now = this.partner();
      if (!now || Math.round(now.grid_x) !== px || Math.round(now.grid_y) !== py || now.spot) {
        this.localAction = 'idle';
        this.syncPlayerPosition();
        this.report();
        this.say('They moved');
        return;
      }
      const from = this.localPos;
      this.settle(kind, px + best.side * 0.62, py, best.side < 0 ? 'right' : 'left', '', from);
      this.callbacks?.onCouple(kind, best.side);
    });
    return true;
  }

  /** the partner asked; `side` is where they stand (-1 left of us, 1 right) */
  public joinCouple(kind: PlayerAction, side: number) {
    if (this.cinema || !COUPLE.includes(kind)) return;
    // busy on furniture or walking somewhere: leave them be
    if (this.spotId || this.goal || this.localPath.length || this.localAction === 'walk') return;
    this.stand();
    const from = this.localPos;
    this.settle(kind, from.x - side * 0.08, from.y, side < 0 ? 'left' : 'right', '', from);
  }

  // ─── Lucy ───────────────────────────────────────────────────

  private besideTiles(at: GridPoint) {
    const walkable = makeWalkable(this.furniture);
    return [[-1, 0], [1, 0], [0, -1], [0, 1]]
      .map(([dx, dy]) => ({ x: at.x + dx, y: at.y + dy }))
      .filter((t) => walkable(t.x, t.y))
      .map((t) => {
        const here = t.x === this.localPos.x && t.y === this.localPos.y;
        return { ...t, here, path: here ? [] : findPathAStar(this.localPos, t, walkable, 2000) };
      })
      .filter((t) => t.here || t.path.length)
      .sort((a, b) => a.path.length - b.path.length);
  }

  /** walk to the cat bowl, then pour until it is full. Returns a message if it can't */
  public feedLucy(): string | null {
    if (this.cinema) return null;
    if (this.bowlStart !== undefined) return this.bowlFull ? "Lucy's bowl is full!" : 'Already filling it';
    this.stand();
    this.cancelGoal();
    const choices = this.furniture.filter((f) => f.item_type === 'bowls').flatMap((bowl) => {
      const goal = this.besideTiles({ x: bowl.grid_x, y: bowl.grid_y })[0];
      return goal ? [{ bowl, goal }] : [];
    }).sort((a, b) => a.goal.path.length - b.goal.path.length
      || Math.hypot(a.bowl.grid_x - this.localPos.x, a.bowl.grid_y - this.localPos.y)
      - Math.hypot(b.bowl.grid_x - this.localPos.x, b.bowl.grid_y - this.localPos.y));
    const choice = choices[0];
    if (!choice) return "I can't reach a cat bowl";
    const { bowl, goal } = choice;
    this.walkTo(goal.path, () => {
      if (this.bowlStart !== undefined) {
        this.localAction = 'idle';
        this.report();
        return this.say('Already filling it');
      }
      const from = this.localPos;
      const current = this.furniture.find((f) => f.id === bowl.id && f.item_type === 'bowls'
        && f.grid_x === bowl.grid_x && f.grid_y === bowl.grid_y);
      if (!current) {
        this.localAction = 'idle';
        this.report();
        return this.say('The cat bowl was moved');
      }
      this.settle('feed', from.x, from.y, toward(from, { x: bowl.grid_x, y: bowl.grid_y }), bowl.id, from);
      this.startBowlFill(bowl.id);
    });
    return null;
  }

  private startBowlFill(bowlId?: string) {
    if (this.bowlStart !== undefined) return;
    const bowl = this.furniture.find((f) => f.item_type === 'bowls' && (!bowlId || f.id === bowlId));
    if (!bowl) {
      console.warn('Cannot fill missing cat bowl', bowlId);
      return;
    }
    this.bowlId = bowl.id;
    this.bowlStart = this.time.now;
    this.bowlFull = false;
    if (this.lucyLeader) this.shareLucy();
    else this.callbacks?.onLucy({
      ...this.lucyPos, path: [], pose: 'idle', request: 'food',
      food: { age: 0, full: false, bowlId: bowl.id },
    });
  }

  private cancelBowlFill() {
    if (this.bowlStart === undefined) return;
    const bowlId = this.bowlId;
    this.bowlStart = undefined;
    this.bowlFull = false;
    this.bowlId = undefined;
    this.bowlGfx?.clear();
    if (this.lucyLeader) this.shareLucy();
    else this.callbacks?.onLucy({ ...this.lucyPos, path: [], pose: 'idle', request: 'cancel_food', targetId: bowlId });
  }

  private updateBowl() {
    if (this.bowlStart === undefined) return;
    const bowl = this.furniture.find((f) => f.id === this.bowlId && f.item_type === 'bowls');
    const age = this.time.now - this.bowlStart;
    this.bowlGfx ??= this.add.graphics().setDepth(45);
    const g = this.bowlGfx.clear();
    if (!bowl) {
      this.bowlStart = undefined;
      this.bowlFull = false;
      this.bowlId = undefined;
      this.shareLucy();
      return;
    }
    const container = this.furnitureContainers.get(bowl.id);
    const art = container?.getByName('art');
    if (!container || !(art instanceof Phaser.GameObjects.Image)) return;
    const geometry = this.artworkGeometry(container, art);
    const paired = (bowl.spriteKey ?? bowl.id) === 'storage_bowls';
    const point = artworkSurfacePoint(bowl, geometry, 'interior', paired ? 0.75 : 0.5);
    if (!point) return;
    g.setPosition(point.x, point.y).setAngle(geometry.angle);
    const filled = Math.min(1, age / 4000);
    const eaten = this.lucyPose === 'eating' ? Math.min(1, this.lucyTimer / 5000) : 0;
    const food = filled * (1 - eaten);
    g.fillStyle(0x8a5530).fillEllipse(0, 0, geometry.width * (paired ? 0.3 : 0.55) * food, geometry.height * 0.18 * food);
    if (filled < 1) {
      g.fillStyle(0x2a1810).fillRect(-17, -20, 34, 7);
      g.fillStyle(0xf4ead2).fillRect(-15, -18, 30 * filled, 3);
    }
    if (filled === 1) {
      const newlyFull = !this.bowlFull;
      this.bowlFull = true;
      if (this.localAction === 'feed' && this.spotId === bowl.id) {
        this.stand();
        this.say('Bowl is full!');
      }
      if (newlyFull) this.shareLucy();
    }
  }

  /**
   * Paints a crisp Stardew matte pixel-art raised oak pet bowl stand (150×56) onto the
   * `storage_bowls` texture key, preserving furnitureMeasurements.json coordinates so
   * kibble fills dead-center inside the right-hand terracotta bowl.
   */
  private ensureUpgradedBowlsTexture() {
    if (this.bowlsUpgraded && this.textures.exists('storage_bowls')) return;
    const W = 150;
    const H = 56;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    const r = (x: number, y: number, w: number, h: number, col: string) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const outline = '#2e1a12';

    // Ground contact shadow
    r(4, 49, 142, 6, 'rgba(30, 16, 8, 0.34)');
    // Four stubby raised oak feet
    r(8, 43, 14, 10, outline);
    r(10, 44, 10, 7, '#6b3e1f');
    r(10, 44, 4, 6, '#8c552e');
    r(128, 43, 14, 10, outline);
    r(130, 44, 10, 7, '#6b3e1f');
    r(130, 44, 4, 6, '#8c552e');

    // Main raised oak stand body + top deck
    r(3, 14, 144, 34, outline);
    // Top warm oak surface
    r(6, 17, 138, 16, '#b87a44');
    r(6, 17, 138, 4, '#d1975c');
    r(6, 30, 138, 3, '#8f582c');
    // Wood plank grain accents
    r(16, 21, 18, 2, '#9c6234');
    r(64, 24, 22, 2, '#9c6234');
    r(124, 20, 14, 2, '#9c6234');

    // Front oak apron panel
    r(6, 33, 138, 12, '#7d4924');
    r(6, 33, 138, 2, '#9e6334');
    r(6, 43, 138, 2, '#5c3419');
    // Tiny brass corner nail heads
    r(10, 36, 2, 2, '#c9954c');
    r(138, 36, 2, 2, '#c9954c');

    // Carved center paw print emblem on front apron (x=75)
    r(71, 38, 8, 5, '#402112');
    r(72, 39, 6, 3, '#542d1a');
    r(68, 35, 3, 3, '#402112');
    r(72, 34, 3, 3, '#402112');
    r(76, 34, 3, 3, '#402112');
    r(80, 35, 3, 3, '#402112');

    // Helper for crisp elliptical ceramic bowls centered at bx
    const drawBowl = (bx: number, rimOuter: string, rimHi: string, wallMain: string, wallSh: string, insideCol: string, isWater: boolean) => {
      // Drop rim shadow onto oak deck
      r(bx - 27, 21, 54, 15, 'rgba(46, 26, 18, 0.35)');
      // Outer espresso outline
      r(bx - 24, 8, 48, 24, outline);
      r(bx - 27, 11, 54, 18, outline);
      // Ceramic outer side wall
      r(bx - 24, 18, 48, 11, wallMain);
      r(bx - 21, 24, 42, 6, wallSh);
      // Crisp top oval lip/rim
      r(bx - 23, 10, 46, 12, rimOuter);
      r(bx - 25, 13, 50, 7, rimOuter);
      r(bx - 21, 10, 42, 3, rimHi);
      // Interior basin hollow
      r(bx - 20, 12, 40, 9, outline);
      r(bx - 19, 13, 38, 7, insideCol);
      if (isWater) {
        // Calm slate-blue water with layered sheen
        r(bx - 18, 14, 36, 6, '#5b9ab0');
        r(bx - 16, 15, 32, 4, '#79b8cc');
        r(bx - 14, 14, 14, 2, '#b9e4f0');
        r(bx + 4, 17, 10, 1, '#a2d7e8');
      } else {
        // Warm recessed terracotta ceramic interior ready for kibble!
        r(bx - 18, 14, 36, 5, '#6e3f2a');
        r(bx - 15, 15, 30, 3, '#4f2c1c');
        // Subtle cream rim accent stripe
        r(bx - 18, 21, 36, 2, '#ebd9c0');
      }
    };

    // Left: Cream ceramic water bowl (x = 39)
    drawBowl(39, '#efe5d1', '#fffaf0', '#d8cbb3', '#a6967e', '#3f7285', true);
    // Right: Terracotta & cream ceramic food bowl (x = 111, exact paired 0.75 anchor!)
    drawBowl(111, '#efe2cc', '#fff6e8', '#c96f4b', '#964c30', '#5e3523', false);

    if (this.textures.exists('storage_bowls')) {
      const existing = this.textures.get('storage_bowls');
      if (existing instanceof Phaser.Textures.CanvasTexture) {
        const dst = existing.getContext();
        dst.clearRect(0, 0, W, H);
        dst.drawImage(canvas, 0, 0);
        existing.refresh();
      } else {
        this.textures.remove('storage_bowls');
        this.textures.addCanvas('storage_bowls', canvas);
      }
    } else {
      this.textures.addCanvas('storage_bowls', canvas);
    }
    this.bowlsUpgraded = true;
  }

  /** Animates subtle matte pixel shimmer dots across Lucy's left water bowl. */
  private drawBowlWaterShimmer() {
    const bowl = this.furniture.find((f) => (f.spriteKey ?? f.id) === 'storage_bowls');
    const container = bowl && this.furnitureContainers.get(bowl.id);
    const art = container?.getByName('art');
    if (!bowl || !container || !(art instanceof Phaser.GameObjects.Image)) {
      this.bowlWaterGfx?.clear();
      return;
    }
    const geometry = this.artworkGeometry(container, art);
    const point = artworkSurfacePoint(bowl, geometry, 'interior', 0.25);
    if (!point) return;
    this.bowlWaterGfx ??= this.add.graphics();
    const g = this.bowlWaterGfx.clear();
    g.setDepth(container.depth + 0.15).setPosition(point.x, point.y).setAngle(geometry.angle);
    const t = this.time.now / 1000;
    const shift = Math.sin(t * 2.2) * 3;
    const blink = Math.sin(t * 3.8) > -0.2;
    g.fillStyle(0xdcf6ff, 0.85).fillRect(Math.round(-5 + shift), -2, 5, 2);
    if (blink) g.fillStyle(0xffffff, 0.9).fillRect(Math.round(2 - shift * 0.6), 1, 3, 1);
  }

  public callLucy() {
    if (this.cinema) return;
    const target = this.here();
    if (this.lucyLeader) {
      if (!this.routeLucyToPerson(target, 'sitting')) this.say("Lucy can't get here");
    } else {
      this.callbacks?.onLucy({ ...target, path: [], pose: 'idle', request: 'call', requester: this.selfId });
    }
  }

  public playLucy() {
    if (this.cinema) return;
    this.stand();
    this.cancelGoal();
    const goal = this.besideTiles(this.lucyPos)[0];
    if (!goal) return this.say("I can't reach Lucy");
    this.walkTo(goal.path, () => {
      if (!this.nearLucy(2)) {
        this.localAction = 'idle';
        this.syncPlayerPosition();
        this.report();
        return this.say('She wandered off');
      }
      const from = this.localPos;
      this.settle('play', from.x, from.y, toward(from, this.lucyPos), '', from);
      if (this.lucyLeader) {
        if (!this.beginLucyPlay(from)) this.say('She wandered off');
      } else this.callbacks?.onLucy({ ...from, path: [], pose: 'idle', request: 'play', requester: this.selfId });
    });
  }

  private beginLucyPlay(from: GridPoint) {
    if (Math.abs(this.lucyPos.x - from.x) + Math.abs(this.lucyPos.y - from.y) > 2) return false;
    this.lucyPath = [];
    this.lucyRestingOn = undefined;
    this.lucyTargetId = undefined;
    this.lucyPose = 'playing';
    this.lucyTimer = 0;
    this.lucyHeld = this.time.now + 5000;
    this.syncLucyPosition();
    this.shareLucy();
    return true;
  }

  /** walk up to Lucy, face her and pet her */
  public petLucy() {
    if (this.cinema) return;
    this.stand();
    this.cancelGoal();
    const lucy = { ...this.lucyPos };
    const goal = this.besideTiles(lucy)[0];
    if (!goal) return this.say("I can't reach Lucy");
    this.lucyHeld = this.time.now + 6000; // she waits for us
    if (this.lucyLeader) {
      this.lucyPath = [];
      this.lucyRestingOn = undefined;
      this.lucyTargetId = undefined;
      this.lucyPose = 'sitting';
      this.syncLucyPosition();
      this.shareLucy();
    } else this.callbacks?.onLucy({ ...lucy, path: [], pose: 'wait' });
    this.walkTo(goal.path, () => {
      if (Math.abs(this.lucyPos.x - this.localPos.x) + Math.abs(this.lucyPos.y - this.localPos.y) > 2) {
        this.localAction = 'idle';
        this.syncPlayerPosition();
        this.report();
        return this.say('She wandered off');
      }
      const from = this.localPos;
      this.settle('pet', from.x, from.y, toward(from, this.lucyPos), '', from);
      this.callbacks?.onPetLucy();
      this.showLucyLove();
    });
  }

  public showLucyLove() {
    if (!this.lucyContainer) return;
    this.lucyPose = 'purring';
    this.lucyTimer = 0;
    this.spawnHeartBurst(this.lucyContainer.x, this.lucyContainer.y - 20);
    this.shareLucy();
  }

  /** one player runs Lucy so that both see the same cat */
  private shareLucy() {
    if (!this.isReady || !this.lucyLeader || !this.remotes.length) return;
    this.callbacks?.onLucy({
      ...this.lucyPos, path: this.lucyPath, pose: this.lucyPose,
      arrivalPose: this.lucyArrivalPose, targetId: this.lucyTargetId,
      restingOn: this.lucyRestingOn, socialTarget: this.lucySocialTarget,
      facing: this.lucyFacing,
      food: this.bowlStart === undefined ? null : { age: this.time.now - this.bowlStart, full: this.bowlFull, bowlId: this.bowlId },
    });
  }

  public applyLucy(lucy: LucyState) {
    if (lucy.notice) {
      if (lucy.recipient === this.selfId) this.say(lucy.notice);
      return;
    }
    if (lucy.pose === 'wait' || lucy.request === 'wait') {
      // the partner is coming to pet her
      if (!this.lucyLeader) return;
      this.lucyHeld = this.time.now + 6000;
      this.lucyPath = [];
      this.lucyRestingOn = undefined;
      this.lucyTargetId = undefined;
      this.lucyPose = 'sitting';
      this.syncLucyPosition();
      this.shareLucy();
      return;
    }
    if (lucy.request) {
      if (!this.lucyLeader) return;
      if (lucy.request === 'food') this.startBowlFill(lucy.food?.bowlId);
      if (lucy.request === 'cancel_food' && !this.bowlFull && this.bowlId === lucy.targetId) this.cancelBowlFill();
      const failed = lucy.request === 'call'
        ? !this.routeLucyToPerson({ x: Math.round(lucy.x), y: Math.round(lucy.y) }, 'sitting')
        : lucy.request === 'play' ? !this.beginLucyPlay({ x: lucy.x, y: lucy.y }) : false;
      if (failed && lucy.requester) this.callbacks?.onLucy({
        ...this.lucyPos, path: [], pose: this.lucyPose, recipient: lucy.requester,
        notice: lucy.request === 'call' ? "Lucy can't get here" : 'She wandered off',
      });
      return;
    }
    if (this.lucyLeader) return;
    this.lucyPos = { x: lucy.x, y: lucy.y };
    this.lucyPath = lucy.path.slice();
    this.lucyPose = normalizeLucyPose(lucy.pose);
    this.lucyArrivalPose = normalizeLucyPose(lucy.arrivalPose ?? 'sitting');
    this.lucyTargetId = lucy.targetId;
    this.lucyRestingOn = lucy.restingOn;
    this.lucySocialTarget = lucy.socialTarget;
    this.lucyFacing = lucy.facing ?? this.lucyFacing;
    if (lucy.food !== undefined) {
      this.bowlStart = lucy.food ? this.time.now - lucy.food.age : undefined;
      this.bowlFull = lucy.food?.full ?? false;
      this.bowlId = lucy.food ? lucy.food.bowlId ?? this.furniture.find((f) => f.item_type === 'bowls')?.id : undefined;
      if (!lucy.food) this.bowlGfx?.clear();
    }
    this.lucyTimer = 0;
    this.syncLucyPosition();
  }

  public setSelfId(id: string) {
    this.selfId = id;
  }

  // ─── Drawing people ─────────────────────────────────────────

  private turn(c: Phaser.GameObjects.Container, dir: Dir) {
    if (c.getData('dir') === dir) return;
    c.setData('dir', dir);
    const body = c.list[0] as Phaser.GameObjects.Image;
    this.stand_(c, dir);
  }

  /** Applies the real-world pixel pose texture matching the wearer's active wardrobe, direction, and action */
  private applyBodyTexture(
    body: Phaser.GameObjects.Image,
    cfg: AvatarConfig,
    action: PlayerAction,
    dir: Dir,
    step: number,
    isSeatedSpot = false,
    animFrame = 0,
  ): boolean {
    const who = whoFromConfig(cfg) === 'aj' ? 'man' : 'woman';
    const frame = outfitFrame(dir === 'up', action === 'walk', step);
    const pose = actionToPose(action, isSeatedSpot);
    const outfitKey = outfitTexture(
      this,
      who,
      cfg.wardrobe ?? DEFAULT_WARDROBE[who],
      frame,
      SEATED.includes(action),
      Boolean(cfg.glasses),
      () => this.redrawOutfits(),
      cfg,
      dir,
      pose,
      animFrame,
    );
    const targetScale = (body.parentContainer?.getData('poseScale') as number | undefined) ?? AVATAR_BASE_SCALE;
    if (outfitKey) {
      body.setTexture(outfitKey).setFlipX(false).setScale(targetScale);
      body.setData('outfitWho', who);
      return true;
    }
    // Keep the character's currently displayed outfit texture while the next frame builds
    // asynchronously, preventing clothes color flashing back to sprites.png defaults!
    if (body.texture.key.startsWith('outfit2_') && body.getData('outfitWho') === who) {
      return true;
    }
    const frameName = this.characterFrame(cfg, action, dir, step);
    if (!frameName || !this.textures.exists('sprites')) {
      const seated = SEATED.includes(action);
      const asleep = action === 'lie';
      const side = dir === 'left' || dir === 'right';
      const view = asleep ? 'sleep' : seated ? (dir === 'up' ? 'sitback' : side ? 'sitside' : 'sit') : dir === 'up' ? 'back' : side ? 'side' : 'front';
      body.setTexture(sprite(this, cfg, step, view)).setFlipX(dir === 'left').setScale(AVATAR_FALLBACK_SCALE);
      return false;
    }
    if (isDefaultLook(cfg)) {
      body.setTexture('sprites', frameName).setFlipX(false).setScale(targetScale);
      return true;
    }
    const key = avatarRenderKey(cfg, frameName);
    if (!this.textures.exists(key)) {
      const sheetImg = this.textures.get('sprites').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const [, , width, height] = SPRITE_ATLAS[frameName];
      const tex = this.textures.createCanvas(key, width, height);
      if (tex) {
        const ctx = tex.getContext();
        const draw = () => {
          renderStyledSprite(ctx, sheetImg, frameName, cfg, () => {
            renderStyledSprite(ctx, sheetImg, frameName, cfg);
            tex.refresh();
          });
          tex.refresh();
        };
        draw();
      }
    }
    if (this.textures.exists(key)) {
      body.setTexture(key).setFlipX(false).setScale(targetScale);
      return true;
    }
    body.setTexture('sprites', frameName).setFlipX(false).setScale(targetScale);
    return true;
  }

  /** Draw characters again once their clothes/poses have finished loading. */
  private redrawOutfits() {
    for (const c of [this.playerContainer, ...this.remoteContainers.values()]) {
      if (!c?.active) continue;
      const action = (c.getData('action') ?? 'idle') as PlayerAction;
      const step = action === 'walk' ? Math.floor(this.time.now / this.walkFrameDuration(c)) % 4 : 0;
      const seatedSpot = this.isFurnitureSeat(c);
      const animFrame = poseAnimFrames(actionToPose(action, seatedSpot)) > 1
        ? Math.floor((this.time.now - (c.getData('since') ?? 0)) / 380) % 2
        : 0;
      this.applyBodyTexture(
        c.list[0] as Phaser.GameObjects.Image,
        c.getData('cfg'),
        action,
        (c.getData('dir') ?? 'down') as Dir,
        step,
        seatedSpot,
        animFrame,
      );
    }
  }

  /** standing still and facing a way, in the sheet art when there is some */
  private stand_(c: Phaser.GameObjects.Container, dir: Dir) {
    const body = c.list[0] as Phaser.GameObjects.Image;
    this.applyBodyTexture(body, c.getData('cfg'), 'idle', dir, 0);
  }

  private walkFrameDuration(c: Phaser.GameObjects.Container): number {
    const gait = c === this.playerContainer
      ? this.gait
      : this.remotes.find((player) => player.peerId === c.getData('peerId'))?.gait ?? 'walk';
    return gait === 'sneak' ? 190 : gait === 'tired' ? 250 : 140;
  }

  private pose(c: Phaser.GameObjects.Container, action: PlayerAction, x: number, y: number, face?: Dir) {
    const seat = this.seatedFurniture(c, action);
    const seatDir = seat ? seatFacing(seat) : undefined;
    const furnitureTarget = this.furniturePlacement(c, action, x, y, seat, seatDir);
    const to = furnitureTarget
      ? { x: furnitureTarget.x, y: furnitureTarget.y }
      : { x: (x + 0.5) * T, y: (y + 0.5) * T };
    c.setData('poseScale', furnitureTarget?.scale);
    c.setData('poseBodyOffsetY', furnitureTarget?.bodyOffsetY);
    const moved = x !== c.getData('gx') || y !== c.getData('gy');
    const before = c.getData('action') as PlayerAction | undefined;
    // glide between tiles; anything further than two tiles (a late or first message) jumps
    if (moved || to.x !== c.getData('visualX') || to.y !== c.getData('visualY')
      || (action !== 'walk' && action !== before)) {
      this.tweens.killTweensOf(c);
      const gap = Phaser.Math.Distance.Between(c.x, c.y, to.x, to.y);
      if (c.getData('gx') === undefined || gap > T * 2.5) c.setPosition(to.x, to.y);
      else this.tweens.add({ targets: c, x: to.x, y: to.y, duration: action === 'walk' ? this.stepMs : 220 });
    }
    // Smart furniture-aware depth so players sit BEHIND dining/coffee tables and cleanly ON beds/sofas
    const dining = this.isDiningSeat(c);
    const posed = !['idle', 'walk', 'wave', 'dance'].includes(action);
    let targetDepth = 11.6 + y;
    if (posed) {
      if (action === 'lie') {
        const bedId = (c.getData('spot') as string | undefined)?.split(/[#@]/)[0];
        const bed = this.furniture.find((f) => f.id === bedId && f.item_type === 'bed');
        const bedDepth = bed ? (this.furnitureContainers.get(bed.id)?.depth ?? getCustomSpriteSpec(bed)?.depth ?? 16) : 16;
        targetDepth = bedDepth + 0.3;
      } else if (['toilet', 'pee', 'poop', 'bathe', 'shower', 'relax'].includes(action)) {
        const type = ['toilet', 'pee', 'poop'].includes(action) ? 'toilet' : 'bathtub';
        const spotId = (c.getData('spot') as string | undefined)?.split(/[#@]/)[0];
        const item = this.furniture.find((f) => f.id === spotId && f.item_type === type) ?? this.furniture
          .filter((f) => f.item_type === type && f.room === this.detectRoom(x, y))
          .sort((a, b) => {
            const da = (a.grid_x - x) ** 2 + (a.grid_y - y) ** 2;
            const db = (b.grid_x - x) ** 2 + (b.grid_y - y) ** 2;
            return da - db;
          })[0];
        const depth = item
          ? this.furnitureContainers.get(item.id)?.depth ?? getCustomSpriteSpec(item)?.depth ?? 10 + item.grid_y + this.size(item)[1]
          : 12 + y;
        targetDepth = depth + 0.3;
      } else if (dining && ['sit', 'eat', 'game'].includes(action)) {
        const seatId = (c.getData('spot') as string).split(/[#@]/)[0];
        const diningSeat = this.furniture.find((f) => f.id === seatId);
        const table = diningSeat && this.furniture.find((f) => f.item_type === 'dining_table'
          && f.room === diningSeat.room && reach(f, { x: diningSeat.grid_x, y: diningSeat.grid_y }) <= 1);
        const seatDepth = this.furnitureContainers.get(seatId)?.depth ?? 17;
        const tableDepth = table ? this.furnitureContainers.get(table.id)?.depth : undefined;
        targetDepth = table && tableDepth !== undefined
          ? diningSeatDepth(seatDepth, tableDepth, y <= table.grid_y + 0.8)
          : seatDepth + 0.3;
      } else if (action === 'eat') {
        const table = this.furniture.find((f) => f.item_type === 'dining_table' && f.room === this.detectRoom(x, y));
        const tableDepth = table ? (this.furnitureContainers.get(table.id)?.depth ?? getCustomSpriteSpec(table)?.depth ?? 19) : 19;
        // Tuck legs cleanly behind the dining table if sitting above/behind it
        targetDepth = table && y <= table.grid_y + 0.8 ? tableDepth - 0.5 : tableDepth + 0.5;
      } else if (['sit', 'watch', 'read', 'game'].includes(action)) {
        const seatId = (c.getData('spot') as string | undefined)?.split(/[#@]/)[0];
        const loungeSeat = this.furniture.find((f) => f.id === seatId && SEATS.includes(f.item_type));
        if (loungeSeat) {
          const seatDepth = this.furnitureContainers.get(loungeSeat.id)?.depth
            ?? getCustomSpriteSpec(loungeSeat)?.depth ?? 10 + loungeSeat.grid_y + this.size(loungeSeat)[1];
          targetDepth = seatDepth + 0.3;
        }
      } else {
        targetDepth = 12 + y;
      }
    }
    if (seat && furnitureSurfaceInferred(seat, ['seat', 'cushion'])) {
      const depth = this.furnitureContainers.get(seat.id)?.depth;
      if (depth !== undefined) targetDepth = Math.min(targetDepth, depth - 0.1);
    }
    c.setDepth(targetDepth);

    // Move name tag above head while seated/eating/sleeping so it never covers tables or beds
    const nameLabel = c.list.find((obj) => obj instanceof Phaser.GameObjects.Text) as Phaser.GameObjects.Text | undefined;
    if (nameLabel) {
      nameLabel.setY(seat ? -92 : posed && [...SEATED, 'lie', 'eat'].includes(action) ? -76 : 14);
    }
    const body = c.list[0] as Phaser.GameObjects.Image;
    const step = action === 'walk' ? Math.floor(this.time.now / this.walkFrameDuration(c)) % 4 : 0;
    const dx = x - (c.getData('gx') ?? x);
    const dy = y - (c.getData('gy') ?? y);
    let dir: Dir = c.getData('dir') ?? 'down';
    if (action === 'walk') {
      if (dx || dy) dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy < 0 ? 'up' : 'down';
    } else if (action !== 'idle') dir = seatDir ?? face ?? 'down';
    if (action === 'lie') dir = 'up';
    if (dx || dy || before !== action) c.setData('movedAt', this.time.now);
    // a small rise when getting up
    if (action === 'idle' && before && [...SEATED, 'lie'].includes(before)) {
      this.tweens.killTweensOf(body);
      this.tweens.add({ targets: body, y: { from: 18, to: 10 }, duration: 350 });
    }
    body.setAngle(0);
    if (action !== 'walk') body.x = 0;
    c.setData({ dir, gx: x, gy: y, visualX: to.x, visualY: to.y, posedAt: this.time.now });
    if (action !== 'lie') body.setOrigin(0.5, 1);
    const cfg = c.getData('cfg') as AvatarConfig;
    const seatedSpot = this.isFurnitureSeat(c);
    const animFrame = poseAnimFrames(actionToPose(action, seatedSpot)) > 1
      ? Math.floor((this.time.now - (c.getData('since') ?? this.time.now)) / 380) % 2
      : 0;
    this.applyBodyTexture(body, cfg, action, dir, step, seatedSpot, animFrame);
    if (seat && dining && ['sit', 'eat', 'game'].includes(action)) {
      const table = this.furniture.find((f) => f.item_type === 'dining_table'
        && f.room === seat.room && reach(f, { x: seat.grid_x, y: seat.grid_y }) <= 1);
      const behindTable = Boolean(table && y <= table.grid_y + 0.8);
      if (behindTable) {
        const tableContainer = table ? this.furnitureContainers.get(table.id) : undefined;
        const tableArt = tableContainer?.getByName('art');
        const tableTop = table && tableContainer && tableArt instanceof Phaser.GameObjects.Image
          ? artworkSurfaceBounds(table, this.artworkGeometry(tableContainer, tableArt), 'top')
          : undefined;
        const scaleUsed = furnitureTarget?.scale ?? AVATAR_BASE_SCALE;
        if (tableTop && body.frame.height > 0 && scaleUsed > 0) {
          const tableBottomY = tableTop.y + tableTop.height - 2;
          const bodyBottomY = to.y + (furnitureTarget?.bodyOffsetY ?? 14);
          const cropTexY = Math.round(body.frame.height - (bodyBottomY - tableBottomY) / scaleUsed);
          body.setCrop(0, 0, body.frame.width, Phaser.Math.Clamp(cropTexY, Math.round(body.frame.height * 0.45), body.frame.height));
        } else {
          const spriteKind = body.texture.key === 'sprites' || body.texture.key.startsWith('av2_') ? 'atlas' : 'fallback';
          body.setCrop(0, 0, body.frame.width, diningSeatCropHeight(body.frame.height, spriteKind));
        }
      } else {
        body.setCrop();
      }
    } else {
      body.setCrop();
    }
    if (before !== action) c.setData({ action, since: this.time.now });
    this.drawFrame(c);
  }

  /** AJ's or Patricia's sheet art frame name */
  private characterFrame(cfg: AvatarConfig, action: PlayerAction, dir: Dir, step: number): string | undefined {
    if (!this.textures.exists('sprites')) return undefined;
    const who = whoFromConfig(cfg);
    if (action === 'lie') return `${who}_sleep`;
    if (action === 'read' && dir === 'down') return `${who}_read`;
    if (action === 'pet' || action === 'feed') {
      if (dir === 'left') return `${who}_crouchleft`;
      if (dir === 'right') return `${who}_crouchright`;
      return `${who}_${dir}`;
    }
    if (SEATED.includes(action) && dir === 'up') return `${who}_sitback`;
    if (SEATED.includes(action) && dir !== 'down') return `${who}_sit${dir}`;
    if (SEATED.includes(action)) return `${who}_sitfront`;
    if (action === 'wave') return `${who}_wave`;
    if (action === 'listen' || action === 'dance' || action === 'duet') return `${who}_${dir === 'up' ? 'up' : 'down'}`;
    return `${who}_${dir}${step === 2 ? '2' : ''}`;
  }

  private sleepTogetherFace(c: Phaser.GameObjects.Container, x: number, y: number): Dir | undefined {
    const peerId = c.getData('peerId') as string | undefined;
    const action = peerId
      ? this.remotes.find((player) => player.peerId === peerId)?.action
      : this.localAction;
    if (action !== 'lie' || this.detectRoom(x, y) !== 'bedroom') return undefined;

    const spot = (c.getData('spot') as string | undefined) ?? '';
    const [bedId, slotText] = spot.split(/[#@]/);
    const bed = this.furniture.find((item) => item.id === bedId && item.item_type === 'bed' && item.room === 'bedroom');
    const slot = Number(slotText);
    if (!bed || !Number.isInteger(slot)) return undefined;

    const partnerSpot = peerId
      ? this.localAction === 'lie'
        && this.spotId.split(/[#@]/)[0] === bed.id
        && this.detectRoom(this.localPos.x, this.localPos.y) === 'bedroom'
        ? this.spotId
        : undefined
      : this.remotes.find((player) =>
        player.action === 'lie'
        && player.spot?.split(/[#@]/)[0] === bed.id
        && Number(player.spot.split(/[#@]/)[1]) !== slot
        && this.detectRoom(player.grid_x, player.grid_y) === 'bedroom'
      )?.spot;
    if (!partnerSpot) return undefined;

    const ownAnchor = bedAnchors(bed).find((anchor) => anchor.slot === slot);
    const otherSlot = Number(partnerSpot.split(/[#@]/)[1]);
    const otherAnchor = bedAnchors(bed).find((anchor) => anchor.slot === otherSlot);
    if (!ownAnchor || !otherAnchor || slot === otherSlot) return undefined;
    if (ownAnchor.x !== otherAnchor.x) return ownAnchor.x < otherAnchor.x ? 'right' : 'left';
    return slot < otherSlot ? 'right' : 'left';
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
    if (action === 'walk') {
      const dir = (c.getData('dir') ?? 'down') as Dir;
      const step = 1 + (Math.floor(this.time.now / this.walkFrameDuration(c)) % 2);
      this.applyBodyTexture(body, c.getData('cfg'), 'walk', dir, step);
      // Subtle walking bounce
      body.setY(10 - (step === 2 ? 1.5 * body.displayHeight / 66 : 0));
      return;
    }
    if (this.tweens.isTweening(body)) return;
    if (action === 'idle') {
      body.setAngle(0).setPosition(0, 10 + (Math.floor(this.time.now / 700) % 2) * body.displayHeight / 66);
      return;
    }
    // Always keep facing Lucy while petting her, or the bowl while feeding her
    let dir = (c.getData('dir') ?? 'down') as Dir;
    if (c === this.playerContainer && action === 'pet') {
      const liveDir = toward(this.localPos, this.lucyPos);
      if (liveDir !== dir) {
        dir = liveDir;
        this.face = liveDir;
        c.setData('dir', liveDir);
        this.applyBodyTexture(body, c.getData('cfg'), 'pet', liveDir, 0);
      }
    } else if (c === this.playerContainer && action === 'feed') {
      const bowl = this.furniture.find((f) => f.id === this.bowlId && f.item_type === 'bowls');
      if (bowl) {
        const liveDir = toward(this.localPos, { x: bowl.grid_x, y: bowl.grid_y });
        if (liveDir !== dir) {
          dir = liveDir;
          this.face = liveDir;
          c.setData('dir', liveDir);
          this.applyBodyTexture(body, c.getData('cfg'), 'feed', liveDir, 0);
        }
      }
    }
    const sleepSide = action === 'lie'
      ? this.sleepTogetherFace(c, c.getData('gx') as number, c.getData('gy') as number)
      : undefined;
    const elapsed = this.time.now - (c.getData('since') ?? 0);
    const seatedSpot = this.isFurnitureSeat(c);
    const poseKind = actionToPose(action, seatedSpot);
    const frameCadence = action === 'toothbrush' ? 160 : action === 'dance' || action === 'duet' ? 320 : action === 'wave' ? 280 : 420;
    const animFrame = poseAnimFrames(poseKind) > 1 ? Math.floor(elapsed / frameCadence) % 2 : 0;
    this.applyBodyTexture(body, c.getData('cfg'), action, dir, 0, seatedSpot, animFrame);
    animate(
      g,
      body,
      action,
      elapsed,
      sleepSide ?? dir,
      sleepSide !== undefined,
      action === 'eat' && !!this.diningMealTarget(c),
      action === 'read' && seatedSpot,
      Phaser.Display.Color.HexStringToColor((c.getData('cfg') as AvatarConfig).skinTone).color,
      this.actionSurfaceOffset(c, action),
    );
    // Align anatomical hip / bath waterline / feet contacts directly to the measured furniture bounds
    const poseOffsetY = c.getData('poseBodyOffsetY') as number | undefined;
    if (poseOffsetY !== undefined && action !== 'lie') {
      body.y += poseOffsetY - 10;
    } else if (action === 'bathe' || action === 'relax') {
      body.y += 9;
    } else if (action === 'shower') {
      body.y += 2;
    } else if (action === 'toilet' || action === 'pee' || action === 'poop') {
      body.y += 14;
    } else if (SEATED.includes(action) && action !== 'floor') {
      body.y += 14;
    }
  }

  private isDiningSeat(c: Phaser.GameObjects.Container): boolean {
    const id = (c.getData('spot') as string | undefined) ?? '';
    return !!id && this.spots('eat').some((spot) => spot.id === id);
  }

  private isFurnitureSeat(c: Phaser.GameObjects.Container): boolean {
    const id = (c.getData('spot') as string | undefined)?.split(/[#@]/)[0];
    return this.furniture.some((f) => f.id === id && SEATS.includes(f.item_type));
  }

  private drawSwingHands() {
    const players = [this.playerContainer, ...this.remoteContainers.values()]
      .filter((c): c is Phaser.GameObjects.Container => !!c && c.getData('action') === 'sit');
    const first = players.find((c) => {
      const seat = this.seatedFurniture(c, 'sit');
      return seat && getCustomSpriteSpec(seat)?.key === 'furn_deck_swing'
        && players.some((other) => other !== c
          && (other.getData('spot') as string).split('#')[0] === seat.id
          && other.getData('spot') !== c.getData('spot'));
    });
    const seatId = (first?.getData('spot') as string | undefined)?.split('#')[0];
    const second = first && players.find((c) => c !== first
      && (c.getData('spot') as string).split('#')[0] === seatId
      && c.getData('spot') !== first.getData('spot'));
    if (!first || !second) {
      this.swingHands?.setVisible(false);
      return;
    }
    if (!this.swingHands) this.swingHands = this.add.image(0, 0, 'swing_joined_hands');
    const dx = second.x - first.x, dy = second.y - first.y;
    const poseOffset = (first.getData('poseBodyOffsetY') as number | undefined) ?? 14;
    this.swingHands.setVisible(true)
      .setPosition((first.x + second.x) / 2, (first.y + second.y) / 2 + poseOffset - 18)
      .setDisplaySize(Math.hypot(dx, dy) + 8, 8)
      .setRotation(Math.atan2(dy, dx))
      .setDepth(Math.max(first.depth, second.depth) + 0.1);
  }

  private seatedFurniture(c: Phaser.GameObjects.Container, action: PlayerAction): FurnitureItem | undefined {
    if (!['sit', 'watch', 'read', 'game', 'eat', 'toilet', 'pee', 'poop'].includes(action)) return;
    const id = (c.getData('spot') as string | undefined)?.split(/[#@]/)[0];
    return this.furniture.find((f) => f.id === id && (SEATS.includes(f.item_type) || f.item_type === 'toilet'));
  }

  private artworkGeometry(container: Phaser.GameObjects.Container, art: Phaser.GameObjects.Image) {
    const originX = (0.5 - art.originX) * art.displayWidth;
    const originY = (0.5 - art.originY) * art.displayHeight;
    const cos = Math.cos(art.rotation), sin = Math.sin(art.rotation);
    return {
      x: container.x + art.x + originX * cos - originY * sin,
      y: container.y + art.y + originX * sin + originY * cos,
      width: art.displayWidth,
      height: art.displayHeight,
      angle: art.angle,
      flipX: art.flipX,
      directional: art.texture.key.startsWith('dir_'),
    };
  }

  private localArtworkGeometry(container: Phaser.GameObjects.Container, art: Phaser.GameObjects.Image) {
    return { ...this.artworkGeometry(container, art), x: 0, y: 0, angle: 0, flipX: false };
  }

  private actionSurfaceOffset(c: Phaser.GameObjects.Container, action: PlayerAction) {
    const kind = action === 'sweep' ? 'floor' : action === 'water' ? 'watering' : action === 'stargaze' ? 'eyepiece'
      : action === 'feed' ? 'interior'
      : action === 'write' || action === 'tidy' ? 'top' : undefined;
    if (!kind) return undefined;
    const id = (c.getData('spot') as string | undefined)?.split(/[#@]/)[0];
    const item = this.furniture.find((f) => f.id === id);
    const container = id ? this.furnitureContainers.get(id) : undefined;
    const art = container?.getByName('art');
    if (!item || !container || !(art instanceof Phaser.GameObjects.Image)) return undefined;
    const geometry = this.artworkGeometry(container, art);
    const bounds = kind === 'eyepiece' ? artworkSurfaceBounds(item, geometry, kind) : undefined;
    const point = bounds ? { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
      : artworkSurfaceClosestPoint(item, geometry, kind, { x: c.x, y: c.y });
    if (!point || Math.hypot(point.x - c.x, point.y - c.y) > (kind === 'eyepiece' ? 96 : 48)) return undefined;
    return { x: point.x - c.x, y: point.y - c.y };
  }

  private furniturePlacement(
    c: Phaser.GameObjects.Container,
    action: PlayerAction,
    x: number,
    y: number,
    seat?: FurnitureItem,
    seatDir?: Dir,
  ): { x: number; y: number; scale: number; bodyOffsetY?: number } | undefined {
    const spotRaw = (c.getData('spot') as string | undefined) ?? '';
    const [spotItemId, slotText] = spotRaw.split(/[#@]/);
    const slot = Number(slotText) || 0;
    if (action === 'lie') {
      const bed = this.furniture.find((f) => f.id === spotItemId && f.item_type === 'bed');
      const container = bed ? this.furnitureContainers.get(bed.id) : undefined;
      const art = container?.getByName('art');
      if (!bed || !container || !(art instanceof Phaser.GameObjects.Image)) return undefined;
      return bedSleepPlacement(bed, this.artworkGeometry(container, art), slot, 136, 75, AVATAR_BASE_SCALE);
    }
    if (action === 'bathe' || action === 'relax' || action === 'shower' || action === 'condition_hair') {
      const tub = this.furniture.find((f) => f.id === spotItemId && f.item_type === 'bathtub')
        ?? this.furniture
          .filter((f) => f.item_type === 'bathtub' && f.room === this.detectRoom(x, y))
          .sort((a, b) => (a.grid_x - x) ** 2 + (a.grid_y - y) ** 2 - ((b.grid_x - x) ** 2 + (b.grid_y - y) ** 2))[0];
      const container = tub ? this.furnitureContainers.get(tub.id) : undefined;
      const art = container?.getByName('art');
      if (!tub || !container || !(art instanceof Phaser.GameObjects.Image)) return undefined;
      return bathPlacementForFurniture(tub, this.artworkGeometry(container, art), action === 'condition_hair' ? 'shower' : action, AVATAR_BASE_SCALE);
    }
    if (seat && seatDir !== undefined) {
      const container = this.furnitureContainers.get(seat.id);
      const art = container?.getByName('art');
      if (!container || !(art instanceof Phaser.GameObjects.Image)) return undefined;
      const spotKind = action === 'game' ? 'sit' : (action === 'pee' || action === 'poop' ? 'toilet' : action);
      const count = this.spots(spotKind).filter((spot) => spot.item.id === seat.id).length || 1;
      return seatPlacementForFurniture(seat, this.artworkGeometry(container, art), slot, count, seatDir, SEATED_POSE_HEIGHT, SEATED_HIP_TEX_Y, AVATAR_BASE_SCALE);
    }
    return undefined;
  }

  private diningMealTarget(c: Phaser.GameObjects.Container) {
    const spot = this.spots('eat').find((candidate) => candidate.id === c.getData('spot'));
    if (!spot || spot.item.room !== 'kitchen') return;
    const table = this.furniture.find((f) => f.item_type === 'dining_table'
      && f.room === spot.item.room && reach(f, { x: spot.item.grid_x, y: spot.item.grid_y }) <= 1);
    const container = table && this.furnitureContainers.get(table.id);
    const art = container?.getByName('art');
    if (table && container && art instanceof Phaser.GameObjects.Image) return { spot, table, container, art };
  }

  private drawKitchenEffects() {
    const active = [
      ...(this.playerContainer ? [this.playerContainer] : []),
      ...this.remoteContainers.values(),
    ];
    for (const [id, container] of this.furnitureContainers) {
      const fx = container.getByName('kitchen-fx') as Phaser.GameObjects.Graphics | null;
      if (!fx) continue;
      fx.clear();
      const art = container.getByName('art') as Phaser.GameObjects.Image | null;
      const item = this.furniture.find((f) => f.id === id);
      if (!art || !item) continue;
      const player = active.find((c) => (c.getData('spot') as string | undefined)?.split(/[#@]/)[0] === id
        && ((item.item_type === 'fridge' && ['open_fridge', 'close_fridge', 'sip'].includes(c.getData('action')))
          || (item.item_type === 'stove' && c.getData('action') === 'cook')
          || (item.item_type === 'sink' && c.getData('action') === 'wash_dishes')));
      if (!player) continue;
      const action = player.getData('action') as 'open_fridge' | 'close_fridge' | 'sip' | 'cook' | 'wash_dishes';
      const elapsed = this.time.now - (player.getData('since') ?? this.time.now);
      const geometry = this.localArtworkGeometry(container, art);
      const surfaceKind = item.item_type === 'fridge' ? 'door' : 'top';
      const surface = artworkSurfaceBounds(item, geometry, surfaceKind);
      fx.setPosition(art.x, art.y).setRotation(art.rotation).setScale(art.flipX ? -1 : 1, 1);
      drawKitchenEffect(fx, action === 'close_fridge' ? 'open_fridge' : action, {
        x: -art.displayWidth / 2,
        y: -art.displayHeight / 2,
        width: art.displayWidth,
        height: art.displayHeight,
      }, action === 'close_fridge' ? FRIDGE_DURATION - 900 + elapsed : elapsed, surface,
      item.item_type === 'fridge' ? artworkSurfaceRise(item, geometry, 'door') : undefined);
    }
  }

  private drawDiningHands() {
    const players = [
      ...(this.playerContainer ? [this.playerContainer] : []),
      ...this.remoteContainers.values(),
    ].filter((c) => this.isDiningSeat(c) && ['sit', 'eat'].includes(c.getData('action'))
      && this.furniture.some((f) => f.room === 'kitchen'
        && f.id === (c.getData('spot') as string).split(/[#@]/)[0]));
    if (!players.length) {
      this.diningHands?.clear();
      return;
    }
    this.diningHands ??= this.add.graphics();
    this.diningHands.clear();
    const tableDepths = this.furniture
      .filter((f) => f.item_type === 'dining_table' && f.room === 'kitchen')
      .map((f) => this.furnitureContainers.get(f.id)?.depth ?? 19);
    this.diningHands.setDepth(Math.max(...players.map((c) => c.depth), ...tableDepths) + 0.5);
    for (const c of players) {
      if (c.getData('action') !== 'eat') continue;
      const target = this.diningMealTarget(c);
      if (target) {
        const { spot, table, container, art } = target;
        const bounds = artworkSurfaceBounds(table, this.artworkGeometry(container, art), 'top') ?? art.getBounds();
        drawDiningMeal(this.diningHands, bounds, { x: (spot.x + 0.5) * T, y: (spot.y + 0.5) * T });
      }
    }
    for (const c of players) {
      const body = c.list[0] as Phaser.GameObjects.Image | undefined;
      // Full pixel-art seated outfits already render real bent arms/hands/forks!
      if (body?.texture.key.startsWith('outfit2_')) continue;
      const dir = c.getData('dir') as Dir;
      const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
      const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
      const cfg = c.getData('cfg') as AvatarConfig;
      const skin = Phaser.Display.Color.HexStringToColor(cfg.skinTone).color;
      const sleeve = Phaser.Display.Color.HexStringToColor(cfg.jacketColor ?? cfg.shirtColor).color;
      if (dir === 'down') {
        this.diningHands.lineStyle(4, sleeve);
        for (const side of [-1, 1]) {
          this.diningHands.lineBetween(c.x + side * 9, c.y - 1, c.x + side * 10, c.y + 8);
          this.diningHands.fillStyle(skin).fillRect(c.x + side * 10 - 3, c.y + 6, 6, 4);
        }
        continue;
      }
      const x = c.x + dx * 12;
      const y = c.y - 8 + dy * 3;
      this.diningHands.lineStyle(4, sleeve);
      this.diningHands.lineBetween(c.x + dx * 6, c.y - 12, x, y);
      this.diningHands.lineBetween(c.x + dx * 6, c.y - 8, x + dy * 5, y + 4 + dx * 4);
      this.diningHands.fillStyle(skin).fillRect(x - 3, y - 2, 6, 4);
      this.diningHands.fillRect(x - 3 + dy * 5, y + 4 + dx * 4, 6, 4);
    }
  }

  private drawBathroomEffects() {
    const active = [
      ...(this.playerContainer && ['bathe', 'shower', 'relax'].includes(this.localAction)
        ? [{ spot: this.spotId, action: this.localAction }]
        : []),
      ...this.remotes
        .filter((player) => ['bathe', 'shower', 'relax'].includes(player.action))
        .map((player) => ({ spot: player.spot ?? '', action: player.action })),
    ];
    const activeIds = new Set(active.map(({ spot }) => spot.split(/[#@]/)[0]));
    this.bathFronts.forEach((front, id) => front.setVisible(activeIds.has(id)));
    if (!active.length) {
      this.bathFx?.clear();
      return;
    }

    this.bathFx ??= this.add.graphics();
    this.bathFx.clear();
    for (const { spot, action } of active) {
      const item = this.furniture.find((f) =>
        f.id === spot.split(/[#@]/)[0] && f.item_type === 'bathtub'
      );
      if (!item) continue;
      const spec = getCustomSpriteSpec(item);
      const [w, h] = this.size({ ...item, scale: 1, rotation: 0 });
      const scale = item.scale ?? 1;
      const p = this.gridToScreen(item.grid_x, item.grid_y);
      const container = this.furnitureContainers.get(item.id);
      const art = container?.getByName('art');
      const surface = container && art instanceof Phaser.GameObjects.Image
        ? artworkSurfaceBounds(item, this.artworkGeometry(container, art), 'interior') : undefined;
      const centerX = surface ? surface.x + surface.width / 2 : p.x + w * T / 2 + (spec?.offsetX ?? 0) * scale;
      const centerY = surface ? surface.y + surface.height / 2 : p.y + h * T + (spec?.offsetY ?? 0) * scale
        - (spec?.drawH ?? 72) * scale / 2;
      this.bathFx.setDepth((spec?.depth ?? 14) + 0.55);
      const artH = art instanceof Phaser.GameObjects.Image ? art.displayHeight : (spec?.drawH ?? 72) * scale;
      const interiorW = surface?.width ?? 80 * scale;
      const dropH = Math.max(36, Math.min(72, artH * 0.85));
      if (action === 'shower') {
        // Wall-mounted chrome showerhead + crisp falling pixel water stream + rising steam
        const headX = Math.round(centerX - Math.min(20, interiorW * 0.22));
        const headY = Math.round(centerY - dropH);
        this.bathFx.fillStyle(0x3a322d).fillRect(headX - 10, headY - 4, 14, 6);
        this.bathFx.fillStyle(0xb8c4cc).fillRect(headX - 9, headY - 3, 12, 4);
        this.bathFx.fillStyle(0x3a322d).fillRect(headX, headY - 2, 12, 7);
        this.bathFx.fillStyle(0xdce6ed).fillRect(headX + 1, headY - 1, 10, 4);
        for (let i = 0; i < 14; i++) {
          const lane = (i % 5) - 2;
          const phase = (this.time.now / 420 + i / 7) % 1;
          const wx = Math.round(centerX + lane * Math.max(4, interiorW * 0.075) + phase * 3);
          const wy = Math.round(headY + 6 + phase * dropH);
          this.bathFx.fillStyle(0xbae6fd, 0.85 * (1 - phase * 0.55));
          this.bathFx.fillRect(wx, wy, 2, 7);
        }
        // Subtle rising matte steam wisps
        for (let i = 0; i < 3; i++) {
          const sp = (this.time.now / 1600 + i / 3) % 1;
          this.bathFx.fillStyle(0xf0f9ff, 0.4 * (1 - sp));
          this.bathFx.fillRect(Math.round(centerX - 10 + i * 10), Math.round(centerY - dropH * 0.72 - sp * 18), 5, 4);
        }
      } else {
        // Cozy rising steam & floating bath bubbles around tub waterline
        for (let i = 0; i < 6; i++) {
          const phase = (this.time.now / (action === 'relax' ? 2100 : 1400) + i / 6) % 1;
          const x = centerX + Math.sin(phase * Math.PI * 2 + i * 1.4) * Math.min(24, interiorW / 3.5);
          const y = centerY - Math.max(4, (surface?.height ?? 24) * 0.25) - phase * 20;
          this.bathFx.fillStyle(0xeef9ff, 0.65 * (1 - phase));
          this.bathFx.fillRect(Math.round(x), Math.round(y), phase < 0.5 ? 4 : 3, phase < 0.5 ? 4 : 3);
        }
      }
    }
  }

  private drawBedroomEffects() {
    const activeIds = new Set<string>([
      ...(this.playerContainer && this.localAction === 'lie' && this.spotId ? [this.spotId.split(/[#@]/)[0]] : []),
      ...this.remotes
        .filter((player) => player.action === 'lie' && player.spot)
        .map((player) => (player.spot ?? '').split(/[#@]/)[0]),
    ]);
    this.bedFronts.forEach((front, id) => front.setVisible(activeIds.has(id)));
  }

  public setCallbacks(cb: HouseSceneCallbacks) {
    this.callbacks = cb;
  }

  public setAvatarConfig(cfg: AvatarConfig) {
    const previous = this.localConfig;
    this.localConfig = cfg;
    // Changing only clothes keeps the character where and how they are.
    const clothesOnly = previous && JSON.stringify({ ...previous, wardrobe: 0 }) === JSON.stringify({ ...cfg, wardrobe: 0 });
    if (clothesOnly && this.isReady && this.playerContainer) {
      this.redress(this.playerContainer, cfg);
      return;
    }
    if (cfg.autonomous === false) this.stopAutonomousAction();
    if (this.isReady && this.playerContainer) {
      this.playerContainer.destroy(true);
      this.createLocalPlayer();
    }
  }

  private redress(c: Phaser.GameObjects.Container, cfg: AvatarConfig) {
    c.setData('cfg', cfg);
    this.warmOutfitAssets();
    const action = (c.getData('action') ?? 'idle') as PlayerAction;
    const step = action === 'walk' ? Math.floor(this.time.now / this.walkFrameDuration(c)) % 4 : 0;
    this.applyBodyTexture(c.list[0] as Phaser.GameObjects.Image, cfg, action, (c.getData('dir') ?? 'down') as Dir, step);
  }

  public setFurniture(items: FurnitureItem[]) {
    const inUse = this.spotId.split(/[#@]/)[0];
    const before = this.furniture.find((f) => f.id === inUse);
    const after = items.find((f) => f.id === inUse);
    const changed = (a: FurnitureItem, b: FurnitureItem) =>
      a.grid_x !== b.grid_x || a.grid_y !== b.grid_y || a.rotation !== b.rotation
      || a.scale !== b.scale || a.w !== b.w || a.h !== b.h || a.flipX !== b.flipX
      || a.spriteKey !== b.spriteKey || a.item_type !== b.item_type || a.room !== b.room;
    const previous = new Map(this.furniture.map((f) => [f.id, f]));
    const layoutChanged = previous.size !== items.length || items.some((f) => {
      const old = previous.get(f.id);
      return !old || changed(old, f);
    });
    this.furniture = items.map((f) => ({ ...f }));
    this.spotCache.clear();
    if (this.bowlId) {
      const oldBowl = previous.get(this.bowlId);
      const newBowl = this.furniture.find((f) => f.id === this.bowlId && f.item_type === 'bowls');
      if (!newBowl || (!this.bowlFull && oldBowl && changed(oldBowl, newBowl))) {
        this.cancelBowlFill();
        if (this.localAction === 'feed') {
          this.stand();
          this.say('The cat bowl was moved');
        }
      }
    }
    if (layoutChanged) {
      const target = this.lucyTargetId ?? this.lucyRestingOn;
      const old = target ? previous.get(target) : undefined;
      const updated = target ? this.furniture.find((f) => f.id === target) : undefined;
      const targetChanged = !!target && (!old || !updated || changed(old, updated));
      this.invalidateLucyLayout(targetChanged);
    }
    // a walk planned around the old layout may now be wrong
    if (layoutChanged && this.goal) {
      this.cancelGoal();
      this.localAction = 'idle';
      this.syncPlayerPosition();
      this.report();
    }
    // our seat was moved from under us
    if (before && (!after || changed(before, after))) {
      const free = makeWalkable(this.furniture);
      if (this.standPos && !free(this.standPos.x, this.standPos.y)) this.standPos = this.freeTileNear(this.standPos);
      this.stand();
    }
    if (this.isReady) {
      this.rebuildStaticMap();
      this.renderFurniture();
      this.layoutTheaterScreen();
      this.syncLucyPosition();
    }
  }

  private invalidateLucyLayout(targetChanged: boolean) {
    if (targetChanged || this.lucyPath.length) {
      this.lucyTargetId = undefined;
      this.lucyRestingOn = undefined;
      this.lucyPose = 'sitting';
      this.lucyTimer = 0;
    }
    this.lucyPath = [];
    if (!makeWalkable(this.furniture)(this.lucyPos.x, this.lucyPos.y)) this.lucyPos = this.freeTileNear(this.lucyPos);
    this.syncLucyPosition();
    this.shareLucy();
  }

  public setBuildMode(enabled: boolean) {
    this.buildMode = enabled;
    if (enabled) this.stopAutonomousAction();
    if (!enabled) {
      this.selectedBuildId = null;
      this.callbacks?.onBuildSelect?.(null);
    }
    if (this.isReady) {
      this.drawGridOverlay();
      this.renderFurniture();
    }
  }

  public setSnapMode(mode: SnapMode) {
    this.snapMode = mode;
  }

  public setShowGrid(show: boolean) {
    this.showGrid = show;
    if (this.isReady) this.drawGridOverlay();
  }

  public selectBuildItem(id: string | null) {
    this.selectedBuildId = id;
    const found = id ? this.furniture.find((f) => f.id === id) ?? null : null;
    this.callbacks?.onBuildSelect?.(found);
    if (this.isReady) this.drawSelectionOverlay();
  }

  public getPlayerGrid(): { x: number; y: number; room: RoomId } {
    return { x: this.localPos.x, y: this.localPos.y, room: this.lastRoom };
  }

  public setDaytime(isDaytime: boolean) {
    this.isDaytime = isDaytime;
    if (this.isReady) this.exteriorBeach?.update(this.time.now, this.isDaytime, true);
  }

  public setPetState(pet: PetState) {
    this.petState = pet;
    if (this.lucyLeader && pet.mood !== 'purring' && this.isWalkable(pet.grid_x, pet.grid_y)) this.lucyPos = { x: pet.grid_x, y: pet.grid_y };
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
    const wasLeader = this.lucyLeader;
    this.lucyLeader = players.every((p) => this.selfId < p.peerId);
    if (!this.isReady) return; // drawn once the scene has finished loading
    if (changed && this.cinema) this.fitCamera();
    if (changed || wasLeader !== this.lucyLeader) this.shareLucy();
    const seen = new Set<string>();
    for (const p of players) {
      const id = p.peerId;
      seen.add(id);
      let c = this.remoteContainers.get(id);
      if (!c) {
        c = this.buildAvatarContainer(p.config ?? this.localConfig, true);
        c.setData('peerId', id);
        this.remoteContainers.set(id, c);
      }
      // the partner may have changed clothes
      if (p.config && JSON.stringify(c.getData('cfg')) !== JSON.stringify(p.config)) {
        this.redress(c, p.config);
      }
      if (p.action === 'feed' && c.getData('action') !== 'feed') {
        this.startBowlFill(p.spot && p.spot !== 'bowl' ? p.spot.split(/[#@]/)[0] : undefined);
      }
      c.setData('spot', p.spot ?? '');
      c.setData('emotion', p.emotion);
      this.pose(c, p.action, p.grid_x, p.grid_y, p.face);
      if (p.action === 'walk') {
        const posedAt = c.getData('posedAt');
        // stand still if no further step arrives
        this.time.delayedCall(450, () => {
          if (!c?.active || c.getData('posedAt') !== posedAt) return;
          const dir = c.getData('dir');
          const view = dir === 'up' ? 'back' : dir === 'down' ? 'front' : 'side';
          this.stand_(c, (c.getData('dir') ?? 'down') as Dir);
          (c.list[0] as Phaser.GameObjects.Image).setAngle(0);
        });
      }
    }
    this.remoteContainers.forEach((c, id) => {
      if (!seen.has(id)) {
        this.tweens.killTweensOf(c);
        c.destroy(true);
        this.remoteContainers.delete(id);
      }
    });
    // both sat in the same place at the same moment: one of us moves over
    const clash = this.spotId && players.find((p) => p.spot === this.spotId);
    if (clash && this.selfId > clash.peerId) {
      const kind = this.localAction;
      const arrival = this.seatArrival;
      this.seatArrival = undefined;
      this.stand();
      if (kind !== 'feed' && !this.doAction(kind, undefined, arrival?.onSeated, arrival?.onCancel)) arrival?.onCancel?.();
    }
    this.syncPlayerPosition();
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
    return ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName ?? '');
  }

  /** on-screen arrows */
  public setPad(dx: number, dy: number) {
    this.pad = { x: dx, y: dy };
    if (dx || dy) this.wasdCooldown = Math.min(this.wasdCooldown, 0);
  }

  public setView(zoom: number, lighting: boolean) {
    const changed = zoom !== this.userZoom;
    this.userZoom = zoom;
    this.lighting = lighting;
    if (changed && this.isReady && !this.cinema) this.fitCamera();
  }

  private hudSafeMargins() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isPortrait = vw <= 900 && vh > vw;
    if (isPortrait) {
      return { left: 6, right: 6, top: vw <= 650 ? 50 : 54, bottom: vw <= 650 ? 142 : 148 };
    }
    if (vh <= 500) {
      return { left: 6, right: 118, top: 46, bottom: 48 };
    }
    if (vw <= 1024) {
      return { left: 198, right: 112, top: 56, bottom: 58 };
    }
    return { left: 256, right: 124, top: 60, bottom: 60 };
  }

  private emitHouseBounds() {
    if (!this.callbacks?.onHouseBounds || this.cinema) return;
    const cam = this.cameras.main;
    if (!cam || cam.zoom <= 0) return;
    const left = (HOUSE_OUTLINE.left - cam.worldView.x) * cam.zoom;
    const top = (HOUSE_OUTLINE.top - cam.worldView.y) * cam.zoom;
    const right = (HOUSE_OUTLINE.right - cam.worldView.x) * cam.zoom;
    const bottom = (HOUSE_OUTLINE.bottom - cam.worldView.y) * cam.zoom;
    const bounds = {
      left: Math.round(left),
      top: Math.round(top),
      right: Math.round(right),
      bottom: Math.round(bottom),
      overview: this.overview,
    };
    const key = `${bounds.left},${bounds.top},${bounds.right},${bounds.bottom},${bounds.overview ? 1 : 0}`;
    if (key === this.lastHouseBoundsKey) return;
    this.lastHouseBoundsKey = key;
    this.callbacks.onHouseBounds(bounds);
  }

  /** Smoothly follow the player within the safe HUD box inside full house + beach bounds */
  private followPlayer() {
    const c = this.playerContainer;
    if (!c || this.cinema || this.overview) return;
    const cam = this.cameras.main;
    if (cam.panEffect.isRunning || cam.zoomEffect.isRunning) return;
    const pad = this.hudSafeMargins();
    const minY = -20;
    const maxY = GRID_ROWS * T;
    const worldH = maxY - minY;
    const keep = (at: number, view: number, min: number, size: number) =>
      view >= size ? min + size / 2 : Phaser.Math.Clamp(at, min + view / 2, min + size - view / 2);
    const shiftX = (pad.left - pad.right) / (2 * Math.max(0.1, cam.zoom));
    const shiftY = (pad.top - pad.bottom) / (2 * Math.max(0.1, cam.zoom));
    cam.centerOn(
      keep(c.x - shiftX, cam.width / cam.zoom, 0, VIEW_W),
      keep(c.y - shiftY, cam.height / cam.zoom, minY, worldH),
    );
  }

  /** slow tint that follows the Dumaguete clock */
  private drawShade() {
    this.shade ??= this.add.graphics().setDepth(59);
    const g = this.shade.clear();
    if (!this.lighting) return;
    const now = new Date();
    const hour = (now.getUTCHours() + 8 + now.getUTCMinutes() / 60) % 24;
    // [hour, colour, strength]
    const keys = [
      [0, 0x14204a, 0.32], [5, 0x14204a, 0.32], [7, 0xffc27a, 0.08], [10, 0xffc27a, 0],
      [15, 0xff9a4a, 0], [17.5, 0xff8a3c, 0.12], [19.5, 0x14204a, 0.26], [24, 0x14204a, 0.32],
    ];
    const i = keys.findIndex((k) => k[0] > hour);
    const [a, b] = [keys[i - 1], keys[i]];
    const t = (hour - a[0]) / (b[0] - a[0]);
    const mix = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.ValueToColor(a[1]), Phaser.Display.Color.ValueToColor(b[1]), 100, t * 100
    );
    g.fillStyle(Phaser.Display.Color.GetColor(mix.r, mix.g, mix.b), a[2] + (b[2] - a[2]) * t);
    g.fillRect(-160, -140, VIEW_W + 240, GRID_ROWS * T + 240);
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
    if (!peerId && !this.startingAuto) {
      const mood = kind === 'love' ? 'affectionate'
        : ['dance', 'cheer', 'laugh'].includes(kind) ? 'playful'
        : kind === 'stretch' ? 'relaxed' : kind === 'wow' ? 'curious' : undefined;
      if (mood) {
        this.emotion = contextualEmotion(this.emotion, mood, Date.now());
        c.setData('emotion', this.emotion);
        this.report();
      }
    }
    const moves = kind === 'jump' || kind === 'dance';
    if (!peerId && moves) this.getUp();
    const posed = !['idle', 'walk', 'wave', 'dance'].includes(c.getData('action') ?? 'idle');
    const body = c.list[0] as Phaser.GameObjects.Image;
    // turn to the other person when they are close
    const other = peerId ? this.playerContainer : [...this.remoteContainers.values()]
      .sort((a, b) => Phaser.Math.Distance.Between(c.x, c.y, a.x, a.y) - Phaser.Math.Distance.Between(c.x, c.y, b.x, b.y))[0];
    if (!posed && c.getData('action') !== 'walk' && other && Phaser.Math.Distance.Between(c.x, c.y, other.x, other.y) < T * 5)
      this.turn(c, toward(c, other));
    if (!posed) {
      this.tweens.killTweensOf(body);
      body.setY(10);
    }
    if (['clap', 'cheer', 'point', 'stretch', 'shrug', 'laugh', 'love', 'sad', 'wow', 'shy'].includes(kind)) this.gesture(c, kind);
    if (posed && moves) return;
    if (kind === 'jump') this.tweens.add({ targets: body, y: -10, duration: 180, yoyo: true });
    if (kind === 'dance') {
      c.setData({ action: 'dance', since: this.time.now });
      if (!peerId) {
        this.localAction = 'dance';
        this.actionSince = this.time.now;
        this.syncPlayerPosition();
        this.report();
      }
      this.time.delayedCall(5200, () => {
        if (!c.active || c.getData('action') !== 'dance') return;
        c.setData('action', 'idle');
        body.setFlipX(false).setAngle(0).setPosition(0, 10);
        if (!peerId && this.localAction === 'dance') {
          this.localAction = 'idle';
          this.report();
        }
      });
    }
    if (kind === 'wave') {
      const hand = this.add.text(12, -34, '👋', { fontSize: '14px' }).setOrigin(0.5, 1);
      c.add(hand);
      this.tweens.add({ targets: hand, angle: 30, duration: 180, yoyo: true, repeat: 4, onComplete: () => hand.destroy() });
    }
  }

  public reaction(emoji: string, peerId?: string) {
    const c = peerId ? this.remoteContainers.get(peerId) : this.playerContainer;
    if (!c || this.cinema) return;
    const bubble = this.add.text(0, -68, emoji, {
      fontFamily: 'sans-serif',
      fontSize: '20px',
      stroke: '#fff4d6',
      strokeThickness: 3,
    }).setOrigin(0.5).setScale(0.75).setAlpha(0);
    c.add(bubble);
    this.tweens.add({
      targets: bubble,
      y: -92,
      alpha: 1,
      scale: 1,
      duration: 220,
      ease: 'Back.Out',
      onComplete: () => {
        this.tweens.add({
          targets: bubble,
          y: -108,
          alpha: 0,
          duration: 1300,
          ease: 'Sine.In',
          onComplete: () => bubble.destroy(),
        });
      },
    });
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
    this.callbacks?.onCinema(watching);
    if (!watching) {
      if (this.beforeCinema) {
        this.localPos = this.beforeCinema;
        this.beforeCinema = undefined;
        this.localAction = 'idle';
        this.syncPlayerPosition();
        this.report();
        this.lastRoom = this.detectRoom(this.localPos.x, this.localPos.y);
        this.callbacks?.onRoomChange(this.lastRoom);
      }
      const minY = -20;
      const worldH = GRID_ROWS * T - minY;
      const pad = this.hudSafeMargins();
      const availW = Math.max(200, width - pad.left - pad.right);
      const availH = Math.max(180, height - pad.top - pad.bottom);
      const outlineW = HOUSE_OUTLINE.right - HOUSE_OUTLINE.left;
      const outlineH = HOUSE_OUTLINE.bottom - HOUSE_OUTLINE.top;
      const fitAll = Math.min(availW / outlineW, availH / outlineH) * 0.99;
      if (this.overview) {
        const houseCenterX = (HOUSE_OUTLINE.left + HOUSE_OUTLINE.right) / 2;
        const houseCenterY = (HOUSE_OUTLINE.top + HOUSE_OUTLINE.bottom) / 2;
        const shiftX = (pad.left - pad.right) / (2 * Math.max(0.1, fitAll));
        const shiftY = (pad.top - pad.bottom) / (2 * Math.max(0.1, fitAll));
        cam.pan(houseCenterX - shiftX, houseCenterY - shiftY, 320, 'Sine.easeInOut', true);
        cam.zoomTo(fitAll, 320, 'Sine.easeInOut', true);
        return;
      }
      // Cozy zoomed-in Stardew framing centered on the player/active room inside the safe HUD area
      const z = ROOM_ZONES[this.lastRoom];
      const focusW = this.lastRoom === 'living' ? 680 : Math.max(400, (z.maxX - z.minX + 1) * T + 96);
      const focusH = this.lastRoom === 'living' ? 430 : Math.max(300, (z.maxY - z.minY + 3) * T + 48);
      const baseZoom = Math.min(availW / focusW, availH / focusH) * 0.96;
      const targetZoom = Phaser.Math.Clamp(baseZoom * this.userZoom, fitAll, 2.75);
      const c = this.playerContainer;
      const cx = c ? c.x : (z.minX + z.maxX) * 0.5 * T;
      const cy = c ? c.y : (z.minY + z.maxY) * 0.5 * T;
      const viewW = width / targetZoom;
      const viewH = height / targetZoom;
      const shiftX = (pad.left - pad.right) / (2 * Math.max(0.1, targetZoom));
      const shiftY = (pad.top - pad.bottom) / (2 * Math.max(0.1, targetZoom));
      const tx = viewW >= VIEW_W ? VIEW_W / 2 : Phaser.Math.Clamp(cx - shiftX, viewW / 2, VIEW_W - viewW / 2);
      const ty = viewH >= worldH ? minY + worldH / 2 : Phaser.Math.Clamp(cy - shiftY, minY + viewH / 2, GRID_ROWS * T - viewH / 2);
      cam.pan(tx, ty, 300, 'Sine.easeInOut', true);
      cam.zoomTo(targetZoom, 300, 'Sine.easeInOut', true);
      return;
    }
    if (!this.beforeCinema) {
      this.getUp();
      this.beforeCinema = this.localPos;
      // up to 3 cushions of the theater sofa side-by-side
      const sortedIds = [this.selfId, ...this.remotes.map((p) => p.peerId)].sort();
      const seatIdx = Math.max(0, Math.min(2, sortedIds.indexOf(this.selfId)));
      const seatXs = [2.8, 4.3, 5.8];
      this.localPos = { x: seatXs[seatIdx], y: 6.3 };
      this.localAction = 'sit';
      this.face = 'up';
      this.syncPlayerPosition();
      this.report();
      this.lastRoom = 'theater';
      this.callbacks?.onRoomChange('theater');
    }
    cam.panEffect.reset();
    cam.zoomEffect.reset();
    this.buildCinema(width, height);
    cam.setZoom(1);
    cam.centerOn(5000 + width / 2, height / 2);
  }

  /** reopen the big view while something is still being shared */
  public watchCinema() {
    this.cinemaDismissed = false;
    this.fitCamera();
  }

  public closeCinema() {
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

    // up to 3 viewers seen from behind, seated side-by-side on one sofa
    const u = height * 0.01;
    const viewers = [this.localConfig, ...this.remotes.slice(0, 2).map((p) => p.config)];
    const offsets = viewers.length === 1 ? [0] : viewers.length === 2 ? [-9, 9] : [-14, 0, 14];
    viewers.forEach((cfg, i) => {
      const a = this.buildAvatarContainer(cfg ?? this.localConfig, i > 0);
      this.applyBodyTexture(a.list[0] as Phaser.GameObjects.Image, cfg ?? this.localConfig, 'sit', 'up', 0);
      this.avatarCopies.set(i ? this.remotes[i - 1].peerId : 'me', a);
      a.setScale(u * 0.25).setPosition(cx + offsets[i] * u, height - 8 * u);
      c.add(a);
    });
    const sofa = this.add.graphics();
    sofa.fillStyle(0x8e2a36).fillRoundedRect(cx - 28 * u, height - 11 * u, 56 * u, 12 * u, 2 * u);
    sofa.fillStyle(0xa93a46).fillRoundedRect(cx - 32 * u, height - 9 * u, 7 * u, 10 * u, 2 * u).fillRoundedRect(cx + 25 * u, height - 9 * u, 7 * u, 10 * u, 2 * u);
    sofa.lineStyle(2, 0x4a1219).lineBetween(cx - 9 * u, height - 11 * u, cx - 9 * u, height).lineBetween(cx + 9 * u, height - 11 * u, cx + 9 * u, height);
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
    return sizeOf(f);
  }

  private freeTileNear(p: GridPoint): GridPoint {
    const free = makeWalkable(this.furniture);
    for (let r = 1; r < 8; r++)
      for (let dx = -r; dx <= r; dx++)
        for (let dy = -r; dy <= r; dy++)
          if (free(Math.round(p.x) + dx, Math.round(p.y) + dy)) return { x: Math.round(p.x) + dx, y: Math.round(p.y) + dy };
    return { x: 22, y: 20 };
  }

  private isWalkable = (x: number, y: number): boolean =>
    this.inWalkableBounds(x, y) && makeWalkable(this.furniture)(x, y);

  private isPlayerWalkable = (x: number, y: number): boolean =>
    this.isWalkable(x, y)
    && !this.remotes.some((p) => Math.round(p.grid_x) === x && Math.round(p.grid_y) === y)
    && (Math.round(this.lucyPos.x) !== x || Math.round(this.lucyPos.y) !== y);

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
    if (this.textures.exists('house')) {
      if (!this.textures.exists('house_rooms_only')) {
        const srcImg = this.textures.get('house').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
        const cropped = buildCroppedHouseCanvas(srcImg);
        this.textures.addCanvas('house_rooms_only', cropped);
      }
      this.labelsLayer.add(
        this.add.image(HOUSE_BG.x, HOUSE_BG.y, 'house_rooms_only').setOrigin(0).setScale(HOUSE_BG.scaleX, HOUSE_BG.scaleY)
      );
      this.drawSkyAndOcean();
      return;
    }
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
      if (this.textures.exists('sprites')) {
        const floors: Record<RoomId, string> = {
          bathroom: 'floor_white', living: 'floor_wood', kitchen: 'floor_check',
          library: 'floor_brick', bedroom: 'floor_wood', theater: 'floor_carpet',
        };
        this.labelsLayer!.add(this.add.tileSprite(x0, y0, w, h, 'sprites', floors[id]).setOrigin(0));
        return;
      }
      const key = floorTile(this, id, a, b);
      for (let y = z.minY; y <= z.maxY; y++)
        for (let x = z.minX; x <= z.maxX; x++)
          this.labelsLayer!.add(this.add.image(x * T, y * T, key).setOrigin(0).setScale(2));
    });
    // wall decorations: purely visual, so they never block a path
    if (this.textures.exists('sprites')) {
      const hang = (name: string, tx: number, ty: number, scale: number) =>
        this.labelsLayer!.add(this.add.image(tx * T, ty * T, 'sprites', name).setOrigin(0.5, 0).setScale(scale));
      hang('string_lights', 14.5, 11, 0.7);
      hang('string_lights', 22.5, 11, 0.7);
      hang('hanging_plant', 2, 11, 0.45);
      hang('hanging_plant', 25.5, 1, 0.45);
      hang('string_lights', 14.5, 1, 0.6);
    }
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
  }

  // ─── Furniture ───────────────────────────────────────────────

  private renderFurniture() {
    this.furnitureContainers.forEach((c) => c.destroy(true));
    this.furnitureContainers.clear();
    this.bathFronts.forEach((front) => front.destroy());
    this.bathFronts.clear();
    this.bedFronts.forEach((front) => front.destroy());
    this.bedFronts.clear();
    this.furnitureBounds.clear();
    this.sofaBacks.forEach((g) => g.destroy());
    this.sofaBacks = [];

    let queuedExtra = false;
    for (const item of this.furniture) {
      const spec = getCustomSpriteSpec(item);
      if (this.textures.exists('house')) {
        // Never render or block with legacy furniture that has no custom sprite
        if (!spec) continue;
        if (spec.key === 'storage_bowls') {
          this.ensureUpgradedBowlsTexture();
        }
        if (!this.textures.exists(spec.key)) {
          if (this.isReady && this.queueLazyImage(spec.key, webp(spec.src))) queuedExtra = true;
          continue;
        }

        const p = this.gridToScreen(item.grid_x, item.grid_y);
        const [bw, bh] = this.size({ ...item, scale: 1, rotation: 0 });
        const BW = bw * T, BH = bh * T;
        const scaleMult = item.scale ?? 1;
        const depth = spec.depth ?? (item.item_type === 'rug' ? 3 : 10 + item.grid_y + bh);
        const container = this.add.container(p.x, p.y).setDepth(depth);

        const dirOverride = getDirectionalOverride(spec.key, item.rotation ?? 0);
        if (dirOverride && !this.textures.exists(dirOverride.texKey)) {
          const dirEntry = ALL_DIRECTIONAL_TEXTURES.find((d) => d.texKey === dirOverride.texKey);
          if (this.isReady && dirEntry && this.queueLazyImage(dirEntry.texKey, webp(dirEntry.src))) queuedExtra = true;
        }
        const activeTexKey =
          dirOverride && this.textures.exists(dirOverride.texKey) ? dirOverride.texKey : spec.key;
        const activeAngle = dirOverride && activeTexKey === dirOverride.texKey ? 0 : (item.rotation ?? 0);

        const tex = this.textures.get(activeTexKey).getSourceImage() as HTMLImageElement;
        let dispW: number;
        let dispH: number;
        if (spec.mode === 'stretch') {
          dispW = spec.drawW * scaleMult;
          dispH = spec.drawH * scaleMult;
        } else {
          // For directional side views (right/left), preserve natural height parity with front view
          const baseBoxW = activeTexKey !== spec.key ? Math.max(spec.drawW, spec.drawH) : spec.drawW;
          const baseBoxH = spec.drawH;
          const sc = Math.min(baseBoxW / tex.width, baseBoxH / tex.height) * scaleMult;
          dispW = tex.width * sc;
          dispH = tex.height * sc;
        }

        // Anchor the sprite at its visual center so rotation spins cleanly in place
        const anchorX = BW / 2 + (spec.offsetX ?? 0);
        const anchorBottomY = BH + (spec.offsetY ?? 0);
        const centerX = anchorX;
        const centerY = anchorBottomY - dispH / 2;

        const art = this.add
          .image(centerX, centerY, activeTexKey)
          .setOrigin(0.5, 0.5)
          .setDisplaySize(dispW, dispH)
          .setAngle(activeAngle)
          .setFlipX(Boolean(spec.flipX) !== Boolean(item.flipX))
          .setName('art');
        container.add(art);
        if (['fridge', 'stove', 'sink'].includes(item.item_type)) {
          container.add(this.add.graphics().setName('kitchen-fx'));
        }
        if (item.item_type === 'fireplace') {
          container.add(this.add.graphics().setName('fire-fx'));
        }
        if (item.item_type === 'bathtub') {
          const cropY = Math.round(tex.height * (furnitureSurfaceBottom(item, 'interior') ?? 0.53));
          const front = this.add.image(p.x + centerX, p.y + centerY, activeTexKey)
            .setOrigin(0.5).setDisplaySize(dispW, dispH).setAngle(activeAngle)
            .setFlipX(Boolean(spec.flipX) !== Boolean(item.flipX))
            .setCrop(0, cropY, tex.width, tex.height - cropY)
            .setDepth(depth + 0.5).setVisible(false);
          this.bathFronts.set(item.id, front);
        } else if (item.item_type === 'bed') {
          const cropFrac = bedBlanketCropFraction(item, activeTexKey !== spec.key);
          if (cropFrac !== undefined) {
            const cropY = Math.round(tex.height * cropFrac);
            const front = this.add.image(p.x + centerX, p.y + centerY, activeTexKey)
              .setOrigin(0.5).setDisplaySize(dispW, dispH).setAngle(activeAngle)
              .setFlipX(Boolean(spec.flipX) !== Boolean(item.flipX))
              .setCrop(0, cropY, tex.width, tex.height - cropY)
              .setDepth(depth + 0.5).setVisible(false);
            this.bedFronts.set(item.id, front);
          }
        }

        // Compute tight axis-aligned hitbox matching the rendered (possibly rotated) sprite
        const rad = Phaser.Math.DegToRad(activeAngle);
        const hitW = Math.abs(dispW * Math.cos(rad)) + Math.abs(dispH * Math.sin(rad));
        const hitH = Math.abs(dispW * Math.sin(rad)) + Math.abs(dispH * Math.cos(rad));
        const hitX = centerX - hitW / 2;
        const hitY = centerY - hitH / 2;
        this.furnitureBounds.set(item.id, { x: hitX, y: hitY, w: hitW, h: hitH });

        container.setInteractive(new Phaser.Geom.Rectangle(hitX, hitY, hitW, hitH), Phaser.Geom.Rectangle.Contains);
        container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
          if (this.isHudEvent(pointer) || this.dragItemId || this.resizingItemId) return;
          pointer.event?.stopPropagation?.();
          if (this.buildMode) {
            this.selectBuildItem(item.id);
          } else {
            this.callbacks?.onSelectFurniture(item, pointer.x, pointer.y);
          }
        });
        if (this.buildMode) this.enableDrag(container, item);
        this.furnitureContainers.set(item.id, container);
        continue;
      }
      if (item.item_type === 'cinema_screen') {
        const p = this.gridToScreen(item.grid_x, item.grid_y);
        const hit = this.add.container(p.x, p.y).setDepth(6);
        hit.setInteractive(new Phaser.Geom.Rectangle(0, 0, 7 * T, 3 * T), Phaser.Geom.Rectangle.Contains);
        hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
          if (this.isHudEvent(pointer)) return;
          this.callbacks?.onSelectFurniture(item, pointer.x, pointer.y);
        });
        this.furnitureContainers.set(item.id, hit);
        continue;
      }

      const c = this.drawFurnitureItem(item);
      this.furnitureContainers.set(item.id, c);
      if (item.item_type === 'sofa' && screenFor(item, this.furniture)) this.drawSofaBack(item);
    }

    this.layoutTheaterScreen();
    this.drawSelectionOverlay();
    if (queuedExtra && !this.load.isLoading()) {
      this.load.once('complete', () => this.scheduleTextureRefresh());
      this.load.start();
    }
  }

  /** a sofa turned to the screen: its backrest covers the legs of whoever sits there */
  private drawSofaBack(item: FurnitureItem) {
    const p = this.gridToScreen(item.grid_x, item.grid_y);
    const [w, h] = this.size(item);
    const W = w * T, H = h * T;
    const theater = item.room === 'theater';
    if (this.textures.exists('house')) {
      // Skip cropping empty house.png until sofa sprites are added
      return;
    }
    if (this.textures.exists('sprites')) {
      (this.furnitureContainers.get(item.id)?.getByName('art') as Phaser.GameObjects.Image | null)?.setVisible(false);
      const back = this.add.image(p.x + W / 2, p.y + H + 2, 'sprites', theater ? 'sofa_red_back' : 'sofa_pink_back');
      this.sofaBacks.push(back.setOrigin(0.5, 1).setDisplaySize(W, H - 16).setDepth(41));
      return;
    }
    const main = theater ? 0x8e2a36 : 0xc9818a;
    const arm = theater ? 0xa93a46 : 0xb06a75;
    const g = this.add.graphics().setPosition(p.x, p.y).setDepth(41);
    const r = (x: number, y: number, rw: number, rh: number, col: number) => {
      g.fillStyle(0x2e1a12).fillRect(x, y, rw, rh);
      g.fillStyle(col).fillRect(x + 2, y + 2, rw - 4, rh - 4);
      g.fillStyle(0xffffff, 0.2).fillRect(x + 2, y + 2, rw - 4, 2);
    };
    r(8, 28, W - 16, H - 32, main);
    r(0, 18, 14, H - 20, arm);
    r(W - 14, 18, 14, H - 20, arm);
    r(W / 2 - 2, 30, 4, H - 36, arm);
    r(6, H - 5, 8, 7, 0x6b4128);
    r(W - 14, H - 5, 8, 7, 0x6b4128);
    this.sofaBacks.push(g);
  }

  /** which picture replaces the drawn shape; undefined keeps the drawing */
  private spriteFor(item: FurnitureItem): string | undefined {
    if (!this.textures.exists('sprites')) return undefined;
    const type: string = item.item_type;
    const theater = item.room === 'theater';
    const renamed: Record<string, string> = {
      sofa: theater ? 'sofa_red' : 'sofa_pink',
      bookshelf_classics: 'bookshelf',
      reading_chair: 'armchair_leather',
      theater_seat: 'armchair',
      side_table: 'lamp_table',
      island: 'counter',
      stool: 'ottoman',
      bench: 'ottoman',
      desk: 'tea_table',
      rack: 'shelf',
      rug: item.room === ('bathroom' as string) ? 'bathmat' : 'rug',
    };
    if (type === 'console') renamed.console = item.id.includes('gramophone') ? 'gramophone' : item.id.includes('radio') ? 'radio' : 'walnut_console';
    const name = renamed[type] ?? type;
    // every other bookshelf and painting gets the second design
    const odd = (item.grid_x + item.grid_y) % 2 === 1;
    if (odd && name === 'bookshelf') return 'leafy_shelf';
    if (odd && name === 'painting') return 'night_painting';
    return name in SPRITE_ATLAS ? name : undefined;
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
        if (screenFor(item, this.furniture)) {
          // seat and front of the arms; the backrest is drawn over the sitters
          r(0, 8, W, H - 12, item.room === 'theater' ? 0x6e1f2a : 0xb06a75);
          r(12, 12, W / 2 - 14, 24, item.room === 'theater' ? 0xa22c36 : 0xd6919a);
          r(W / 2 + 2, 12, W / 2 - 14, 24, item.room === 'theater' ? 0xa22c36 : 0xd6919a);
          break;
        }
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
      if (this.isHudEvent(pointer) || this.dragItemId) return;
      pointer.event?.stopPropagation?.();
      if (!this.buildMode) {
        this.callbacks?.onSelectFurniture(item, pointer.x, pointer.y);
      }
    });

    const name = this.spriteFor(item);
    if (name) {
      g.clear();
      const [, , sw, sh] = SPRITE_ATLAS[name];
      const art = this.add.image(W / 2, H, 'sprites', name).setOrigin(0.5, 1).setName('art');
      // rugs fill their tiles; everything else keeps its shape and may stand a little taller
      if (type === 'rug') art.setDisplaySize(W, H);
      else art.setScale(Math.min(W / sw, (H + T * 1.2) / sh));
      c.add(art);
    }

    if (this.buildMode) this.enableDrag(c, item);

    return c;
  }

  private snapCoord(tileVal: number): number {
    if (this.snapMode === 'grid') return Math.round(tileVal);
    if (this.snapMode === 'fine') return Math.round(tileVal * 4) / 4; // 8px sub-grid
    return Math.round(tileVal * 32) / 32; // 1px free precision
  }

  private drawGridOverlay() {
    if (!this.gridOverlay) {
      this.gridOverlay = this.add.graphics().setDepth(2.5);
    }
    const g = this.gridOverlay.clear();
    if (!this.buildMode || !this.showGrid) return;

    const totalW = (GRID_COLS + 6) * T;
    const totalH = (GRID_ROWS + 1) * T;
    g.lineStyle(1, 0xfbbf24, 0.14);
    for (let x = 0; x <= totalW; x += T) {
      g.lineBetween(x, 0, x, totalH);
    }
    for (let y = 0; y <= totalH; y += T) {
      g.lineBetween(0, y, totalW, y);
    }
    if (this.snapMode === 'fine') {
      g.lineStyle(0.5, 0xfbbf24, 0.05);
      for (let x = 0; x <= totalW; x += T / 2) {
        if (x % T !== 0) g.lineBetween(x, 0, x, totalH);
      }
      for (let y = 0; y <= totalH; y += T / 2) {
        if (y % T !== 0) g.lineBetween(0, y, totalW, y);
      }
    }
  }

  private drawSelectionOverlay() {
    if (!this.selectionGfx) {
      this.selectionGfx = this.add.graphics().setDepth(95);
    }
    const g = this.selectionGfx.clear();

    if (this.resizeHandle) {
      this.resizeHandle.destroy();
      this.resizeHandle = undefined;
    }

    if (!this.buildMode || !this.selectedBuildId) return;
    const item = this.furniture.find((f) => f.id === this.selectedBuildId);
    const container = item ? this.furnitureContainers.get(item.id) : undefined;
    if (!item || !container) return;

    const bounds = this.furnitureBounds.get(item.id);
    const bx = container.x + (bounds ? bounds.x : 0);
    const by = container.y + (bounds ? bounds.y : 0);
    const bw = bounds ? bounds.w : this.size(item)[0] * T;
    const bh = bounds ? bounds.h : this.size(item)[1] * T;

    g.fillStyle(0xf59e0b, 0.08).fillRect(bx - 3, by - 3, bw + 6, bh + 6);
    g.lineStyle(2, 0xfbbf24, 0.95).strokeRect(bx - 3, by - 3, bw + 6, bh + 6);

    // Interactive bottom-right corner resize handle
    const handle = this.add
      .circle(bx + bw + 3, by + bh + 3, 7, 0xf59e0b, 1)
      .setStrokeStyle(2, 0x1e1b18, 1)
      .setDepth(96)
      .setInteractive({ useHandCursor: true });
    this.input.setDraggable(handle);

    const startScale = item.scale ?? 1;
    const startDist = Math.max(16, Math.hypot(bw, bh));
    const cx = bx + bw / 2;
    const cy = by + bh / 2;

    handle.on('dragstart', (pointer: Phaser.Input.Pointer) => {
      pointer.event?.stopPropagation?.();
      this.resizingItemId = item.id;
    });

    handle.on('drag', (pointer: Phaser.Input.Pointer) => {
      const curDist = Math.max(12, Math.hypot(pointer.worldX - cx, pointer.worldY - cy) * 2);
      const nextScale = Phaser.Math.Clamp(Math.round((startScale * (curDist / startDist)) * 20) / 20, 0.35, 2.5);
      const updated: FurnitureItem = { ...item, scale: nextScale };
      this.furniture = this.furniture.map((f) => (f.id === item.id ? updated : f));
      const art = container.getByName('art') as Phaser.GameObjects.Image | null;
      const spec = getCustomSpriteSpec(item);
      if (art && spec) {
        const dirOverride = getDirectionalOverride(spec.key, item.rotation ?? 0);
        const activeTexKey =
          dirOverride && this.textures.exists(dirOverride.texKey) ? dirOverride.texKey : spec.key;
        const activeAngle = dirOverride && activeTexKey === dirOverride.texKey ? 0 : (item.rotation ?? 0);
        const tex = this.textures.get(activeTexKey).getSourceImage() as HTMLImageElement;
        let dw: number;
        let dh: number;
        if (spec.mode === 'stretch') {
          dw = spec.drawW * nextScale;
          dh = spec.drawH * nextScale;
        } else {
          const baseBoxW = activeTexKey !== spec.key ? Math.max(spec.drawW, spec.drawH) : spec.drawW;
          const sc = Math.min(baseBoxW / tex.width, spec.drawH / tex.height) * nextScale;
          dw = tex.width * sc;
          dh = tex.height * sc;
        }
        art.setDisplaySize(dw, dh);
        const rad = Phaser.Math.DegToRad(activeAngle);
        const nw = Math.abs(dw * Math.cos(rad)) + Math.abs(dh * Math.sin(rad));
        const nh = Math.abs(dw * Math.sin(rad)) + Math.abs(dh * Math.cos(rad));
        const nx = container.x + art.x - nw / 2;
        const ny = container.y + art.y - nh / 2;
        g.clear();
        g.fillStyle(0xf59e0b, 0.08).fillRect(nx - 3, ny - 3, nw + 6, nh + 6);
        g.lineStyle(2, 0xfbbf24, 0.95).strokeRect(nx - 3, ny - 3, nw + 6, nh + 6);
        handle.setPosition(nx + nw + 3, ny + nh + 3);
      }
      this.callbacks?.onBuildSelect?.(updated);
    });

    handle.on('dragend', () => {
      const latest = this.furniture.find((f) => f.id === item.id);
      this.resizingItemId = null;
      if (latest) {
        this.invalidateLucyLayout((item.scale ?? 1) !== (latest.scale ?? 1)
          && (this.lucyTargetId === item.id || this.lucyRestingOn === item.id));
        this.callbacks?.onFurnitureMoved(latest);
        this.callbacks?.onBuildSelect?.(latest);
      }
      this.renderFurniture();
    });

    this.resizeHandle = handle;
  }

  /** Build-mode drag — free/fine/grid snapping anywhere on the house canvas */
  private enableDrag(container: Phaser.GameObjects.Container, item: FurnitureItem) {
    this.input.setDraggable(container);
    container.setData('itemId', item.id);

    container.on('dragstart', () => {
      if (this.resizingItemId) return;
      this.dragItemId = item.id;
      this.selectBuildItem(item.id);
      container.setAlpha(0.82);
    });

    container.on('drag', (_pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
      if (this.resizingItemId) return;
      const gx = Phaser.Math.Clamp(this.snapCoord((dragX - this.originX) / T), -1, GRID_COLS + 6);
      const gy = Phaser.Math.Clamp(this.snapCoord((dragY - this.originY) / T), -1, GRID_ROWS + 1);
      container.x = this.originX + gx * T;
      container.y = this.originY + gy * T;
      this.drawSelectionOverlay();
    });

    container.on('dragend', () => {
      if (this.resizingItemId) return;
      const gx = Phaser.Math.Clamp(this.snapCoord((container.x - this.originX) / T), -1, GRID_COLS + 6);
      const gy = Phaser.Math.Clamp(this.snapCoord((container.y - this.originY) / T), -1, GRID_ROWS + 1);
      const room = this.detectRoom(Math.round(gx), Math.round(gy));
      const updated: FurnitureItem = {
        ...item,
        grid_x: gx,
        grid_y: gy,
        room,
      };
      this.furniture = this.furniture.map((f) => (f.id === item.id ? updated : f));
      this.invalidateLucyLayout((gx !== item.grid_x || gy !== item.grid_y)
        && (this.lucyTargetId === item.id || this.lucyRestingOn === item.id));
      this.dragItemId = null;
      this.callbacks?.onFurnitureMoved(updated);
      this.callbacks?.onBuildSelect?.(updated);
      this.renderFurniture();
    });
  }

  private canPlace(_item: FurnitureItem, x: number, y: number): boolean {
    return x >= -1 && x <= GRID_COLS + 6 && y >= -1 && y <= GRID_ROWS + 1;
  }

  // ─── Player ──────────────────────────────────────────────────

  private createLocalPlayer() {
    this.playerContainer = this.buildAvatarContainer(this.localConfig, false);
    this.playerContainer.setData('emotion', this.emotion);
    this.syncPlayerPosition();
  }

  private buildAvatarContainer(cfg: AvatarConfig, isRemote: boolean): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0);
    const body = this.add.image(0, 10, sprite(this, cfg)).setOrigin(0.5, 1).setScale(AVATAR_FALLBACK_SCALE);
    c.add(body);
    c.setData('cfg', cfg);

    const name = this.add
      .text(0, 14, isRemote ? cfg.name : cfg.name, {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: isRemote ? '#d8c8ff' : '#fff3d6',
        backgroundColor: '#2d160bcc',
        stroke: '#1b0d06',
        strokeThickness: 1,
        padding: { x: 4, y: 1 },
      })
      .setOrigin(0.5, 0);
    c.add(name);
    c.setDepth(50);
    return c;
  }

  private syncPlayerPosition() {
    if (!this.playerContainer) return;
    this.pose(this.playerContainer, this.localAction, this.localPos.x, this.localPos.y, this.face);
  }

  private stepPlayerAlongPath(delta: number) {
    if (!this.localPath.length) return;
    this.moveTimer += delta;
    if (this.moveTimer < this.pace()) return;
    this.moveTimer = 0;

    const next = this.localPath.shift()!;
    if (!makeWalkable(this.furniture)(next.x, next.y)
      || this.remotes.some((p) => Math.round(p.grid_x) === next.x && Math.round(p.grid_y) === next.y)
      || (Math.round(this.lucyPos.x) === next.x && Math.round(this.lucyPos.y) === next.y)) {
      this.cancelGoal();
      this.localAction = 'idle';
      this.syncPlayerPosition();
      this.report();
      this.say('The path is blocked');
      return;
    }
    this.face = toward(this.localPos, next);
    this.localPos = next;
    this.localAction = this.localPath.length || this.goal ? 'walk' : 'idle';
    this.syncPlayerPosition();
    this.report();

    this.enter(this.localPos.x, this.localPos.y);
    // wait for the last step to be drawn before sitting down
    if (!this.localPath.length && this.goal) {
      const then = this.goal;
      this.time.delayedCall(this.stepMs, () => this.goal === then && this.finishWalk());
    }
  }

  private handleWasd(delta: number) {
    this.wasdCooldown -= delta;
    if (this.wasdCooldown > 0) return;
    // pressing an arrow cancels a walk to furniture, Lucy or the partner
    const k0 = this.keys;
    const arrows = k0 && !this.typing() && (k0.up.isDown || k0.down.isDown || k0.left.isDown || k0.right.isDown);
    if (this.goal && (this.pad.x || this.pad.y || arrows)) this.cancelGoal();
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
    this.getUp();

    const nx = this.localPos.x + dx;
    const ny = this.localPos.y + dy;
    const nextDir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy < 0 ? 'up' : 'down';
    this.face = nextDir;
    if (!this.isPlayerWalkable(nx, ny)) {
      this.syncPlayerPosition();
      return;
    }

    this.localPos = { x: nx, y: ny };
    this.localAction = 'walk';
    this.syncPlayerPosition();
    this.report();
    this.wasdCooldown = this.pace();

    this.enter(nx, ny);
  }

  // ─── Lucy (cat AI) ───────────────────────────────────────────

  private createLucy() {
    this.lucyContainer = this.add.container(0, 0);
    this.lucyBody = this.add.graphics();
    this.lucyArt = undefined;
    this.lucyContainer.add(this.lucyBody);
    const tag = this.add
      .text(0, 12, 'Lucy', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#f7dfa0',
        backgroundColor: '#2d160bcc',
        stroke: '#1b0d06',
        strokeThickness: 1,
        padding: { x: 3, y: 1 },
      })
      .setOrigin(0.5, 0);
    this.lucyContainer.add(tag);
    this.syncLucyPosition();
    this.drawLucyPose();
  }

  private syncLucyPosition(immediate = false) {
    if (!this.lucyContainer) return;
    let x = (this.lucyPos.x + 0.5) * T;
    let y = (this.lucyPos.y + 0.5) * T;
    let depth = 11.05 + this.lucyPos.y;
    const item = this.furniture.find((f) => f.id === this.lucyRestingOn);
    const container = item && this.furnitureContainers.get(item.id);
    const art = container?.getByName('art') as Phaser.GameObjects.Image | null | undefined;
    if (item && container && art) {
      const artwork = this.artworkGeometry(container, art);
      const mattress = item.item_type === 'bed' ? artworkSurfaceBounds(item, artwork, 'mattress') : undefined;
      const surface = mattress
        ? { x: mattress.x + mattress.width / 2, y: mattress.y + mattress.height / 2 }
        : seatSurfacePosition(item, artwork, 0, 1, seatFacing(item));
      x = surface.x;
      y = surface.y;
      depth = container.depth + 0.2;
    } else if (this.lucyPose === 'rubbing' && this.lucySocialTarget) {
      x += Math.sign(this.lucySocialTarget.x - this.lucyPos.x) * 7;
      y += Math.sign(this.lucySocialTarget.y - this.lucyPos.y) * 7;
    }
    this.lucyContainer.setDepth(depth);
    const dist = Phaser.Math.Distance.Between(this.lucyContainer.x, this.lucyContainer.y, x, y);
    if (immediate || this.lucyRestingOn || dist > T * 2.5 || dist < 1) {
      this.lucyTween?.stop();
      this.lucyTween = undefined;
      this.lucyContainer.setPosition(x, y);
      return;
    }
    this.lucyTween?.stop();
    const duration = this.lucyPose === 'running' ? 115 : Math.max(120, this.lucyStepMs - 10);
    this.lucyTween = this.tweens.add({
      targets: this.lucyContainer,
      x,
      y,
      duration,
      ease: 'Linear',
    });
  }

  private drawLucyPose() {
    if (!this.lucyBody) return;
    this.lucyBody.clear();
    if (this.textures.exists('lucy_animated')) {
      this.lucyArt ??= this.add.image(0, 12, 'lucy_animated').setOrigin(0.5, 1);
      if (!this.lucyArt.parentContainer) this.lucyContainer?.addAt(this.lucyArt, 1);
      const bob = this.lucyPose === 'eating' ? Math.sin(this.lucyAnimT / 180) * 2 : 0;
      const rub = this.lucyPose === 'rubbing' ? Math.sin(this.lucyAnimT / 220) * 3 : 0;
      this.lucyArt.setTexture('lucy_animated', lucyFrame(this.lucyPose, this.lucyAnimT))
        .setFlipX(this.lucyFacing < 0).setScale(0.32).setPosition(rub, 12 + bob);
      return;
    }
    if (!this.textures.exists('sprites')) return;
    const moving = this.lucyPath.length > 0;
    const asleep = this.lucyPose === 'sleeping';
    const name = asleep ? 'cat_sleep'
      : moving ? (this.lucyFacing > 0 ? 'cat_right' : 'cat_left')
      : this.lucyPose === 'purring' ? 'cat_love' : 'cat_sit';
    this.lucyArt ??= this.add.image(0, 12, 'sprites', name).setOrigin(0.5, 1);
    if (!this.lucyArt.parentContainer) this.lucyContainer?.addAt(this.lucyArt, 1);
    const step = moving ? Math.floor(this.lucyAnimT / 150) % 2 : 0;
    const breath = asleep ? Math.sin(this.lucyAnimT / 600) * 0.015 : 0;
    this.lucyArt.setFrame(name).setScale(0.28, 0.28 + breath).setY(12 - step);
  }

  private lucyPeople(): GridPoint[] {
    return [this.here(), ...this.remotes.map((p) => ({ x: p.grid_x, y: p.grid_y }))]
      .map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
  }

  private routeLucy(candidates: GridPoint[], arrival: LucyPose, targetId?: string, socialTarget?: GridPoint, run = false): boolean {
    const path = lucyRoute(this.lucyPos, candidates, makeWalkable(this.furniture), this.lucyPeople());
    if (!path) return false;
    this.lucyRestingOn = undefined;
    this.lucyTargetId = targetId;
    this.lucySocialTarget = socialTarget;
    this.lucyArrivalPose = arrival;
    this.lucyPath = path;
    this.lucyMoveTimer = 0;
    this.lucyTimer = 0;
    if (path.length) this.lucyPose = run ? 'running' : 'walking';
    else this.finishLucyRoute();
    this.syncLucyPosition();
    this.shareLucy();
    return true;
  }

  private routeLucyToPerson(person: GridPoint, arrival: LucyPose): boolean {
    const p = { x: Math.round(person.x), y: Math.round(person.y) };
    return this.routeLucy([
      { x: p.x - 1, y: p.y }, { x: p.x + 1, y: p.y },
      { x: p.x, y: p.y - 1 }, { x: p.x, y: p.y + 1 },
    ], arrival, undefined, p);
  }

  private finishLucyRoute() {
    this.lucyPose = this.lucyArrivalPose;
    this.lucyTimer = 0;
    const item = this.furniture.find((f) => f.id === this.lucyTargetId);
    // Face toward social target or furniture (e.g., food bowl / cat tree) accurately on arrival
    if (this.lucySocialTarget && this.lucySocialTarget.x !== this.lucyPos.x) {
      this.lucyFacing = this.lucySocialTarget.x > this.lucyPos.x ? 1 : -1;
    } else if (item) {
      const centerX = item.grid_x + (item.w ?? 1) / 2;
      if (Math.abs(centerX - (this.lucyPos.x + 0.5)) > 0.2) {
        this.lucyFacing = centerX > this.lucyPos.x + 0.5 ? 1 : -1;
      }
    }
    if (item && this.lucyPose === 'sleeping' && ['sofa', 'bed', 'cat_bed'].includes(item.item_type)) {
      this.lucyRestingOn = item.id;
    }
    if (this.lucyPose === 'eating' && (!item || !this.bowlFull)) this.lucyPose = 'sitting';
    this.petState = { ...this.petState, grid_x: this.lucyPos.x, grid_y: this.lucyPos.y };
    this.syncLucyPosition(Boolean(this.lucyRestingOn));
  }

  private updateLucyAI(delta: number) {
    this.lucyAnimT += delta;
    this.lucyTimer += delta;
    if (!this.lucyLeader) return;
    if (this.lucyPath.length || this.time.now < this.lucyHeld) return;
    if (this.lucyPose === 'eating') {
      if (this.lucyTimer < 5000) return;
      this.bowlStart = undefined;
      this.bowlFull = false;
      this.bowlId = undefined;
      this.bowlGfx?.clear();
      this.lucyPose = 'sitting';
      this.lucyTargetId = undefined;
      this.lucyTimer = 0;
      this.shareLucy();
      return;
    }
    const duration = this.lucyPose === 'sleeping' ? 14000 : this.lucyPose === 'purring' ? 3000 : 5000;
    if (this.lucyTimer < duration) return;
    this.lucyTimer = 0;

    if (this.bowlFull) {
      const bowl = this.furniture.find((f) => f.id === this.bowlId && f.item_type === 'bowls');
      if (bowl && this.routeLucy(lucyFurnitureApproaches(bowl), 'eating', bowl.id)) return;
    }
    const activity = chooseLucyActivity(Math.random());
    if (activity === 'wander' || activity === 'explore' || activity === 'run') {
      const zones = Object.values(ROOM_ZONES);
      const zone = Phaser.Utils.Array.GetRandom(zones);
      for (let i = 0; i < 12; i++) {
        const destination = activity === 'wander'
          ? { x: this.lucyPos.x + Phaser.Math.Between(-5, 5), y: this.lucyPos.y + Phaser.Math.Between(-5, 5) }
          : { x: Phaser.Math.Between(zone.minX, zone.maxX), y: Phaser.Math.Between(zone.minY, zone.maxY) };
        if (this.routeLucy([destination], 'sitting', undefined, undefined, activity === 'run')) return;
      }
    } else if (activity === 'rest' || activity === 'play') {
      const types = activity === 'rest' ? ['sofa', 'bed', 'cat_bed'] : ['cat_tree', 'cat_bed'];
      const occupied = [this.spotId, ...this.remotes.map((p) => p.spot ?? '')].map((s) => s.split(/[#@]/)[0]);
      const choices = Phaser.Utils.Array.Shuffle(this.furniture.filter((f) =>
        types.includes(f.item_type) && (activity !== 'rest' || !occupied.includes(f.id))));
      for (const item of choices) {
        if (this.routeLucy(lucyFurnitureApproaches(item), activity === 'rest' ? 'sleeping' : 'playing', item.id)) return;
      }
    } else if (activity === 'approach' || activity === 'rub') {
      const person = Phaser.Utils.Array.GetRandom(this.lucyPeople());
      if (this.routeLucyToPerson(person, activity === 'rub' ? 'rubbing' : 'sitting')) return;
    }
    this.lucyRestingOn = undefined;
    this.lucyTargetId = undefined;
    this.lucySocialTarget = undefined;
    this.lucyPose = activity === 'sleep' ? 'sleeping'
      : activity === 'stretch' ? 'stretching'
      : activity === 'groom' ? 'grooming'
      : activity === 'play' ? 'playing' : 'sitting';
    this.syncLucyPosition();
    this.shareLucy();
  }

  private stepLucyAlongPath(delta: number) {
    if (!this.lucyPath.length) return;
    this.lucyMoveTimer += delta;
    if (this.lucyMoveTimer < (this.lucyPose === 'running' ? 120 : this.lucyStepMs)) return;
    this.lucyMoveTimer = 0;

    const next = this.lucyPath.shift()!;
    if (!makeWalkable(this.furniture)(next.x, next.y)
      || this.lucyPeople().some((p) => p.x === next.x && p.y === next.y)) {
      // Smoothly re-route around the person instead of abruptly freezing!
      const targetItem = this.furniture.find((f) => f.id === this.lucyTargetId);
      const rerouted = targetItem
        ? this.routeLucy(lucyFurnitureApproaches(targetItem), this.lucyArrivalPose, targetItem.id, this.lucySocialTarget, this.lucyPose === 'running')
        : this.lucySocialTarget
          ? this.routeLucyToPerson(this.lucySocialTarget, this.lucyArrivalPose)
          : false;
      if (!rerouted) {
        this.lucyPath = [];
        this.lucyPose = 'sitting';
        this.lucyTargetId = undefined;
        this.lucyTimer = 0;
        this.shareLucy();
      }
      return;
    }
    if (next.x !== this.lucyPos.x) this.lucyFacing = next.x > this.lucyPos.x ? 1 : -1;
    this.lucyPos = next;
    this.syncLucyPosition();

    if (!this.lucyPath.length) {
      this.finishLucyRoute();
      this.shareLucy();
    }
  }
}
