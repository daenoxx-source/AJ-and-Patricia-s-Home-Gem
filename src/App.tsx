import React, { useEffect, useMemo, useRef, useState } from 'react';
import type Phaser from 'phaser';
import {
  BookOpen,
  Copy,
  Film,
  FlipHorizontal,
  Grid3X3,
  Hammer,
  Package,
  RotateCcw,
  RotateCw,
  Save,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { DailyPanel } from './components/DailyPanel';
import { createDaily, DailyState, mark, mergeDaily, meters, Slot } from './utils/daily';
import {
  AvatarConfig,
  BookProgress,
  Dir,
  Emotion,
  EmotionState,
  FurnitureItem,
  PetState,
  PlayerAction,
  PlayerPresenceState,
  PlayerProgress,
  PlayerStats,
  RoomId,
} from './types/game';
import { CLASSIC_BOOK_QUOTES, DEFAULT_FURNITURE, ROOM_ZONES } from './data/defaultHouse';
import { STORAGE_CATALOG, StorageSpriteEntry } from './data/storageSprites';
import type { Context, HouseScene, SnapMode } from './game/HouseScene';
import { ACTIVITIES, COUPLE, isDeckSeat, isMusicPlayer } from './game/interactions';
import { currentEmotion, isEmotion, MOOD_LABELS, MOODS } from './game/personality';
import { ActionPanel } from './components/ActionPanel';
import { BookReader, Rect } from './components/BookReader';
import {
  createTableGamesSession,
  TableGamePlayer,
  TableGamesModal,
  TableGamesSession,
} from './components/TableGamesModal';
import { WardrobeModal } from './components/WardrobeModal';
import { TelescopeView } from './components/TelescopeView';
import { whoFromConfig } from './game/avatarRenderer';
import { useViewSettings, ViewSettings } from './components/ViewSettings';
import { Lobby } from './components/Lobby';
import { HeaderWallClock } from './components/HeaderWallClock';
import { DEFAULT_SPOTIFY_URL, SpotifyPlayer } from './components/SpotifyPlayer';
import { MediaState, TheaterCallControls } from './components/TheaterCallControls';
import { isSupabaseConfigured, supabase } from './lib/supabaseClient';
import { getWorldTimeState } from './utils/worldClocks';
import {
  acceptCloudProgress,
  createDefaultProgress,
  getSessionPlayerCode,
  hasPendingProgress,
  homeChannelName,
  loadLocalProgress,
  loadProgress,
  normalizePlayerCode,
  ProgressSyncResult,
  saveLocalProgress,
  syncPendingProgress,
} from './utils/playerProgress';
import { playMeowSound, playPurrSound } from './utils/soundEffects';

const MAX_PLAYERS = 3;
const COUPLE_ONLY_ROOM = 'CODE-2P';

function isAjOrPatriciaName(name: string | undefined): boolean {
  const normalized = name?.trim().toLowerCase();
  return normalized === 'aj' || normalized === 'patricia';
}

function describeCloudError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    const code = 'code' in error && typeof error.code === 'string' ? ` (${error.code})` : '';
    return `${error.message}${code}`;
  }
  return String(error);
}

export default function App() {
  const [inHouse, setInHouse] = useState(false);
  const [showWardrobe, setShowWardrobe] = useState(false);
  const [telescopeOrigin, setTelescopeOrigin] = useState<{ x: number; y: number } | null>(null);
  const [roomCode, setRoomCode] = useState('COZY-2P');
  const [avatar, setAvatar] = useState<AvatarConfig>(() => {
    const base: AvatarConfig = {
      name: 'Guest',
      skinTone: '#efc596',
      hairColor: '#363430',
      shirtColor: '#edc9a8',
      jacketColor: '#736848',
      pantsColor: '#303a4a',
      shoeColor: '#70452e',
    };
    try {
      return { ...base, ...JSON.parse(localStorage.getItem('cozy-avatar') ?? '{}') };
    } catch {
      return base;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('cozy-avatar', JSON.stringify(avatar));
    } catch {
      /* storage unavailable: the character just isn't remembered */
    }
  }, [avatar]);

  const [playerCode, setPlayerCode] = useState<string>(() => getSessionPlayerCode());
  const [initialProgress] = useState(() => createDefaultProgress(playerCode, DEFAULT_SPOTIFY_URL));
  const [furniture, setFurniture] = useState<FurnitureItem[]>(() => initialProgress.furniture);
  const [readyPlayerCode, setReadyPlayerCode] = useState(() => playerCode);
  const loadedHomeRef = useRef('');
  const progressLoadRequestRef = useRef(0);
  const autoLoadTimerRef = useRef<number | undefined>(undefined);
  const autoSaveTimerRef = useRef<number | undefined>(undefined);
  const progressStatusTimerRef = useRef<number | undefined>(undefined);
  const unchangedFallbackRef = useRef<string | null>(null);
  const lastSavedFingerprintRef = useRef<string | null>(null);
  const syncResultRef = useRef<(code: string, result: ProgressSyncResult, notify: boolean) => void>(() => undefined);
  const retrySyncRef = useRef<() => void>(() => undefined);
  const readyPlayerCodeRef = useRef(readyPlayerCode);
  readyPlayerCodeRef.current = readyPlayerCode;
  const [progressStatus, setProgressStatus] = useState('');
  const [stats, setStats] = useState<PlayerStats>(() => initialProgress.stats);
  const savedPosRef = useRef<{ x: number; y: number; face: Dir } | undefined>(undefined);
  const [spotifyOpen, setSpotifyOpen] = useState(false);
  const [spotifyMinimized, setSpotifyMinimized] = useState(false);
  const [spotifyUrl, setSpotifyUrl] = useState<string>(DEFAULT_SPOTIFY_URL);

  const [daily, setDaily] = useState<DailyState>(createDaily);
  const [showDaily, setShowDaily] = useState(() => window.innerWidth > 700);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hudTop, setHudTop] = useState(72);
  const [hudBottom, setHudBottom] = useState(128);
  const headerRef = useRef<HTMLElement | null>(null);
  const bottomToolbarRef = useRef<HTMLDivElement | null>(null);
  const dailyRef = useRef(daily);
  dailyRef.current = daily;
  // a task waiting for the character to start its action
  const pendingTaskRef = useRef<{ action: string; day: number; slot: Slot } | null>(null);
  const markTaskRef = useRef<(day: number, slot: Slot, value: string | null) => void>(() => undefined);

  const [petState, setPetState] = useState<PetState>(() => initialProgress.petState);

  const [view, setView] = useViewSettings();
  useEffect(() => {
    if (!inHouse || !headerRef.current || !bottomToolbarRef.current) return;
    const header = headerRef.current;
    const toolbar = bottomToolbarRef.current;
    const measure = () => {
      setHudTop(Math.ceil(header.getBoundingClientRect().bottom + 8));
      setHudBottom(Math.max(72, Math.ceil(window.innerHeight - toolbar.getBoundingClientRect().top + 8)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    observer.observe(toolbar);
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [inHouse, view.ui]);
  const [buildMode, setBuildMode] = useState(false);
  const [selectedBuildItem, setSelectedBuildItem] = useState<FurnitureItem | null>(null);
  const [snapMode, setSnapMode] = useState<SnapMode>('fine');
  const [showGrid, setShowGrid] = useState(true);
  const [showStorage, setShowStorage] = useState(false);
  const [storageSearch, setStorageSearch] = useState('');
  const [storageMode, setStorageMode] = useState<'add' | 'swap'>('add');
  const [currentRoom, setCurrentRoom] = useState<RoomId>('living');
  const [chatInput, setChatInput] = useState('');
  const [showChat, setShowChat] = useState(true);
  const [showTheater, setShowTheater] = useState(false);
  const [cinemaOpen, setCinemaOpen] = useState(false);
  const [theater, setTheater] = useState<'local' | 'remote' | null>(null);
  const [askedToJoin, setAskedToJoin] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [gameLoadError, setGameLoadError] = useState(false);
  const [gameLoadAttempt, setGameLoadAttempt] = useState(0);
  const [partnerMedia, setPartnerMedia] = useState<(MediaState & { peerId: string }) | null>(null);
  const mediaRef = useRef<MediaState>({ joined: false, screen: false, cam: false });
  const [inCall, setInCall] = useState(false);
  const [callControlsVisible, setCallControlsVisible] = useState(false);
  const [gait, setGait] = useState('walk');
  const [selectedMood, setSelectedMood] = useState<Emotion | 'auto'>(() => {
    try {
      const saved = localStorage.getItem('cozy-selected-mood');
      return saved === 'auto' || (saved && isEmotion(saved)) ? saved : 'happy';
    } catch {
      return 'happy';
    }
  });
  const [showReactions, setShowReactions] = useState(false);
  const [bookQuoteIndex, setBookQuoteIndex] = useState<number | null>(null);
  const [bookOpen, setBookOpen] = useState(false);
  const [bookBounds, setBookBounds] = useState<Rect | null>(null);
  const [bookProgress, setBookProgress] = useState<BookProgress>(() => initialProgress.bookProgress);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [tableGamesSession, setTableGamesSession] = useState<TableGamesSession | null>(null);
  const [context, setContext] = useState<Context>({ near: [], room: [], busy: false, partner: false });
  const [remotePlayers, setRemotePlayers] = useState<PlayerPresenceState[]>([]);

  const myPeerId = useMemo(() => `cozy-${Math.random().toString(36).slice(2, 9)}`, []);
  const phaserContainerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<HouseScene | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const tableGamesSessionRef = useRef<TableGamesSession | null>(null);
  tableGamesSessionRef.current = tableGamesSession;
  const gamesOpenRef = useRef(gamesOpen);
  gamesOpenRef.current = gamesOpen;
  const openTableGamesRef = useRef<() => void>(() => undefined);
  const incomingGamePending = useRef(false);
  const sceneReadyRef = useRef(false);
  const joinIncomingGameRef = useRef<() => void>(() => undefined);
  const latestRef = useRef({
    avatar, petState, currentRoom, furniture, gait, snapMode, showGrid,
    remotePlayers, spotifyOpen, spotifyUrl,
  });
  latestRef.current = {
    avatar, petState, currentRoom, furniture, gait, snapMode, showGrid,
    remotePlayers, spotifyOpen, spotifyUrl,
  };

  const theaterStreamRef = useRef<MediaStream | null>(null);
  const theaterSource = useRef<'local' | 'remote' | null>(null);
  const inHouseRef = useRef(inHouse);
  inHouseRef.current = inHouse;
  const subscribedRef = useRef(false);

  // Presence says WHO is in the house (sent once; Supabase allows only 5 per 30s).
  // Broadcast says WHERE everyone is (sent on every step).
  const selfRef = useRef<{
    grid_x: number;
    grid_y: number;
    action: PlayerAction;
    emotion?: EmotionState;
    gait: string;
    carry: string;
    face: Dir;
    spot: string;
    destination_x?: number;
    destination_y?: number;
    interaction_phase?: 'moving' | 'arriving' | 'active' | 'cancelled';
  }>({ grid_x: 22, grid_y: 20, action: 'idle', gait: 'walk', carry: '', face: 'down', spot: '' });
  const rosterRef = useRef<PlayerPresenceState[]>([]);
  const livesRef = useRef(new Map<string, typeof selfRef.current>());
  const [retry, setRetry] = useState(0);
  const [offline, setOffline] = useState(false);

  const enterPresence = () => {
    void channelRef.current?.track({
      peerId: myPeerId,
      config: latestRef.current.avatar,
      room: latestRef.current.currentRoom,
      ...selfRef.current,
      joinedAt: Date.now(),
    });
  };

  const sendState = () => {
    if (!subscribedRef.current || !inHouseRef.current) return;
    void channelRef.current?.send({
      type: 'broadcast',
      event: 'state',
      payload: { peerId: myPeerId, ...selfRef.current, media: mediaRef.current },
    });
  };

  const sendMedia = () => {
    if (!subscribedRef.current) return;
    void channelRef.current?.send({ type: 'broadcast', event: 'media', payload: { peerId: myPeerId, ...mediaRef.current } });
  };

  const showPlayers = () => {
    const list = rosterRef.current.map((p) => ({ ...p, ...livesRef.current.get(p.peerId) }));
    setRemotePlayers(list);
    sceneRef.current?.updateRemotePlayers(list.slice(0, MAX_PLAYERS - 1));
  };

  const isCoupleOnlyRoom = roomCode.trim().toUpperCase() === COUPLE_ONLY_ROOM;
  const canUseGamesAndCalls = !isCoupleOnlyRoom || isAjOrPatriciaName(avatar.name);
  const canUseGamesAndCallsRef = useRef(canUseGamesAndCalls);
  canUseGamesAndCallsRef.current = canUseGamesAndCalls;

  useEffect(() => {
    if (!canUseGamesAndCalls) {
      gamesOpenRef.current = false;
      setGamesOpen(false);
      setInCall(false);
    }
  }, [canUseGamesAndCalls]);

  const remotePeerIds = useMemo(
    () =>
      remotePlayers
        .filter((player) => !isCoupleOnlyRoom || isAjOrPatriciaName(player.config.name))
        .slice()
        .sort(
          (a, b) =>
            Number(!isAjOrPatriciaName(a.config.name)) - Number(!isAjOrPatriciaName(b.config.name)) ||
            a.peerId.localeCompare(b.peerId)
        )
        .map((player) => player.peerId)
        .filter(Boolean),
    [remotePlayers, isCoupleOnlyRoom]
  );

  const currentGamePlayers = (): TableGamePlayer[] =>
    [
      { id: myPeerId, name: latestRef.current.avatar.name || 'Player' },
      ...rosterRef.current.map((player) => ({ id: player.peerId, name: player.config.name || 'Player' })),
    ]
      .filter((player, index, players) => players.findIndex((candidate) => candidate.id === player.id) === index)
      .filter((player) => !isCoupleOnlyRoom || isAjOrPatriciaName(player.name))
      .sort(
        (a, b) =>
          Number(!isAjOrPatriciaName(a.name)) - Number(!isAjOrPatriciaName(b.name)) ||
          a.id.localeCompare(b.id)
      )
      .slice(0, MAX_PLAYERS);

  const sessionForCurrentPlayers = (session: TableGamesSession): TableGamesSession => {
    const participants = currentGamePlayers();
    return {
      ...session,
      participants,
      games: {
        ...session.games,
        ttt: { ...session.games.ttt, vsBot: participants.length > 1 ? false : session.games.ttt.vsBot },
        snakes: { ...session.games.snakes, vsBot: participants.length > 1 ? false : session.games.snakes.vsBot },
      },
    };
  };

  const updateTableGamesSession = (session: TableGamesSession) => {
    if (!canUseGamesAndCalls) return;
    tableGamesSessionRef.current = session;
    setTableGamesSession(session);
    void channelRef.current?.send({
      type: 'broadcast',
      event: 'table_games_state',
      payload: { peerId: myPeerId, session },
    });
  };

  const openTableGames = () => {
    if (!canUseGamesAndCalls) return;
    const currentPlayers = currentGamePlayers();
    const existing = tableGamesSessionRef.current;
    const session = existing
      ? sessionForCurrentPlayers(existing)
      : createTableGamesSession(currentPlayers);
    tableGamesSessionRef.current = session;
    setTableGamesSession(session);
    gamesOpenRef.current = true;
    setGamesOpen(true);
    void channelRef.current?.send({
      type: 'broadcast',
      event: 'table_games_open',
      payload: { peerId: myPeerId, session },
    });
  };
  openTableGamesRef.current = openTableGames;
  joinIncomingGameRef.current = () => {
    const scene = sceneRef.current;
    if (!incomingGamePending.current || !sceneReadyRef.current || !scene) return;
    const accepted = scene.doAction('game', undefined, () => {
      incomingGamePending.current = false;
      if (!inHouseRef.current || !canUseGamesAndCallsRef.current || !tableGamesSessionRef.current) return;
      gamesOpenRef.current = true;
      setGamesOpen(true);
    }, () => { incomingGamePending.current = false; });
    if (!accepted) incomingGamePending.current = false;
  };

  const activeHomeCode = readyPlayerCode === normalizePlayerCode(playerCode) ? readyPlayerCode : '';

  // Supabase presence and house updates are scoped to both the room and home.
  useEffect(() => {
    if (!isSupabaseConfigured || !activeHomeCode) return;

    let retryTimer = 0;
    const channel = supabase.channel(homeChannelName(roomCode, activeHomeCode), {
      config: { presence: { key: myPeerId } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        if (channelRef.current !== channel) return;
        const state = channel.presenceState();
        const others: (PlayerPresenceState & { joinedAt?: number })[] = [];
        Object.entries(state).forEach(([key, metas]) => {
          if (key === myPeerId) return;
          const latest = (metas as unknown as PlayerPresenceState[]).slice(-1)[0];
          if (latest) others.push(latest);
        });
        others.sort((a, b) => (b.joinedAt ?? 0) - (a.joinedAt ?? 0)); // newest first
        rosterRef.current = others;
        showPlayers();
        sendState(); // tell a newcomer where we are
        sendMedia();
        void channel.send({ type: 'broadcast', event: 'daily', payload: { daily: dailyRef.current } });
        if (canUseGamesAndCalls && gamesOpenRef.current && tableGamesSessionRef.current) {
          const session = sessionForCurrentPlayers(tableGamesSessionRef.current);
          tableGamesSessionRef.current = session;
          setTableGamesSession(session);
          void channel.send({
            type: 'broadcast',
            event: 'table_games_open',
            payload: { peerId: myPeerId, session },
          });
        }
      })
      .on('broadcast', { event: 'state' }, ({ payload }) => {
        if (channelRef.current !== channel || !payload?.peerId || payload.peerId === myPeerId) return;
        const {
          peerId,
          grid_x,
          grid_y,
          action,
          gait,
          carry,
          face,
          spot,
          destination_x,
          destination_y,
          interaction_phase,
          emotion,
        } = payload;
        livesRef.current.set(peerId, {
          grid_x,
          grid_y,
          action,
          gait,
          carry,
          face,
          spot,
          destination_x,
          destination_y,
          interaction_phase,
          emotion,
        });
        // repeated with every heartbeat, in case a call update was lost
        if (payload.media) {
          const { joined, screen, cam } = payload.media as MediaState;
          setPartnerMedia((m) =>
            m && m.peerId === peerId && m.joined === joined && m.screen === screen && m.cam === cam
              ? m
              : { peerId, joined, screen, cam }
          );
        }
        showPlayers();
      })
      .on('broadcast', { event: 'table_games_open' }, ({ payload }) => {
        if (channelRef.current !== channel || !canUseGamesAndCalls || payload?.peerId === myPeerId || !payload?.session) return;
        const session = payload.session as TableGamesSession;
        tableGamesSessionRef.current = session;
        setTableGamesSession(session);
        if (!gamesOpenRef.current && !incomingGamePending.current) {
          incomingGamePending.current = true;
          joinIncomingGameRef.current();
        }
      })
      .on('broadcast', { event: 'table_games_state' }, ({ payload }) => {
        if (channelRef.current !== channel || !canUseGamesAndCalls || payload?.peerId === myPeerId || !payload?.session) return;
        const session = payload.session as TableGamesSession;
        tableGamesSessionRef.current = session;
        setTableGamesSession(session);
      })
      .on('broadcast', { event: 'daily' }, ({ payload }) => {
        if (channelRef.current === channel && payload?.daily) {
          setDaily((mine) => mergeDaily(mine, payload.daily as DailyState));
        }
      })
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        if (channelRef.current === channel && payload?.peerId !== myPeerId && payload?.text) {
          sceneRef.current?.setBubble(payload.text, payload.peerId);
        }
      })
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        if (channelRef.current === channel && payload?.peerId !== myPeerId && payload?.emoji) {
          sceneRef.current?.reaction(payload.emoji, payload.peerId);
        }
      })
      .on('broadcast', { event: 'furniture' }, ({ payload }) => {
        if (channelRef.current === channel && payload?.item) {
          const incoming = payload.item as FurnitureItem;
          setFurniture((prev) =>
            prev.some((f) => f.id === incoming.id)
              ? prev.map((f) => (f.id === incoming.id ? incoming : f))
              : [...prev, incoming]
          );
        }
      })
      .on('broadcast', { event: 'furniture_delete' }, ({ payload }) => {
        if (channelRef.current === channel && payload?.id) {
          setFurniture((prev) => prev.filter((f) => f.id !== payload.id));
        }
      })
      .on('broadcast', { event: 'furniture_reset' }, () => {
        if (channelRef.current !== channel) return;
        setFurniture(DEFAULT_FURNITURE.map((f) => ({ ...f })));
      })
      .on('broadcast', { event: 'move' }, ({ payload }) => {
        if (channelRef.current === channel && payload?.kind) sceneRef.current?.emote(payload.kind, payload.peerId);
      })
      .on('broadcast', { event: 'act' }, ({ payload }) => {
        if (channelRef.current === channel && payload?.kind && payload.to === myPeerId) sceneRef.current?.joinCouple(payload.kind, payload.side);
      })
      .on('broadcast', { event: 'lucy' }, ({ payload }) => {
        if (channelRef.current === channel && payload?.lucy) sceneRef.current?.applyLucy(payload.lucy);
      })
  .on('broadcast', { event: 'media' }, ({ payload }) => {
  if (channelRef.current !== channel || !payload?.peerId || payload.peerId === myPeerId) return;

  if (!rosterRef.current.some((p) => p.peerId === payload.peerId)) {
    return;
  }

  const { peerId, joined, screen, cam } = payload;

  setPartnerMedia({
    peerId,
    joined: !!joined,
    screen: !!screen,
    cam: !!cam,
  });
})
      .on('broadcast', { event: 'pet' }, ({ payload }) => {
        if (channelRef.current === channel && payload?.pet) {
          setPetState(payload.pet);
          sceneRef.current?.setPetState(payload.pet);
          sceneRef.current?.showLucyLove();
        }
      })
      .subscribe((status) => {
        if (channelRef.current !== channel) return;
        subscribedRef.current = status === 'SUBSCRIBED';
        setOffline(status !== 'SUBSCRIBED');
        if (status === 'SUBSCRIBED') {
          if (inHouseRef.current) enterPresence();
        } else {
          window.clearTimeout(retryTimer);
          retryTimer = window.setTimeout(() => setRetry((n) => n + 1), 4000);
        }
      });

    // resend our position now and then in case a message was lost
    const heartbeat = window.setInterval(sendState, 2000);

    channelRef.current = channel;
    return () => {
      window.clearTimeout(retryTimer);
      window.clearInterval(heartbeat);
      subscribedRef.current = false;
      channelRef.current = null;
      rosterRef.current = [];
      setRemotePlayers([]);
      void supabase.removeChannel(channel);
    };
  }, [roomCode, activeHomeCode, myPeerId, retry]);

  // Join the player list on entering the house, leave it on returning to the lobby
  useEffect(() => {
    if (!inHouse) selfRef.current = { grid_x: 22, grid_y: 20, action: 'idle', gait, carry: '', face: 'down', spot: '' };
    if (!subscribedRef.current) return;
    if (inHouse) enterPresence();
    else void channelRef.current?.untrack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inHouse]);

  // Download the house while still in the lobby, so entering is quicker.
  useEffect(() => {
    if (inHouse) return;
    const timer = window.setTimeout(() => {
      const ignore = () => undefined; // a failed head start is retried on entry
      void import('phaser').catch(ignore);
      void import('./game/HouseScene').catch(ignore);
      void import('./data/houseAssets').then(async ({ houseAssetUrls }) => {
        const queue = houseAssetUrls();
        const next = async () => {
          for (let url = queue.pop(); url; url = queue.pop()) {
            await fetch(url).then((response) => response.blob()).catch(ignore);
          }
        };
        await Promise.all([next(), next(), next(), next()]);
      }, ignore);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [inHouse]);

  // Phaser boot
  useEffect(() => {
    if (!inHouse || !phaserContainerRef.current) return;

    let cancelled = false;
    let game: Phaser.Game | undefined;
    let clockInterval: number | undefined;
    let viewportObserver: ResizeObserver | undefined;
    setGameLoadError(false);

    const boot = async () => {
      const [{ default: Phaser }, { HouseScene }, { createGameConfig }] = await Promise.all([
        import('phaser'),
        import('./game/HouseScene'),
        import('./game/phaserConfig'),
      ]);
      if (cancelled || !phaserContainerRef.current) return;
      const scene = new HouseScene();
      sceneRef.current = scene;

      const config = createGameConfig('phaser-house-root', [scene]);
      game = new Phaser.Game(config);
      gameRef.current = game;
      viewportObserver = new ResizeObserver(([entry]) => {
        const width = Math.floor(entry.contentRect.width);
        const height = Math.floor(entry.contentRect.height);
        if (game && width > 0 && height > 0 &&
            (game.scale.width !== width || game.scale.height !== height)) {
          game.scale.setParentSize(width, height);
        }
      });
      viewportObserver.observe(phaserContainerRef.current);

      scene.setCallbacks({
        onSelectFurniture: (item) => {
          if (item.item_type === 'wardrobe') {
            scene.doAction('dress', item.id);
            return;
          }
          if (item.item_type === 'telescope') {
            scene.doAction('stargaze', item.id);
            return;
          }
          if (isDeckSeat(item)) {
            scene.doAction('sit', item.id);
            return;
          }
          if (isMusicPlayer(item)) {
            setSpotifyOpen(true);
            setSpotifyMinimized(false);
            scene.doAction('listen', item.id);
            void channelRef.current?.send({
              type: 'broadcast',
              event: 'spotify',
              payload: { url: latestRef.current.spotifyUrl, open: true },
            });
            return;
          }
          if (item.item_type === 'coffee_table' && item.room === 'living') {
            if (canUseGamesAndCallsRef.current) {
              scene.doAction('game', item.id, () => openTableGamesRef.current());
            }
            return;
          }
          if (item.item_type === 'bookshelf_classics') {
            if (item.room === 'library') {
              scene.doAction('read', item.id);
            } else {
              setBookQuoteIndex((prev) => ((prev ?? -1) + 1) % CLASSIC_BOOK_QUOTES.length);
            }
            return;
          }
          if (item.item_type === 'cinema_screen') {
            setShowTheater(true);
            window.dispatchEvent(new Event('theater-share'));
            return;
          }
        },
        onBookOpen: (open, bounds) => {
          setBookOpen(open);
          setBookBounds(open ? bounds : null);
        },
        onBuildSelect: (item) => setSelectedBuildItem(item),
        onWardrobe: () => setShowWardrobe(true),
        onTelescope: (open, origin) => setTelescopeOrigin(open ? origin ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 } : null),
        onReady: () => {
          if (cancelled) return;
          sceneReadyRef.current = true;
          setSceneReady(true);
          if (savedPosRef.current) {
            scene.setInitialPosition(
              savedPosRef.current.x,
              savedPosRef.current.y,
              savedPosRef.current.face
            );
          }
          scene.setSpotifyPlaying(latestRef.current.spotifyOpen);
          joinIncomingGameRef.current();
        },
        onContext: setContext,
        onCinema: (open) => {
          setCinemaOpen(open);
          if (!open) return;
          // fold the controls away so they don't sit over the picture
          setShowTheater(false);
          (document.activeElement as HTMLElement | null)?.blur();
        },
        onCouple: (kind, side) => {
          const to = rosterRef.current[0]?.peerId;
          void channelRef.current?.send({ type: 'broadcast', event: 'act', payload: { kind, side, to } });
        },
        onAutonomousEmote: (kind) => {
          void channelRef.current?.send({ type: 'broadcast', event: 'move', payload: { kind, peerId: myPeerId } });
        },
        onLucy: (lucy) => void channelRef.current?.send({ type: 'broadcast', event: 'lucy', payload: { lucy } }),
        onJump: () => move('jump'),
        onPetLucy: () => {
          playPurrSound();
          playMeowSound();
          setStats((s) => ({ ...s, timesPetted: s.timesPetted + 1 }));
          const updated: PetState = {
            ...latestRef.current.petState,
            mood: 'purring',
            last_petted_at: new Date().toISOString(),
          };
          setPetState(updated);
          scene.setPetState(updated);
          channelRef.current?.send({
            type: 'broadcast',
            event: 'pet',
            payload: { pet: updated },
          });
        },
        onMovePlayer: (gx, gy, action, face, spot, destination, interactionPhase, emotion) => {
          selfRef.current = {
            ...selfRef.current,
            grid_x: gx,
            grid_y: gy,
            action,
            emotion,
            face,
            spot,
            destination_x: destination?.x,
            destination_y: destination?.y,
            interaction_phase: interactionPhase,
          };
          sendState();
          const pending = pendingTaskRef.current;
          if (pending && action === pending.action) {
            pendingTaskRef.current = null;
            markTaskRef.current(pending.day, pending.slot, 'done');
          }
        },
        onCarry: (carry) => {
          selfRef.current = { ...selfRef.current, carry };
          sendState();
        },
        onFurnitureMoved: (updatedItem) => {
          setFurniture((prev) =>
            prev.some((f) => f.id === updatedItem.id)
              ? prev.map((f) => (f.id === updatedItem.id ? updatedItem : f))
              : [...prev, updatedItem]
          );
          channelRef.current?.send({
            type: 'broadcast',
            event: 'furniture',
            payload: { item: updatedItem },
          });
        },
        onRoomChange: (room) => setCurrentRoom(room),
      });

      scene.setSelfId(myPeerId);
      scene.setAvatarConfig(latestRef.current.avatar);
      scene.setGait(latestRef.current.gait);
      scene.setFurniture(latestRef.current.furniture);
      scene.setPetState(latestRef.current.petState);
      scene.setSnapMode(latestRef.current.snapMode);
      scene.setShowGrid(latestRef.current.showGrid);
      scene.updateRemotePlayers(latestRef.current.remotePlayers.slice(0, MAX_PLAYERS - 1));
      scene.setDaytime(getWorldTimeState().isDaytime);
      if (theaterStreamRef.current) {
        scene.setTheaterStream(theaterStreamRef.current);
      }

      clockInterval = window.setInterval(() => {
        scene.setDaytime(getWorldTimeState().isDaytime);
      }, 30000);
    };

    void boot().catch((error: unknown) => {
      if (cancelled) return;
      console.error('Unable to load the house.', error);
      window.clearInterval(clockInterval);
      viewportObserver?.disconnect();
      game?.destroy(true);
      game = undefined;
      gameRef.current = null;
      sceneRef.current = null;
      sceneReadyRef.current = false;
      setSceneReady(false);
      setGameLoadError(true);
    });

    return () => {
      cancelled = true;
      window.clearInterval(clockInterval);
      viewportObserver?.disconnect();
      game?.destroy(true);
      sceneReadyRef.current = false;
      incomingGamePending.current = false;
      setSceneReady(false);
      setCinemaOpen(false);
      gameRef.current = null;
      sceneRef.current = null;
    };
    // Only boot once per enter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inHouse, gameLoadAttempt]);

  useEffect(() => {
    sceneRef.current?.setFurniture(furniture);
  }, [furniture]);

  useEffect(() => {
    sceneRef.current?.setView(view.zoom, view.lighting);
  }, [view, sceneReady]);

  useEffect(() => {
    sceneRef.current?.setBuildMode(buildMode);
  }, [buildMode]);

  useEffect(() => {
    sceneRef.current?.setSnapMode(snapMode);
  }, [snapMode]);

  useEffect(() => {
    sceneRef.current?.setShowGrid(showGrid);
  }, [showGrid]);

  useEffect(() => {
    sceneRef.current?.setAvatarConfig(avatar);
  }, [avatar]);

  // let the partner see new clothes
  useEffect(() => {
    if (inHouse && subscribedRef.current) enterPresence();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatar.wardrobe]);

  useEffect(() => {
    if (sceneReady) sceneRef.current?.setMood(selectedMood === 'auto' ? undefined : selectedMood);
  }, [selectedMood, sceneReady]);

  useEffect(() => {
    try {
      localStorage.setItem('cozy-selected-mood', selectedMood);
    } catch {
      // Keep the mood active for the session even if storage is unavailable.
    }
  }, [selectedMood]);

  useEffect(() => {
    if (!showReactions) return;
    const closePicker = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('[data-reaction-picker]')) setShowReactions(false);
    };
    window.addEventListener('pointerdown', closePicker);
    return () => window.removeEventListener('pointerdown', closePicker);
  }, [showReactions]);

  useEffect(() => {
    sceneRef.current?.setAutonomyPaused(buildMode || showStorage || cinemaOpen || showTheater
      || bookOpen || gamesOpen || spotifyOpen || bookQuoteIndex !== null || (sceneReady && !askedToJoin && !inCall));
  }, [buildMode, showStorage, cinemaOpen, showTheater, bookOpen, gamesOpen, spotifyOpen, bookQuoteIndex, sceneReady, askedToJoin, inCall]);

  useEffect(() => {
    sceneRef.current?.setSpotifyPlaying(spotifyOpen);
  }, [spotifyOpen, sceneReady]);

  const buildProgressSnapshot = (): PlayerProgress => ({
    code: normalizePlayerCode(playerCode) || 'COZY',
    lastRoom: currentRoom,
    position: {
      x: Math.round(selfRef.current.grid_x),
      y: Math.round(selfRef.current.grid_y),
      face: selfRef.current.face,
    },
    gait,
    petState,
    furniture,
    spotifyUrl,
    bookProgress,
    daily,
    stats,
  });

  const progressFingerprint = (progress: PlayerProgress) => JSON.stringify({
    ...progress,
    stats: { ...progress.stats, lastSavedAt: '' },
  });

  const showProgressStatus = (message: string, duration?: number) => {
    window.clearTimeout(progressStatusTimerRef.current);
    setProgressStatus(message);
    if (duration) {
      progressStatusTimerRef.current = window.setTimeout(() => setProgressStatus(''), duration);
    }
  };

  const persistProgress = (progress: PlayerProgress) => {
    const saved = saveLocalProgress(progress, {
      onRemoteError: (error) => {
        console.warn('Cloud progress save failed; progress was saved locally.', error);
        if (readyPlayerCodeRef.current === progress.code) {
          showProgressStatus(`Cloud sync error: ${describeCloudError(error)}`);
        }
      },
      onRemoteSynced: (result) => syncResultRef.current(progress.code, result, true),
    });
    if (saved) {
      lastSavedFingerprintRef.current = progressFingerprint(progress);
      unchangedFallbackRef.current = lastSavedFingerprintRef.current;
      if (!isSupabaseConfigured) showProgressStatus('Saved on this device; cloud is not configured');
    }
    return saved;
  };

  syncResultRef.current = (code, result, notify) => {
    if (readyPlayerCodeRef.current !== code) return;
    if (result.status === 'synced') {
      if (result.daily) setDaily((current) => mergeDaily(current, result.daily));
      if (notify) showProgressStatus('Progress synced to cloud', 4000);
      return;
    }
    if (JSON.stringify(loadLocalProgress(code)) !== result.localVersion) return;
    const current = buildProgressSnapshot();
    if (progressFingerprint(current) !== lastSavedFingerprintRef.current) {
      if (!persistProgress(current)) showProgressStatus('Could not save progress on this device');
      return;
    }
    if (!acceptCloudProgress(result.progress, result.localVersion)) return;
    window.clearTimeout(autoSaveTimerRef.current);
    const home = result.progress;
    const defaults = createDefaultProgress(code, DEFAULT_SPOTIFY_URL);
    const merged = {
      ...current,
      lastRoom: inHouse ? current.lastRoom : home.lastRoom,
      position: inHouse ? current.position : home.position ?? defaults.position,
      gait: inHouse ? current.gait : home.gait ?? defaults.gait,
      petState: home.petState ?? defaults.petState,
      furniture: home.furniture ?? defaults.furniture,
      spotifyUrl: home.spotifyUrl ?? defaults.spotifyUrl,
      bookProgress: home.bookProgress ?? defaults.bookProgress,
      daily: mergeDaily(current.daily, home.daily),
      stats: home.stats,
    };
    if (!inHouse) {
      const position = home.position ?? { x: 22, y: 20, face: 'down' as Dir };
      merged.position = position;
      setCurrentRoom(home.lastRoom);
      setGait(home.gait ?? defaults.gait);
      savedPosRef.current = home.position;
      selfRef.current = { ...selfRef.current, grid_x: position.x, grid_y: position.y, face: position.face, gait: merged.gait ?? 'walk' };
    }
    setPetState(merged.petState);
    sceneRef.current?.setPetState(merged.petState);
    setFurniture(merged.furniture);
    setSpotifyUrl(merged.spotifyUrl);
    setBookProgress(merged.bookProgress);
    setStats(merged.stats);
    setDaily(merged.daily);
    setSelectedBuildItem(null);
    lastSavedFingerprintRef.current = progressFingerprint(merged);
    // if this device had ticks the cloud lacked, let auto-save upload the merged list
    unchangedFallbackRef.current = progressFingerprint({ ...merged, daily: home.daily });
    showProgressStatus('Loaded newer cloud progress', 4000);
  };

  retrySyncRef.current = () => {
    const code = readyPlayerCodeRef.current;
    if (!isSupabaseConfigured || !code || !loadLocalProgress(code)) return;
    const pending = hasPendingProgress(code);
    void syncPendingProgress(code).then(
      (result) => syncResultRef.current(code, result, pending),
      (error) => {
        console.warn('Cloud progress synchronization failed.', error);
        if (readyPlayerCodeRef.current === code) {
          showProgressStatus(`Cloud sync error: ${describeCloudError(error)}`);
        }
      },
    );
  };

  useEffect(() => {
    if (!readyPlayerCode || !isSupabaseConfigured) return;
    const retry = () => retrySyncRef.current();
    retry();
    const timer = window.setInterval(retry, 15000);
    window.addEventListener('online', retry);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', retry);
    };
  }, [readyPlayerCode]);

  // Keep the reader aligned with the library when reading there.
  useEffect(() => {
    if (!bookOpen) return;
    const sync = () => {
      setBookBounds(currentRoom === 'library' ? sceneRef.current?.getLibraryBookBounds() ?? null : null);
    };
    window.addEventListener('resize', sync);
    const id = window.setInterval(sync, 500);
    return () => {
      window.removeEventListener('resize', sync);
      window.clearInterval(id);
    };
  }, [bookOpen, currentRoom]);

  // Auto-save progress to the player's personal code whenever key progress changes
  useEffect(() => {
    const code = normalizePlayerCode(playerCode);
    if (!code || readyPlayerCode !== code) return;
    if (progressFingerprint(buildProgressSnapshot()) === unchangedFallbackRef.current) return;
    const timer = window.setTimeout(() => {
      autoSaveTimerRef.current = undefined;
      if (!persistProgress(buildProgressSnapshot())) showProgressStatus('Could not save progress on this device');
    }, 600);
    autoSaveTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (autoSaveTimerRef.current === timer) autoSaveTimerRef.current = undefined;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerCode, readyPlayerCode, currentRoom, gait, petState, furniture, spotifyUrl, bookProgress, daily, stats]);

  const handlePlayerCodeChange = (code: string) => {
    const snapshot = buildProgressSnapshot();
    const saveFailed = readyPlayerCode !== '' && normalizePlayerCode(code) !== readyPlayerCode
      && progressFingerprint(snapshot) !== unchangedFallbackRef.current && !persistProgress(snapshot);
    progressLoadRequestRef.current += 1;
    readyPlayerCodeRef.current = '';
    setReadyPlayerCode('');
    showProgressStatus(saveFailed ? 'Could not save the previous home' : '');
    setPlayerCode(code);
  };

  const handleSaveProgress = () => {
    const code = normalizePlayerCode(playerCode);
    if (!code) {
      showProgressStatus('Enter a code first');
      return;
    }
    if (readyPlayerCode !== code) {
      showProgressStatus('Load this code before saving');
      return;
    }
    const ok = persistProgress(buildProgressSnapshot());
    showProgressStatus(ok
      ? isSupabaseConfigured ? 'Saved on this device; syncing to cloud' : 'Saved on this device; cloud is not configured'
      : 'Save failed');
  };

  const handleLoadProgress = async (rawCode = playerCode) => {
    if (autoLoadTimerRef.current !== undefined) {
      window.clearTimeout(autoLoadTimerRef.current);
      autoLoadTimerRef.current = undefined;
    }
    const code = normalizePlayerCode(rawCode);
    if (!code) {
      showProgressStatus('Enter a code first');
      return;
    }
    const requestId = ++progressLoadRequestRef.current;
    readyPlayerCodeRef.current = '';
    setReadyPlayerCode('');
    showProgressStatus('Loading…');
    let loaded: PlayerProgress | null;
    let loadedLocally = false;
    let cloudLoadError = '';
    try {
      loaded = await loadProgress(code, (error) => {
        loadedLocally = true;
        cloudLoadError = describeCloudError(error);
      });
    } catch (error) {
      if (requestId === progressLoadRequestRef.current) {
        showProgressStatus(`Cloud load error: ${describeCloudError(error)}`);
      }
      return;
    }
    if (requestId !== progressLoadRequestRef.current) return;
    const defaults = createDefaultProgress(code, DEFAULT_SPOTIFY_URL);
    const home = loaded ?? defaults;
    const position = {
      x: Math.round(home.position?.x ?? 22),
      y: Math.round(home.position?.y ?? 20),
      face: home.position?.face ?? 'down',
    } satisfies NonNullable<PlayerProgress['position']>;
    unchangedFallbackRef.current = loaded ? progressFingerprint({
      code,
      lastRoom: home.lastRoom,
      position,
      gait: home.gait ?? defaults.gait,
      petState: home.petState ?? defaults.petState,
      furniture: home.furniture ?? defaults.furniture,
      spotifyUrl: home.spotifyUrl ?? defaults.spotifyUrl,
      bookProgress: home.bookProgress ?? defaults.bookProgress,
      daily: home.daily ?? createDaily(),
      stats: home.stats,
    }) : null;
    lastSavedFingerprintRef.current = unchangedFallbackRef.current;
    if (loadedHomeRef.current !== code) {
      gamesOpenRef.current = false;
      setGamesOpen(false);
      tableGamesSessionRef.current = null;
      setTableGamesSession(null);
      setPartnerMedia(null);
      livesRef.current.clear();
      loadedHomeRef.current = code;
    }
    setPlayerCode(code);
    setCurrentRoom(home.lastRoom);
    setGait(home.gait ?? defaults.gait);
    setPetState(home.petState ?? defaults.petState);
    setFurniture(home.furniture ?? defaults.furniture);
    setSpotifyUrl(home.spotifyUrl ?? defaults.spotifyUrl);
    setBookProgress(home.bookProgress ?? defaults.bookProgress);
    savedPosRef.current = home.position;
    selfRef.current = {
      ...selfRef.current,
      grid_x: home.position?.x ?? 22,
      grid_y: home.position?.y ?? 20,
      face: home.position?.face ?? 'down',
      gait: home.gait ?? defaults.gait,
    };
    setStats(home.stats);
    setDaily(home.daily ?? createDaily());
    setSelectedBuildItem(null);
    readyPlayerCodeRef.current = code;
    setReadyPlayerCode(code);
    showProgressStatus(loadedLocally
      ? `Loaded locally; cloud error: ${cloudLoadError}`
      : !isSupabaseConfigured ? 'Loaded on this device; cloud is not configured'
      : loaded ? `Loaded (${home.stats.timesPetted} pets, ${home.stats.timesFed} feeds)` : 'New home',
    loadedLocally || !isSupabaseConfigured ? undefined : 4000);
  };

  useEffect(() => {
    const code = normalizePlayerCode(playerCode);
    if (!code || readyPlayerCode === code) return;
    const timer = window.setTimeout(() => {
      autoLoadTimerRef.current = undefined;
      void handleLoadProgress(code);
    }, 700);
    autoLoadTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (autoLoadTimerRef.current === timer) autoLoadTimerRef.current = undefined;
    };
  }, [playerCode]);

  const commitFurnitureUpdate = (updated: FurnitureItem) => {
    setFurniture((prev) =>
      prev.some((f) => f.id === updated.id)
        ? prev.map((f) => (f.id === updated.id ? updated : f))
        : [...prev, updated]
    );
    setSelectedBuildItem(updated);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'furniture',
      payload: { item: updated },
    });
  };

  const duplicateSelected = () => {
    if (!selectedBuildItem) return;
    const copyId = `${selectedBuildItem.spriteKey ?? selectedBuildItem.id}_copy_${Date.now().toString(36)}`;
    const copy: FurnitureItem = {
      ...selectedBuildItem,
      id: copyId,
      spriteKey: selectedBuildItem.spriteKey ?? selectedBuildItem.id,
      grid_x: selectedBuildItem.grid_x + 0.5,
      grid_y: selectedBuildItem.grid_y + 0.5,
    };
    setFurniture((prev) => [...prev, copy]);
    setSelectedBuildItem(copy);
    window.setTimeout(() => sceneRef.current?.selectBuildItem(copyId), 20);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'furniture',
      payload: { item: copy },
    });
  };

  const deleteSelected = () => {
    if (!selectedBuildItem) return;
    const id = selectedBuildItem.id;
    setFurniture((prev) => prev.filter((f) => f.id !== id));
    setSelectedBuildItem(null);
    sceneRef.current?.selectBuildItem(null);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'furniture_delete',
      payload: { id },
    });
  };

  const resetLayout = () => {
    if (!window.confirm('Reset all furniture to the default layout?')) return;
    const defaults = DEFAULT_FURNITURE.map((f) => ({ ...f }));
    setFurniture(defaults);
    setSelectedBuildItem(null);
    sceneRef.current?.selectBuildItem(null);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'furniture_reset',
      payload: {},
    });
  };

  const placeFromStorage = (entry: StorageSpriteEntry) => {
    const spot = sceneRef.current?.getPlayerGrid() ?? { x: 16, y: 17, room: currentRoom };
    const id = `${entry.id}_${Date.now().toString(36)}`;
    const item: FurnitureItem = {
      id,
      room: spot.room,
      item_type: entry.item_type,
      spriteKey: entry.id,
      label: entry.label,
      grid_x: Math.round((spot.x + 1) * 4) / 4,
      grid_y: Math.round(spot.y * 4) / 4,
      rotation: 0,
      scale: 1,
      w: entry.w,
      h: entry.h,
    };
    setFurniture((prev) => [...prev, item]);
    setSelectedBuildItem(item);
    window.setTimeout(() => sceneRef.current?.selectBuildItem(id), 25);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'furniture',
      payload: { item },
    });
  };

  const swapWithStorage = (entry: StorageSpriteEntry) => {
    if (!selectedBuildItem) return;
    const updated: FurnitureItem = {
      ...selectedBuildItem,
      spriteKey: entry.id,
      item_type: entry.item_type,
      label: entry.label,
      w: entry.w,
      h: entry.h,
    };
    commitFurnitureUpdate(updated);
  };

  const handleTheaterStream = (stream: MediaStream | null, source: 'local' | 'remote') => {
    // only one source holds the screen; an old "stopped" must not clear the other one
    if (!stream && theaterSource.current && theaterSource.current !== source) return;
    if (!stream && !theaterSource.current) return;
    if (stream && theaterStreamRef.current === stream) return;
    theaterSource.current = stream ? source : null;
    theaterStreamRef.current = stream;
    setTheater(theaterSource.current);
    sceneRef.current?.setTheaterStream(stream);
  };

  const move = (kind: string) => {
    sceneRef.current?.emote(kind);
    void channelRef.current?.send({ type: 'broadcast', event: 'move', payload: { kind, peerId: myPeerId } });
  };

  const act = (kind: string, furnitureId?: string, onCancel?: () => void) => {
    const scene = sceneRef.current;
    if (!scene) { onCancel?.(); return; }
    if (kind === 'getup') scene.getUp();
    else if (kind === 'close_fridge') scene.closeFridge();
    else if (kind === 'pet') scene.petLucy();
    else if (kind === 'call_lucy') scene.callLucy();
    else if (kind === 'play_lucy') scene.playLucy();
    else if (kind === 'pick' || kind === 'put') scene.carryItem();
    else if (kind === 'map') scene.toggleMap();
    else if (kind === 'cupboard') {
      setBuildMode(true);
      setShowStorage(true);
    }
    else if (kind === 'feed') {
      const problem = scene.feedLucy();
      if (problem) scene.setBubble(problem);
      else setStats((s) => ({ ...s, timesFed: s.timesFed + 1 }));
    } else if (kind === 'listen') {
      setSpotifyOpen(true);
      setSpotifyMinimized(false);
      if (!scene.doAction('listen', furnitureId, undefined, onCancel)) onCancel?.();
      void channelRef.current?.send({
        type: 'broadcast',
        event: 'spotify',
        payload: { url: spotifyUrl, open: true },
      });
    } else if (kind === 'game') {
      if (!canUseGamesAndCalls) return;
      if (scene.doAction('game', furnitureId, () => openTableGamesRef.current())) {
        setStats((s) => ({ ...s, actionsDone: s.actionsDone + 1 }));
      }
    } else if (kind === 'gait') {
      const gaits = ['walk', 'run', 'sneak', 'tired'];
      const next = gaits[(gaits.indexOf(gait) + 1) % gaits.length];
      setGait(next);
      selfRef.current = { ...selfRef.current, gait: next };
      scene.setGait(next);
      sendState();
    } else if (kind === 'floor' || ACTIVITIES.some((a) => a[0] === kind) || COUPLE.includes(kind as PlayerAction)) {
      if (scene.doAction(kind as PlayerAction, furnitureId, undefined, onCancel)) {
        setStats((s) => ({ ...s, actionsDone: s.actionsDone + 1 }));
      } else onCancel?.();
    } else move(kind);
  };

  const who = whoFromConfig(avatar);

  const shareDaily = (next: DailyState) => {
    dailyRef.current = next;
    setDaily(next);
    void channelRef.current?.send({ type: 'broadcast', event: 'daily', payload: { daily: next } });
  };
  markTaskRef.current = (day, slot, value) => {
    if (pendingTaskRef.current?.day === day && pendingTaskRef.current.slot === slot) pendingTaskRef.current = null;
    shareDaily(mark(dailyRef.current, day, slot, who, value));
  };

  // Tasks without an entry show a speech bubble instead
  const TASK_ACTIONS: Record<string, string> = {
    SC01: 'tidy', SC02: 'dress', SC03: 'lie', SC04: 'write', SC05: 'tidy', SC06: 'cook', SC07: 'cook',
    SC08: 'water', SC09: 'cook', SC10: 'open_fridge', SC11: 'shower', SC12: 'wash_face', SC13: 'wash_face',
    SC14: 'wash', SC15: 'bathe', SC16: 'log', SC17: 'tidy', SC18: 'tidy', SC19: 'sweep', SC20: 'listen',
    SC21: 'sweep', SC22: 'watch', SC23: 'watch', SC24: 'popcorn', SC25: 'sit', SC26: 'water',
    SC27: 'stargaze', SC28: 'sit', SC29: 'dance', SC30: 'sit',
    CA01: 'eat', CA02: 'cook', CA03: 'watch', CA04: 'warm', CA05: 'dance', CA06: 'sit', CA07: 'lie',
    CA08: 'stargaze', CA09: 'hug', CA10: 'hold',
    K01: 'feed', K03: 'pet', K04: 'play_lucy', K06: 'call_lucy', K07: 'lie',
  };

  const goToTask = (id: string, day: number, slot: Slot) => {
    pendingTaskRef.current = null;
    if (id.startsWith('SM') || id.startsWith('CM')) return act('game');
    if (id.startsWith('SB') || id.startsWith('CB')) return act('read');
    const action = TASK_ACTIONS[id];
    if (!action) {
      sceneRef.current?.setBubble(id === 'K02' ? '💧 Fresh water for Lucy' : '🧹 Cleaning Lucy’s litter');
      return;
    }
    // Shared tasks and Lucy care are confirmed by hand; solo actions tick themselves off.
    const pending = slot === 'solo' ? { action, day, slot } : null;
    pendingTaskRef.current = pending;
    act(action, undefined, () => {
      if (pendingTaskRef.current === pending) pendingTaskRef.current = null;
    });
  };

  const hold = (dx: number, dy: number) => ({
    onPointerDown: () => sceneRef.current?.setPad(dx, dy),
    onPointerUp: () => sceneRef.current?.setPad(0, 0),
    onPointerLeave: () => sceneRef.current?.setPad(0, 0),
    onPointerCancel: () => sceneRef.current?.setPad(0, 0),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    sceneRef.current?.setBubble(text);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'chat',
      payload: { peerId: myPeerId, name: avatar.name, text },
    });
    setChatInput('');
  };

  if (!inHouse) {
    return (
      <Lobby
        avatar={avatar}
        onChangeAvatar={setAvatar}
        roomCode={roomCode}
        onChangeRoomCode={setRoomCode}
        playerCode={playerCode}
        onChangePlayerCode={handlePlayerCodeChange}
        onLoadProgress={() => void handleLoadProgress()}
        onSaveProgress={handleSaveProgress}
        progressStatus={progressStatus}
        homeReady={Boolean(activeHomeCode)}
        connectedPlayers={remotePlayers.length}
        onEnterHouse={() => { if (activeHomeCode) setInHouse(true); }}
      />
    );
  }

  const currentQuote =
    bookQuoteIndex !== null ? CLASSIC_BOOK_QUOTES[bookQuoteIndex] : null;
  const totals = meters(daily);
  const actionContext = canUseGamesAndCalls
    ? context
    : {
        ...context,
        near: context.near.filter((kind) => kind !== 'game'),
        room: context.room.filter((kind) => kind !== 'game'),
      };

  return (
    <div className={`relative w-screen h-[100dvh] overflow-hidden bg-[#1e1b18] ${!showDaily && !showReactions && !showStorage && !selectedBuildItem && !settingsOpen && !callControlsVisible && !spotifyOpen ? 'hud-left-closed' : ''}`}
      style={{ '--hud-top': `${hudTop}px`, '--hud-bottom': `${hudBottom}px` } as React.CSSProperties}>
      <div id="phaser-house-root" ref={phaserContainerRef} className="game-viewport" />

      <header ref={headerRef} className="hud-header absolute top-2 left-2 right-2 z-40 flex items-center justify-between gap-2">
        <div className="house-greeting pointer-events-auto hidden sm:flex items-center gap-2 bg-[#1e1b18]/85 border border-amber-400/30 rounded-2xl px-3.5 py-2 backdrop-blur-md">
          <span className="text-xs sm:text-sm font-bold text-amber-100">
            Welcome to our Cozy House - AJ &amp; Patricia&apos;s
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">
            {offline && isSupabaseConfigured ? 'Reconnecting…' : ROOM_ZONES[currentRoom].name}
          </span>
        </div>
        <div className="pointer-events-auto hidden lg:flex items-center gap-2 rounded-2xl border-2 border-[#4f2918] bg-gradient-to-b from-[#9a552f] to-[#633720] px-3 py-1.5 text-xs font-mono text-amber-50 shadow-[inset_0_0_0_2px_#c47b3e,0_3px_0_#24140e]">
          <span>METERS:</span>
          <span>AJ <span className="text-rose-300">♥ {totals.aj}</span></span>
          <span className="text-amber-200">|</span>
          <span>PATRICIA <span className="text-rose-300">♥ {totals.pat}</span></span>
          <span className="text-amber-200">|</span>
          <span>LUCY 🐱 <span className="text-amber-300">{totals.lucy}</span></span>
        </div>
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <HeaderWallClock />
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#4f2918] bg-gradient-to-b from-[#e7a13b] to-[#9a552f] text-xl shadow-[inset_0_0_0_2px_#c47b3e,0_3px_0_#24140e]" title="Sunny">
            ☀️
          </span>
          <button
            type="button"
            onClick={() => setShowDaily((open) => !open)}
            aria-expanded={showDaily}
            className="p-2.5 rounded-xl bg-[#1e1b18]/85 border border-amber-400/30 text-amber-100 hover:bg-amber-900/60 text-xs"
            title="Daily tasks and question"
          >
            📅
          </button>
          <ViewSettings
            view={view}
            onChange={setView}
            onOpenChange={setSettingsOpen}
            onExit={() => {
              gamesOpenRef.current = false;
              setGamesOpen(false);
              setInHouse(false);
            }}
          />
          <button
            type="button"
            onClick={handleSaveProgress}
            className="inline-flex items-center gap-1.5 p-2.5 rounded-xl bg-emerald-700/80 border border-emerald-300/40 text-emerald-50 hover:bg-emerald-600"
            title="Save progress"
          >
            <Save className="w-4 h-4" />
            <span className="text-xs font-mono">Save</span>
          </button>
          {progressStatus && (
            <span role="status" className="basis-full sm:basis-auto text-[10px] font-mono text-emerald-200">
              {progressStatus}
            </span>
          )}
        </div>
      </header>

      {showDaily && (
        <DailyPanel
          daily={daily}
          who={who}
          onMark={(day, slot, value) => markTaskRef.current(day, slot, value)}
          onGo={goToTask}
          onStart={(start) => shareDaily({ ...daily, start, startAt: Date.now() })}
          onClose={() => setShowDaily(false)}
        />
      )}
      {showWardrobe && (
        <WardrobeModal
          who={whoFromConfig(avatar) === 'aj' ? 'man' : 'woman'}
          outfit={avatar.wardrobe}
          onChange={(wardrobe) => setAvatar((a) => ({ ...a, wardrobe }))}
          onClose={() => setShowWardrobe(false)}
        />
      )}
      {telescopeOrigin && <TelescopeView origin={telescopeOrigin} onClose={() => { setTelescopeOrigin(null); sceneRef.current?.getUp(); }} />}
      <ActionPanel
        context={actionContext}
        gait={gait}
        onAction={act}
        onReactions={() => setShowReactions(true)}
      />
      {showReactions && (
        <div data-reaction-picker className="hud-reaction-picker rounded-xl border-2 border-[#4f2918] bg-[#633720] p-2 shadow-xl" onPointerDown={(event) => event.stopPropagation()}>
          {[
            ['Happy', ['😊','😁','😄','😂','🤣','🥰','🤩','🥳']],
            ['Love', ['❤️','💕','💖','💗','💓','💘','😘','😍']],
            ['Sad', ['😢','😭','🥺','😔','💔']],
            ['Playful', ['😜','😝','🤪','😋','😏']],
            ['Surprise', ['😮','😲','😳','🤯']],
            ['Sleepy', ['😴','🥱','💤']],
            ['Celebration', ['🎉','🎊','🎁','⭐','✨','🙌']],
            ['General', ['👍','👏','👋','🤗','💯','🌸']],
          ].map(([category, emojis]) => (
            <div key={category as string} className="mb-1.5">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-200">{category as string}</p>
              <div className="flex flex-wrap gap-1">
                {(emojis as string[]).map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className="h-8 w-8 rounded-lg border border-amber-300/20 bg-amber-100/10 text-xl hover:bg-amber-300/30"
                    onClick={() => {
                      sceneRef.current?.reaction(emoji);
                      channelRef.current?.send({
                        type: 'broadcast',
                        event: 'reaction',
                        payload: { peerId: myPeerId, emoji },
                      });
                      setShowReactions(false);
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {theater && (
        <div className="cinema-bar absolute left-1/2 -translate-x-1/2 top-3 z-40 flex gap-2 whitespace-nowrap">
          <button
            type="button"
            className="min-h-[40px] px-3 rounded-xl text-xs font-mono bg-[#1e1b18]/90 border border-amber-400/40 text-amber-100"
            onClick={() => (cinemaOpen ? sceneRef.current?.closeCinema() : sceneRef.current?.watchCinema())}
          >
            {cinemaOpen ? 'Minimize screen' : 'Watch shared screen'}
          </button>
          {theater === 'local' && (
            <button
              type="button"
              className="min-h-[40px] px-3 rounded-xl text-xs font-mono bg-rose-700 text-white"
              onClick={() => window.dispatchEvent(new Event('cozy-stop-share'))}
            >
              Stop sharing
            </button>
          )}
        </div>
      )}

      {sceneReady && !askedToJoin && !inCall && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div role="dialog" aria-modal="true" aria-label="Join the call" className="w-full max-w-xs text-center space-y-3 rounded-2xl border-2 border-amber-400/60 bg-[#1e1b18] p-5 font-mono">
            <p className="text-sm font-bold text-amber-100">COZY HOME<br />AJ &amp; PATRICIA</p>
            <p className="text-xs text-amber-100/80">Would you like to join the call?</p>
            <button
              type="button"
              className="w-full min-h-[44px] rounded-xl bg-emerald-700 text-white text-xs font-bold"
              onClick={() => {
                setAskedToJoin(true);
                window.dispatchEvent(new Event('cozy-join'));
              }}
            >
              JOIN CALL
            </button>
            <button
              type="button"
              className="w-full min-h-[44px] rounded-xl border border-amber-400/40 text-amber-100 text-xs"
              onClick={() => setAskedToJoin(true)}
            >
              ENTER WITHOUT CALL
            </button>
          </div>
        </div>
      )}

      <div className="dpad hud-dpad absolute z-30 grid-cols-3 gap-1 select-none touch-none">
        {([['▲', 0, -1, 2, 1], ['◀', -1, 0, 1, 2], ['▼', 0, 1, 2, 2], ['▶', 1, 0, 3, 2]] as const).map(([icon, dx, dy, col, row]) => (
          <button key={icon} type="button" aria-label={`Move ${icon}`} {...hold(dx, dy)} style={{ gridColumn: col, gridRow: row }} className="rounded-lg bg-[#63351f] border border-amber-400/50 text-amber-100">
            {icon}
          </button>
        ))}
      </div>

      {/* Book quote toast */}
      {currentQuote && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 max-w-md bg-[#1e1b18]/95 border border-amber-400/40 rounded-2xl px-4 py-3 shadow-xl">
          <div className="flex items-start gap-2">
            <BookOpen className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-amber-50 italic">&ldquo;{currentQuote.quote}&rdquo;</p>
              <p className="text-[11px] font-mono text-amber-200/70 mt-1">
                — {currentQuote.author}, {currentQuote.title}
              </p>
            </div>
            <button
              type="button"
              className="text-amber-200/60"
              onClick={() => setBookQuoteIndex(null)}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Floating selected-item inspector & Storage drawer (low opacity, click-through wrapper) */}
      {buildMode && (selectedBuildItem || showStorage) && (
        <div className="build-drawer absolute z-40 flex flex-col-reverse items-stretch gap-1.5 pointer-events-none">
          {selectedBuildItem && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 bg-[#1e1b18]/55 hover:bg-[#1e1b18]/88 focus-within:bg-[#1e1b18]/88 transition-colors border border-amber-400/35 rounded-2xl px-3 py-1.5 backdrop-blur-sm shadow-xl text-[11px] font-mono text-amber-100">
              <span className="font-bold text-amber-200 max-w-[130px] truncate">
                {selectedBuildItem.label || selectedBuildItem.item_type.replace(/_/g, ' ')}
              </span>

              <div className="flex items-center gap-1 border-l border-amber-400/20 pl-2">
                <button
                  type="button"
                  onClick={() =>
                    commitFurnitureUpdate({
                      ...selectedBuildItem,
                      rotation: (((selectedBuildItem.rotation ?? 0) - 90) % 360 + 360) % 360,
                    })
                  }
                  className="p-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/25"
                  title="Rotate -90°"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    commitFurnitureUpdate({
                      ...selectedBuildItem,
                      rotation: ((selectedBuildItem.rotation ?? 0) + 90) % 360,
                    })
                  }
                  className="p-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/25"
                  title="Rotate +90°"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={5}
                  value={Math.round(((selectedBuildItem.rotation ?? 0) % 360 + 360) % 360)}
                  onChange={(e) =>
                    commitFurnitureUpdate({
                      ...selectedBuildItem,
                      rotation: Number(e.target.value),
                    })
                  }
                  className="w-16 accent-amber-400"
                  title="Rotation angle"
                />
                <span className="w-8 text-right text-amber-200/80">
                  {Math.round(((selectedBuildItem.rotation ?? 0) % 360 + 360) % 360)}°
                </span>
              </div>

              <div className="flex items-center gap-1 border-l border-amber-400/20 pl-2">
                <button
                  type="button"
                  onClick={() =>
                    commitFurnitureUpdate({
                      ...selectedBuildItem,
                      flipX: !selectedBuildItem.flipX,
                    })
                  }
                  className={`p-1 rounded-lg border ${
                    selectedBuildItem.flipX
                      ? 'bg-amber-500/85 text-[#1e1b18] border-amber-400'
                      : 'bg-amber-500/15 hover:bg-amber-500/30 border-amber-400/25'
                  }`}
                  title="Flip horizontally"
                >
                  <FlipHorizontal className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1 border-l border-amber-400/20 pl-2">
                <span className="text-amber-200/80">Size</span>
                <button
                  type="button"
                  onClick={() =>
                    commitFurnitureUpdate({
                      ...selectedBuildItem,
                      scale: Math.max(0.35, Math.round(((selectedBuildItem.scale ?? 1) - 0.1) * 100) / 100),
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/25"
                  title="Shrink"
                >
                  −
                </button>
                <input
                  type="range"
                  min={0.35}
                  max={2.5}
                  step={0.05}
                  value={selectedBuildItem.scale ?? 1}
                  onChange={(e) =>
                    commitFurnitureUpdate({
                      ...selectedBuildItem,
                      scale: Number(e.target.value),
                    })
                  }
                  className="w-16 accent-amber-400"
                  title="Resize"
                />
                <button
                  type="button"
                  onClick={() =>
                    commitFurnitureUpdate({
                      ...selectedBuildItem,
                      scale: Math.min(2.5, Math.round(((selectedBuildItem.scale ?? 1) + 0.1) * 100) / 100),
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/25"
                  title="Enlarge"
                >
                  +
                </button>
                <span className="w-9 text-right text-amber-200/80">
                  {Math.round((selectedBuildItem.scale ?? 1) * 100)}%
                </span>
              </div>

              <div className="flex items-center gap-1 border-l border-amber-400/20 pl-2">
                <button
                  type="button"
                  onClick={duplicateSelected}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600/75 hover:bg-emerald-500 text-white border border-emerald-400/40"
                  title="Duplicate item"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStorageMode('swap');
                    setShowStorage(true);
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-600/70 hover:bg-amber-500 text-white border border-amber-400/40"
                  title="Swap sprite from storage"
                >
                  <Package className="w-3.5 h-3.5" />
                  Swap
                </button>
                <button
                  type="button"
                  onClick={deleteSelected}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-700/75 hover:bg-rose-600 text-white border border-rose-400/40"
                  title="Delete item"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => sceneRef.current?.selectBuildItem(null)}
                  className="p-1 rounded-lg text-amber-200/70 hover:text-amber-100"
                  title="Deselect"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Furniture Sprite Storage Drawer */}
          {showStorage && (
            <div className="pointer-events-auto w-[min(92vw,680px)] bg-[#1e1b18]/72 hover:bg-[#1e1b18]/92 transition-colors border border-amber-400/40 rounded-2xl p-2.5 backdrop-blur-md shadow-2xl text-amber-100 font-mono">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-emerald-300" />
                  <span className="text-[11px] font-bold text-amber-200">Sprite Storage</span>
                  <div className="flex rounded-lg overflow-hidden border border-amber-400/30 ml-1">
                    <button
                      type="button"
                      onClick={() => setStorageMode('add')}
                      className={`px-2 py-0.5 text-[10px] ${
                        storageMode === 'add' ? 'bg-emerald-600 text-white font-bold' : 'bg-transparent text-amber-100/70'
                      }`}
                    >
                      Add New
                    </button>
                    <button
                      type="button"
                      onClick={() => setStorageMode('swap')}
                      disabled={!selectedBuildItem}
                      className={`px-2 py-0.5 text-[10px] ${
                        storageMode === 'swap' && selectedBuildItem
                          ? 'bg-amber-500 text-[#1e1b18] font-bold'
                          : 'bg-transparent text-amber-100/50 disabled:opacity-40'
                      }`}
                      title={selectedBuildItem ? 'Swap the selected furniture sprite' : 'Select a furniture item first'}
                    >
                      Swap Selected
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    value={storageSearch}
                    onChange={(e) => setStorageSearch(e.target.value)}
                    placeholder="Filter sprites…"
                    className="w-32 sm:w-40 px-2 py-0.5 rounded-lg bg-black/30 border border-amber-400/25 text-[11px] text-amber-50 placeholder:text-amber-100/40 outline-none focus:border-amber-400/60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowStorage(false)}
                    className="p-1 rounded-lg text-amber-200/70 hover:text-amber-100"
                    title="Close storage"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-1.5 max-h-44 overflow-y-auto pr-1">
                {STORAGE_CATALOG.filter((e) =>
                  !storageSearch.trim() ||
                  e.label.toLowerCase().includes(storageSearch.trim().toLowerCase()) ||
                  e.item_type.toLowerCase().includes(storageSearch.trim().toLowerCase())
                ).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() =>
                      storageMode === 'swap' && selectedBuildItem
                        ? swapWithStorage(entry)
                        : placeFromStorage(entry)
                    }
                    className="flex flex-col items-center justify-center p-1 rounded-xl bg-black/25 hover:bg-amber-500/25 border border-amber-400/20 hover:border-amber-400/60 transition-colors"
                    title={`${storageMode === 'swap' && selectedBuildItem ? 'Swap with' : 'Add'} ${entry.label}`}
                  >
                    <img
                      src={entry.src}
                      alt={entry.label}
                      className="w-10 h-10 object-contain pointer-events-none"
                      loading="lazy"
                    />
                    <span className="text-[9px] text-amber-100/80 truncate w-full text-center mt-0.5">
                      {entry.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {canUseGamesAndCalls && (
        <div className="hud-call-controls">
          <TheaterCallControls
            myPeerId={myPeerId}
            remotePeerIds={remotePeerIds}
            expanded={showTheater}
            partnerMedia={partnerMedia?.peerId === remotePeerIds[0] ? partnerMedia : null}
            onMedia={(media) => {
              mediaRef.current = media;
              sendMedia();
            }}
            onTheaterStream={handleTheaterStream}
            onCallChange={setInCall}
            onPanelVisibilityChange={setCallControlsVisible}
            onTalking={(who, talking) => sceneRef.current?.setTalking(who, talking)}
          />
        </div>
      )}

      {/* Bottom toolbar (single line with Build, Basket/Storage, Call, Theater, Chat) */}
      <div ref={bottomToolbarRef} className="hud-toolbar absolute bottom-[calc(0.5rem+env(safe-area-inset-bottom))] left-2 right-2 z-20 flex items-end justify-between gap-2">
        <div className="hud-utilities pointer-events-auto flex flex-col gap-2">
          <div className="hud-utility-row flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (!buildMode) setBuildMode(true);
                setShowStorage((v) => !v);
              }}
              className={`hud-storage flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono border transition-colors ${
                showStorage
                  ? 'bg-emerald-500/85 text-white border-emerald-400 font-bold'
                  : 'bg-[#1e1b18]/70 hover:bg-[#1e1b18]/90 text-emerald-200 border-emerald-400/35'
              }`}
              title="Open furniture storage basket"
            >
              <Package className="w-3.5 h-3.5" />
              Storage
            </button>
            {canUseGamesAndCalls && (
              <>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event('cozy-call'))}
                  className={`px-3 py-2 rounded-xl text-xs font-mono border ${
                    inCall ? 'bg-rose-700/85 text-white border-rose-400' : 'bg-emerald-700/85 text-white border-emerald-400'
                  }`}
                >
                  {inCall ? '📞 Hang up' : '📞 Call'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowTheater((v) => !v)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono border ${
                    showTheater
                      ? 'bg-purple-600/85 text-white border-purple-400'
                      : 'bg-[#1e1b18]/70 hover:bg-[#1e1b18]/90 text-amber-100 border-amber-400/30'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  Theater
                </button>
              </>
            )}
            <label className="hud-mood relative flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-mono text-amber-50 border-2 border-[#4f2918] shadow-[inset_0_0_0_2px_#c47b3e,inset_0_-5px_0_#4a2818,0_3px_0_#24140e] bg-gradient-to-b from-[#9a552f] to-[#643720]">
              <span aria-hidden="true">
                {selectedMood === 'auto' ? '😊' : MOOD_LABELS[selectedMood].emoji}
              </span>
              <span className="font-bold">
                {selectedMood === 'auto' ? 'Happy' : MOOD_LABELS[selectedMood].label}
              </span>
              <select
                aria-label="Your mood"
                value={selectedMood}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === 'auto' || isEmotion(value)) setSelectedMood(value);
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              >
                <option value="auto">😊 Happy</option>
                {MOODS.map((mood) => (
                  <option key={mood} value={mood}>
                    {MOOD_LABELS[mood].emoji} {MOOD_LABELS[mood].label}
                  </option>
                ))}
              </select>
            </label>
            <div className="hud-reactions relative flex items-center gap-1.5" data-reaction-picker>
              {[
                ['😊', 'happy'],
                ['❤️', 'love'],
                ['🎁', 'gift'],
              ].map(([emoji, name]) => (
                <button
                  key={name}
                  type="button"
                  aria-label={`${name} reaction`}
                  className="reaction-hud-button"
                  onClick={() => {
                    sceneRef.current?.reaction(emoji);
                    channelRef.current?.send({
                      type: 'broadcast',
                      event: 'reaction',
                      payload: { peerId: myPeerId, emoji },
                    });
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
            {remotePlayers.slice(0, MAX_PLAYERS - 1).map((player) => (
              <span key={player.peerId} className="px-2 py-2 rounded-xl text-xs font-mono bg-[#1e1b18]/70 text-amber-100 border border-amber-400/30">
                {player.config.name}: {currentEmotion(player.emotion, Date.now())}
              </span>
            ))}
            {buildMode && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-[#1e1b18]/55 hover:bg-[#1e1b18]/85 transition-colors border border-amber-400/25 backdrop-blur-sm text-[11px] font-mono text-amber-100">
                {(['free', 'fine', 'grid'] as SnapMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSnapMode(mode)}
                    className={`px-1.5 py-0.5 rounded-md capitalize border ${
                      snapMode === mode
                        ? 'bg-amber-500/85 text-[#1e1b18] border-amber-400 font-bold'
                        : 'bg-transparent text-amber-100/75 border-transparent hover:border-amber-400/40'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowGrid((v) => !v)}
                  className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border ${
                    showGrid
                      ? 'bg-amber-500/25 text-amber-100 border-amber-400/45'
                      : 'bg-transparent text-amber-100/55 border-transparent'
                  }`}
                  title="Toggle grid overlay"
                >
                  <Grid3X3 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={resetLayout}
                  className="px-1.5 py-0.5 rounded-md text-rose-200/85 hover:bg-rose-900/40"
                  title="Reset layout to default"
                >
                  Reset
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            aria-pressed={buildMode}
            onClick={() => {
              setBuildMode((v) => {
                if (v) setShowStorage(false);
                return !v;
              });
            }}
            className={`hud-arrange flex w-fit items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-mono border transition-colors ${
              buildMode
                ? 'bg-amber-500/85 text-[#1e1b18] border-amber-400 font-bold'
                : 'bg-[#1e1b18]/70 hover:bg-[#1e1b18]/90 text-amber-100 border-amber-400/30'
            }`}
          >
            <Hammer className="w-3 h-3" />
            {buildMode ? 'Arrange ON' : 'Arrange'}
          </button>
        </div>

        {showChat && (
          <form
            onSubmit={sendChat}
            className="hud-chat pointer-events-auto flex items-center gap-2 bg-[#1e1b18]/90 border border-amber-400/30 rounded-2xl px-3 py-2 w-full max-w-md"
          >
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Say something cozy…"
              className="flex-1 bg-transparent text-sm text-amber-50 outline-none font-mono placeholder:text-amber-100/40"
              maxLength={80}
            />
            <button
              type="submit"
              className="p-2 rounded-xl bg-amber-500 text-[#1e1b18] hover:bg-amber-400"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>

      <BookReader
        open={bookOpen}
        bounds={bookBounds}
        progress={bookProgress}
        onChangeProgress={setBookProgress}
        onClose={() => setBookOpen(false)}
      />

      {tableGamesSession && (
        <TableGamesModal
          open={gamesOpen && canUseGamesAndCalls}
          playerName={avatar.name}
          playerId={myPeerId}
          session={tableGamesSession}
          onSessionChange={updateTableGamesSession}
          onClose={() => {
            gamesOpenRef.current = false;
            setGamesOpen(false);
          }}
        />
      )}

      <SpotifyPlayer
        open={spotifyOpen}
        minimized={spotifyMinimized}
        url={spotifyUrl}
        onChangeUrl={(nextUrl) => {
          setSpotifyUrl(nextUrl);
          void channelRef.current?.send({
            type: 'broadcast',
            event: 'spotify',
            payload: { url: nextUrl, open: true },
          });
        }}
        onMinimize={setSpotifyMinimized}
        onClose={() => {
          setSpotifyOpen(false);
          setSpotifyMinimized(false);
        }}
      />
      {!sceneReady && (
        <div className="absolute inset-0 z-[80] flex items-center justify-center bg-[#1e1b18]/90 p-6">
          <div className="space-y-4 rounded-2xl border border-amber-300/30 bg-[#1e1b18] p-6 text-center text-amber-100">
            <p role="status">{gameLoadError ? 'Could not load the house. Please try again.' : 'Loading house…'}</p>
            <div className="flex justify-center gap-3">
              {gameLoadError && (
                <button type="button" className="rounded-xl bg-amber-500 px-4 py-2 text-[#1e1b18]"
                  onClick={() => setGameLoadAttempt((attempt) => attempt + 1)}>
                  Retry
                </button>
              )}
              <button type="button" className="rounded-xl border border-amber-300/30 px-4 py-2"
                onClick={() => setInHouse(false)}>
                Back to lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
