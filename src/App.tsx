import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type Phaser from 'phaser';
import {
  BookOpen,
  Copy,
  FlipHorizontal,
  Grid3X3,
  Package,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import type { CozyAnswer, CozyTask } from './components/CozyGameHUD';
import { createDaily, DailyState, dailyMeters, dayNumber, hasQotdAnswer, isQotdComplete, lastThursday, mark, mergeDaily, meters, NAMES, PEOPLE, planFor, Slot, todayKey, valueOf } from './utils/daily';
import { matchTasksForEvent, type TaskEvent } from './utils/taskVerification';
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
import type { StorageSpriteEntry } from './data/storageSprites';
import type { Context, HouseScene, SnapMode } from './game/HouseScene';
import { ACTIVITIES, COUPLE, isMusicPlayer } from './game/interactionMeta';
import { currentEmotion, isEmotion, MOOD_LABELS, MOODS } from './game/personality';
import type { Rect } from './components/BookReader';
import {
  createTableGamesSession,
  type TableGamePlayer,
  type TableGamesSession,
} from './game/tableGamesSession';
import { whoFromConfig } from './game/avatarRenderer';
import { useViewSettings, ViewSettings } from './components/ViewSettings';
import { Lobby } from './components/Lobby';
import { DEFAULT_SPOTIFY_URL } from './data/spotifyDefaults';
import {
  JournalModal,
  loadJournalEntries,
  saveJournalEntries,
  type JournalEntry,
} from './components/JournalModal';
import type { MediaState } from './components/TheaterCallControls';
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
import { playMeowSound, playPurrSound, playRewardChime } from './utils/soundEffects';
import { Reward, RewardBurst } from './components/RewardBurst';

const CozyGameHUD = lazy(() =>
  import('./components/CozyGameHUD').then((m) => ({ default: m.CozyGameHUD }))
);
const ActionPanel = lazy(() =>
  import('./components/ActionPanel').then((m) => ({ default: m.ActionPanel }))
);
const ActionBubble = lazy(() =>
  import('./components/ActionPanel').then((m) => ({ default: m.ActionBubble }))
);
const BookReader = lazy(() =>
  import('./components/BookReader').then((m) => ({ default: m.BookReader }))
);
const BookshelfModal = lazy(() =>
  import('./components/BookshelfModal').then((m) => ({ default: m.BookshelfModal }))
);
const TableGamesModal = lazy(() =>
  import('./components/TableGamesModal').then((m) => ({ default: m.TableGamesModal }))
);
const WardrobeModal = lazy(() =>
  import('./components/WardrobeModal').then((m) => ({ default: m.WardrobeModal }))
);
const TelescopeView = lazy(() =>
  import('./components/TelescopeView').then((m) => ({ default: m.TelescopeView }))
);
const SpotifyPlayer = lazy(() =>
  import('./components/SpotifyPlayer').then((m) => ({ default: m.SpotifyPlayer }))
);
const TheaterCallControls = lazy(() =>
  import('./components/TheaterCallControls').then((m) => ({ default: m.TheaterCallControls }))
);
const BuildStorageDrawer = lazy(() =>
  import('./components/BuildStorageDrawer').then((m) => ({ default: m.BuildStorageDrawer }))
);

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
  const [spotifyPlaying, setSpotifyPlaying] = useState(false);
  const [spotifyPosSec, setSpotifyPosSec] = useState(0);
  const [spotifyUpdatedAt, setSpotifyUpdatedAt] = useState(0);
  const [journalOpen, setJournalOpen] = useState(false);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(() => loadJournalEntries());

  const [daily, setDaily] = useState<DailyState>(createDaily);
  const [dailySchedule, setDailySchedule] = useState<{
    TASKS: Record<string, string>;
    QUESTIONS: string[];
  }>({ TASKS: {}, QUESTIONS: [] });
  const [calendarDate, setCalendarDate] = useState(todayKey);
  const dailyRef = useRef(daily);
  dailyRef.current = daily;
  useEffect(() => {
    const timer = window.setInterval(() => setCalendarDate(todayKey()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!inHouse) return;
    let cancelled = false;
    void import('./data/dailyTexts').then(({ TASKS, QUESTIONS }) => {
      if (!cancelled) setDailySchedule({ TASKS, QUESTIONS });
    });
    return () => {
      cancelled = true;
    };
  }, [inHouse]);
  const markTaskRef = useRef<(day: number, slot: Slot, value: string | null) => void>(() => undefined);
  const verifyTaskRef = useRef<(event: TaskEvent) => void>(() => undefined);
  const calendarDateRef = useRef(calendarDate);
  calendarDateRef.current = calendarDate;
  const [reward, setReward] = useState<Reward | null>(null);

  const [petState, setPetState] = useState<PetState>(() => initialProgress.petState);

  const [view, setView] = useViewSettings();
  const [buildMode, setBuildMode] = useState(false);
  const [selectedBuildItem, setSelectedBuildItem] = useState<FurnitureItem | null>(null);
  const [snapMode, setSnapMode] = useState<SnapMode>('fine');
  const [showGrid, setShowGrid] = useState(false);
  const [showStorage, setShowStorage] = useState(false);
  const [storageMode, setStorageMode] = useState<'add' | 'swap'>('add');
  const [currentRoom, setCurrentRoom] = useState<RoomId>('living');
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
  const [bookshelfOpen, setBookshelfOpen] = useState(false);
  const [bookBounds, setBookBounds] = useState<Rect | null>(null);
  const [bookProgress, setBookProgress] = useState<BookProgress>(() => initialProgress.bookProgress);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [houseBounds, setHouseBounds] = useState<{ left: number; top: number; right: number; bottom: number; overview: boolean } | null>(null);
  const [tableGamesSession, setTableGamesSession] = useState<TableGamesSession | null>(null);
  const [context, setContext] = useState<Context>({ near: [], room: [], busy: false, partner: false });
  const [remotePlayers, setRemotePlayers] = useState<PlayerPresenceState[]>([]);

  const createPeerId = () => {
    const rand = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 10)}`;
    return `cozy-${rand}`;
  };
  const [myPeerId, setMyPeerId] = useState<string>(createPeerId);
  const phaserContainerRef = useRef<HTMLDivElement | null>(null);
  const [phaserMountNode, setPhaserMountNode] = useState<HTMLDivElement | null>(null);
  const setPhaserRef = useCallback((node: HTMLDivElement | null) => {
    phaserContainerRef.current = node;
    setPhaserMountNode(node);
  }, []);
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
    remotePlayers, spotifyOpen, spotifyUrl, spotifyPlaying, spotifyPosSec, spotifyUpdatedAt,
  });
  latestRef.current = {
    avatar, petState, currentRoom, furniture, gait, snapMode, showGrid,
    remotePlayers, spotifyOpen, spotifyUrl, spotifyPlaying, spotifyPosSec, spotifyUpdatedAt,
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
          playPurrSound();
          playMeowSound();
          setPetState(payload.pet);
          sceneRef.current?.setPetState(payload.pet);
          sceneRef.current?.showLucyLove();
        }
      })
      .on('broadcast', { event: 'spotify' }, ({ payload }) => {
        if (channelRef.current !== channel || !payload) return;
        if (typeof payload.url === 'string') setSpotifyUrl(payload.url);
        if (typeof payload.playing === 'boolean') setSpotifyPlaying(payload.playing);
        if (typeof payload.positionSec === 'number' && Number.isFinite(payload.positionSec)) {
          setSpotifyPosSec(Math.max(0, payload.positionSec));
        }
        if (typeof payload.updatedAt === 'number' && Number.isFinite(payload.updatedAt)) {
          setSpotifyUpdatedAt(payload.updatedAt);
        }
        if (typeof payload.open === 'boolean') {
          setSpotifyOpen(payload.open);
          if (payload.open) setSpotifyMinimized(false);
        }
      })
      .on('broadcast', { event: 'journal' }, ({ payload }) => {
        if (channelRef.current !== channel || !payload) return;
        if (payload.action === 'save' && payload.entry) {
          setJournalEntries((prev) => {
            const incoming = payload.entry as JournalEntry;
            const next = [incoming, ...prev.filter((e) => e.id !== incoming.id)];
            saveJournalEntries(next);
            return next;
          });
        } else if (payload.action === 'delete' && typeof payload.id === 'string') {
          setJournalEntries((prev) => {
            const next = prev.filter((e) => e.id !== payload.id);
            saveJournalEntries(next);
            return next;
          });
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

  // Download the house while still in the lobby, so entering is fast.
  useEffect(() => {
    if (inHouse) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const ignore = () => undefined; // a failed head start is retried on entry
      void import('phaser').catch(ignore);
      void import('./game/HouseScene').catch(ignore);
      void import('./game/phaserConfig').catch(ignore);
      void import('./game/interactions').catch(ignore);
      void import('./components/CozyGameHUD').catch(ignore);
      void import('./components/ActionPanel').catch(ignore);
      void import('./data/dailyTexts').catch(ignore);
      void import('./data/houseAssets').then(async ({ coreHouseAssetUrls, houseAssetUrls }) => {
        if (cancelled) return;
        const coreQueue = coreHouseAssetUrls();
        const fetchQueue = async (queue: string[], concurrency: number) => {
          const worker = async () => {
            while (!cancelled) {
              const url = queue.shift();
              if (!url) break;
              await fetch(url).then((response) => response.blob()).catch(ignore);
            }
          };
          await Promise.all(Array.from({ length: concurrency }, worker));
        };
        await fetchQueue(coreQueue, 4);
        if (cancelled) return;
        const coreSet = new Set(coreHouseAssetUrls());
        const extraQueue = houseAssetUrls().filter((url) => !coreSet.has(url));
        await fetchQueue(extraQueue, 2);
      }, ignore);
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [inHouse]);

  // Phaser boot
  useEffect(() => {
    const container = phaserMountNode ?? phaserContainerRef.current;
    if (!inHouse || !container) return;

    let cancelled = false;
    let game: Phaser.Game | undefined;
    let clockInterval: number | undefined;
    let viewportObserver: ResizeObserver | undefined;
    setGameLoadError(false);

    const boot = async () => {
      const [{ default: Phaser }, { HouseScene }, { createGameConfig }, { isDeckSeat }] = await Promise.all([
        import('phaser'),
        import('./game/HouseScene'),
        import('./game/phaserConfig'),
        import('./game/interactions'),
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
            const now = Date.now();
            setSpotifyOpen(true);
            setSpotifyMinimized(false);
            setSpotifyPlaying(true);
            setSpotifyUpdatedAt(now);
            void channelRef.current?.send({
              type: 'broadcast',
              event: 'spotify',
              payload: {
                url: latestRef.current.spotifyUrl,
                open: true,
                playing: true,
                positionSec: latestRef.current.spotifyPosSec,
                updatedAt: now,
                controllerId: myPeerId,
              },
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
          if (!open) setBookshelfOpen(false);
        },
        onOpenBookshelf: (open, bounds) => {
          setBookshelfOpen(open);
          setBookBounds(open ? bounds : null);
        },
        onBuildSelect: (item) => setSelectedBuildItem(item),
        onWardrobe: () => setShowWardrobe(true),
        onJournalOpen: () => setJournalOpen(true),
        onTelescope: (open, origin) => {
          setTelescopeOrigin(open ? origin ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 } : null);
          if (open) verifyTaskRef.current({ type: 'action', action: 'stargaze', deck: true });
        },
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
          const localWho = whoFromConfig(latestRef.current.avatar);
          const to = (
            rosterRef.current.find((p) => isAjOrPatriciaName(p.config?.name) && whoFromConfig(p.config) !== localWho)
            ?? rosterRef.current[0]
          )?.peerId;
          if (to) void channelRef.current?.send({ type: 'broadcast', event: 'act', payload: { kind, side, to } });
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
          verifyTaskRef.current({ type: 'lucy_pet' });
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
          verifyTaskRef.current({ type: 'furniture_move', itemType: updatedItem.item_type });
        },
        onActionCompleted: (action, details) => {
          verifyTaskRef.current({ type: 'action', action, ...details });
        },
        onRoomChange: (room) => setCurrentRoom(room),
        onHouseBounds: (bounds) => setHouseBounds(bounds),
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
      setHouseBounds(null);
      gameRef.current = null;
      sceneRef.current = null;
    };
    // Only boot once per enter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inHouse, gameLoadAttempt, phaserMountNode]);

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
      || bookOpen || gamesOpen || bookQuoteIndex !== null || (sceneReady && !askedToJoin && !inCall));
  }, [buildMode, showStorage, cinemaOpen, showTheater, bookOpen, gamesOpen, bookQuoteIndex, sceneReady, askedToJoin, inCall]);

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

  const act = (kind: string, furnitureId?: string) => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (kind === 'getup') scene.getUp();
    else if (kind === 'close_fridge') scene.closeFridge();
    else if (kind === 'pet') scene.petLucy();
    else if (kind === 'call_lucy') scene.callLucy();
    else if (kind === 'play_lucy') {
      scene.playLucy();
      verifyTaskRef.current({ type: 'lucy_play' });
    }
    else if (kind === 'pick' || kind === 'put') scene.carryItem();
    else if (kind === 'map') scene.toggleMap();
    else if (kind === 'cupboard') {
      setBuildMode(true);
      setShowStorage(true);
    }
    else if (kind === 'feed') {
      const problem = scene.feedLucy();
      if (problem) scene.setBubble(problem);
      else {
        setStats((s) => ({ ...s, timesFed: s.timesFed + 1 }));
        verifyTaskRef.current({ type: 'lucy_feed' });
      }
    } else if (kind === 'listen') {
      const now = Date.now();
      setSpotifyOpen(true);
      setSpotifyMinimized(false);
      setSpotifyPlaying(true);
      setSpotifyUpdatedAt(now);
      void channelRef.current?.send({
        type: 'broadcast',
        event: 'spotify',
        payload: {
          url: spotifyUrl,
          open: true,
          playing: true,
          positionSec: spotifyPosSec,
          updatedAt: now,
          controllerId: myPeerId,
        },
      });
    } else if (kind === 'game') {
      if (!canUseGamesAndCalls) return;
      if (scene.doAction('game', furnitureId, () => openTableGamesRef.current())) {
        setStats((s) => ({ ...s, actionsDone: s.actionsDone + 1 }));
      }
    } else if (kind === 'gait') {
      const gaits = ['walk', 'sneak', 'tired'];
      const next = gaits[(gaits.indexOf(gait) + 1) % gaits.length];
      setGait(next);
      selfRef.current = { ...selfRef.current, gait: next };
      scene.setGait(next);
      sendState();
    } else if (kind === 'floor' || ACTIVITIES.some((a) => a[0] === kind) || COUPLE.includes(kind as PlayerAction)) {
      if (scene.doAction(kind as PlayerAction, furnitureId)) {
        setStats((s) => ({ ...s, actionsDone: s.actionsDone + 1 }));
      }
    } else move(kind);
  };

  const who = whoFromConfig(avatar);
  const qotdPerson = isAjOrPatriciaName(avatar.name) ? who : null;

  const shareDaily = (next: DailyState) => {
    dailyRef.current = next;
    setDaily(next);
    void channelRef.current?.send({ type: 'broadcast', event: 'daily', payload: { daily: next } });
  };
  markTaskRef.current = (day, slot, value) => {
    if (
      slot === 'qotd' &&
      (!qotdPerson || isQotdComplete(dailyRef.current, day) || hasQotdAnswer(dailyRef.current, day, qotdPerson))
    ) {
      return;
    }
    const before = meters(dailyRef.current);
    const next = mark(dailyRef.current, day, slot, slot === 'qotd' ? qotdPerson! : who, value);
    shareDaily(next);
    const after = meters(next);
    const gains = ([['aj', 'AJ'], ['pat', 'Patricia'], ['love', 'Love'], ['lucy', 'Lucy']] as const)
      .filter(([key]) => after[key] > before[key])
      .map(([key, label]) => `+${after[key] - before[key]} ${label}`);
    if (gains.length) {
      playRewardChime();
      setReward({ id: Date.now(), gains });
    }
  };
  verifyTaskRef.current = (event) => {
    const currentDaily = dailyRef.current;
    const currentDay = dayNumber(currentDaily.start, calendarDateRef.current);
    const currentPlan = planFor(currentDay);
    const currentWho = whoFromConfig(latestRef.current.avatar);
    const candidates = [
      { slot: 'solo' as const, taskId: currentPlan.solo, done: valueOf(currentDaily, currentDay, 'solo', currentWho) !== null },
      { slot: 'c1' as const, taskId: currentPlan.c1, done: valueOf(currentDaily, currentDay, 'c1', currentWho) !== null },
      { slot: 'c2' as const, taskId: currentPlan.c2, done: valueOf(currentDaily, currentDay, 'c2', currentWho) !== null },
      { slot: 'lucy' as const, taskId: currentPlan.lucy, done: valueOf(currentDaily, currentDay, 'lucy', currentWho) !== null },
    ];
    const matches = matchTasksForEvent(candidates, event);
    for (const match of matches) {
      markTaskRef.current(currentDay, match.slot, match.value);
    }
  };

  const sendChat = (text: string) => {
    sceneRef.current?.setBubble(text);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'chat',
      payload: { peerId: myPeerId, name: avatar.name, text },
    });
    if (rosterRef.current.length > 0) {
      verifyTaskRef.current({ type: 'couple_chat' });
    }
  };

  const sendReaction = (emoji: string) => {
    sceneRef.current?.reaction(emoji);
    void channelRef.current?.send({
      type: 'broadcast',
      event: 'reaction',
      payload: { peerId: myPeerId, emoji },
    });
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
  const actionContext = canUseGamesAndCalls
    ? context
    : {
        ...context,
        near: context.near.filter((kind) => kind !== 'game'),
        room: context.room.filter((kind) => kind !== 'game'),
      };
  const activeDay = dayNumber(daily.start, calendarDate);
  const todayPlan = planFor(activeDay);
  const todayTasks = [
    { slot: 'solo' as const, taskId: todayPlan.solo, category: 'JUST YOU' as const },
    { slot: 'c1' as const, taskId: todayPlan.c1, category: 'TOGETHER' as const },
    { slot: 'c2' as const, taskId: todayPlan.c2, category: 'TOGETHER' as const },
    { slot: 'lucy' as const, taskId: todayPlan.lucy, category: 'LUCY' as const },
  ];
  const tasksById = new Map(todayTasks.map((task) => [`${task.slot}:${task.taskId}`, task]));
  const cozyTasks: CozyTask[] = todayTasks.map((task) => {
    const other = PEOPLE.find((person) => person !== who)!;
    const done = valueOf(daily, activeDay, task.slot, who);
    const partnerDone = valueOf(daily, activeDay, task.slot, other);
    const note = task.slot === 'c1' || task.slot === 'c2'
      ? `${NAMES[other]}: ${partnerDone ? 'Done' : 'Not done yet'}`
      : task.slot === 'lucy' && partnerDone && !done
        ? `${NAMES[other]} already cared for Lucy`
        : undefined;
    return {
      id: `${task.slot}:${task.taskId}`,
      title: dailySchedule.TASKS[task.taskId] ?? task.taskId,
      category: task.category,
      done: done !== null,
      note,
      game: task.slot === 'solo' && task.taskId.startsWith('SM'),
    };
  });
  const cozyAnswers: CozyAnswer[] = PEOPLE.flatMap((person) => {
    const entry = daily.done[`${activeDay}|qotd|${person}`];
    return entry?.v
      ? [{
          id: person,
          author: person === 'aj' ? 'AJ' : 'PATRICIA',
          answer: entry.v,
          createdAt: new Date(entry.at).toLocaleString(),
        }]
      : [];
  });
  const answerHistory = Object.entries(daily.done)
    .filter(([key, entry]) => /^\d+\|qotd\|(aj|pat)$/.test(key) && entry.v)
    .map(([key, entry]) => {
      const [day, , person] = key.split('|');
      return { key, day: Number(day), author: person === 'aj' ? 'AJ' : 'Patricia', answer: entry.v };
    })
    .sort((a, b) => b.day - a.day || a.author.localeCompare(b.author));
  const currentMoodKey = selectedMood === 'auto' ? 'happy' : selectedMood;
  const currentMood = {
    emoji: MOOD_LABELS[currentMoodKey].emoji,
    label: MOOD_LABELS[currentMoodKey].label,
  };
  const buildControls = buildMode && (
    <div className="flex shrink-0 items-center gap-1 rounded-xl border border-amber-400/25 bg-[#1e1b18]/80 px-2 py-1 text-[10px] font-mono text-amber-100">
      {(['free', 'fine', 'grid'] as SnapMode[]).map((mode) => (
        <button
          key={mode}
          type="button"
          onClick={() => setSnapMode(mode)}
          className={`rounded-md border px-1.5 py-0.5 capitalize ${
            snapMode === mode
              ? 'border-amber-400 bg-amber-500/85 font-bold text-[#1e1b18]'
              : 'border-transparent text-amber-100/75 hover:border-amber-400/40'
          }`}
        >
          {mode}
        </button>
      ))}
      <button
        type="button"
        onClick={() => setShowGrid((show) => !show)}
        aria-pressed={showGrid}
        title="Toggle grid overlay"
        className={`rounded-md border px-1.5 py-0.5 ${showGrid ? 'border-amber-400/45 bg-amber-500/25' : 'border-transparent'}`}
      >
        <Grid3X3 className="h-3 w-3" />
      </button>
      <button type="button" onClick={resetLayout} className="rounded-md px-1.5 py-0.5 text-rose-200/85 hover:bg-rose-900/40" title="Reset layout to default">
        Reset
      </button>
    </div>
  );
  const presence = remotePlayers.slice(0, MAX_PLAYERS - 1).map((player) => (
    <span key={player.peerId} className="cozy-presence cozy-wood cozy-top-segment">
      {player.config.name}: {currentEmotion(player.emotion, Date.now())}
    </span>
  ));

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#1e1b18]">
      <RewardBurst reward={reward} />
      <Suspense fallback={null}>
      <CozyGameHUD
        map={
          <div
            id="phaser-house-root"
            ref={setPhaserRef}
            className="game-viewport"
            style={{ position: 'relative', inset: 'auto', width: '100%', height: '100%', background: 'transparent' }}
          />
        }
        tasks={cozyTasks}
        answers={cozyAnswers}
        questionOfTheDay={dailySchedule.QUESTIONS[todayPlan.question] ?? ''}
        roomName={offline && isSupabaseConfigured ? 'Reconnecting…' : ROOM_ZONES[currentRoom].name}
        dayLabel={`Day ${activeDay}`}
        houseBounds={houseBounds}
        meters={dailyMeters(daily, activeDay)}
        currentMood={currentMood}
        moodOptions={[
          { label: 'Auto', emoji: '✨' },
          ...MOODS.map((mood) => ({ label: MOOD_LABELS[mood].label, emoji: MOOD_LABELS[mood].emoji })),
        ]}
        buildControls={buildControls}
        presence={presence}
        settingsControl={
          <ViewSettings
            view={view}
            onChange={setView}
            onExit={() => {
              gamesOpenRef.current = false;
              setGamesOpen(false);
              setInHouse(false);
            }}
          />
        }
        actions={
          <Suspense fallback={null}>
            <ActionPanel context={actionContext} gait={gait} onAction={act} onReactions={() => setShowReactions(true)} />
          </Suspense>
        }
        nearbyActions={sceneReady && !buildMode && !cinemaOpen && !showWardrobe && !telescopeOrigin
          && !bookOpen && !bookshelfOpen && !gamesOpen && !showTheater && bookQuoteIndex === null
          && (askedToJoin || inCall) ? (
            <Suspense fallback={null}>
              <ActionBubble context={actionContext} onAction={act} />
            </Suspense>
          ) : null}
        journalExtras={<>
          <button
            type="button"
            onClick={() => setJournalOpen(true)}
            className="w-full rounded-lg border border-[#b67a42] bg-[#6e3d1e] px-2.5 py-1.5 text-xs font-bold text-[#fff2d6] hover:bg-[#5b3117]"
          >
            Open Cozy Journal
          </button>
          <label>
            Day 1 (Thursday){' '}
            <input type="date" value={daily.start} max={calendarDate} onChange={(event) => {
              if (event.target.value) shareDaily({ ...dailyRef.current, start: lastThursday(event.target.value), startAt: Date.now() });
            }} />
          </label>
          <details>
            <summary>Answer history</summary>
            <div className="cozy-journal-history">
              {answerHistory.length === 0 ? <p>No saved answers yet.</p> : answerHistory.map((item) => (
                <p key={item.key}><strong>Day {item.day} · {item.author}:</strong> {item.answer}</p>
              ))}
            </div>
          </details>
        </>}
        musicBar={spotifyOpen ? (
          <div className="cozy-wood flex items-center justify-between gap-2 px-3 py-2 text-xs text-[#fff2d6]">
            <button
              type="button"
              onClick={() => setSpotifyMinimized((m) => !m)}
              className="flex min-w-0 flex-1 items-center gap-2 text-left hover:text-[#ffe28a] transition"
            >
              <span aria-hidden="true" className="inline-block animate-spin text-sm" style={{ animationDuration: '4s' }}>🎵</span>
              <span className="truncate font-bold">Music Playing</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSpotifyOpen(false);
                setSpotifyMinimized(false);
              }}
              aria-label="Stop music player"
              className="shrink-0 rounded-md border border-[#c97d3b] bg-[#3b1c0e] px-1.5 py-0.5 text-[10px] font-bold text-[#ffe5c0] hover:bg-[#5e2f18]"
            >
              ✕
            </button>
          </div>
        ) : undefined}
        onTaskToggle={(taskId, done) => {
          const task = tasksById.get(taskId);
          if (task) markTaskRef.current(activeDay, task.slot, done ? 'done' : null);
        }}
        onTaskLoss={(taskId) => {
          const task = tasksById.get(taskId);
          if (task?.slot === 'solo' && task.taskId.startsWith('SM')) markTaskRef.current(activeDay, task.slot, 'loss');
        }}
        onMoodChange={(mood) => {
          if (mood.label === 'Auto') {
            setSelectedMood('auto');
            return;
          }
          const selected = MOODS.find((emotion) => MOOD_LABELS[emotion].label === mood.label);
          if (selected) setSelectedMood(selected);
        }}
        onReaction={sendReaction}
        onChatSend={sendChat}
        onSave={handleSaveProgress}
        onOpenStorage={() => {
          setBuildMode(true);
          setShowStorage((open) => !open);
        }}
        onOpenArrange={() => {
          setBuildMode((enabled) => {
            if (enabled) setShowStorage(false);
            return !enabled;
          });
        }}
        onOpenCall={() => window.dispatchEvent(new Event('cozy-call'))}
        onOpenTheater={() => setShowTheater((open) => !open)}
        onWeatherCheck={() => verifyTaskRef.current({ type: 'weather_check' })}
        onMove={(dx, dy, active) => sceneRef.current?.setPad(active ? dx : 0, active ? dy : 0)}
        onAnswerSubmit={(answer) => markTaskRef.current(activeDay, 'qotd', answer)}
        qotdClosed={!qotdPerson || isQotdComplete(daily, activeDay) || hasQotdAnswer(daily, activeDay, qotdPerson)}
        showCall={canUseGamesAndCalls}
        showTheater={canUseGamesAndCalls}
        saveStatus={progressStatus}
        callActive={inCall}
        callLabel={inCall ? 'Hang up' : 'Call'}
        arrangeActive={buildMode}
        storageOpen={showStorage}
        theaterActive={showTheater}
      />

      {showWardrobe && (
        <WardrobeModal
          who={whoFromConfig(avatar) === 'aj' ? 'man' : 'woman'}
          outfit={avatar.wardrobe}
          avatar={avatar}
          onChange={(wardrobe) => {
            setAvatar((a) => ({ ...a, wardrobe }));
            verifyTaskRef.current({ type: 'outfit_change' });
          }}
          onClose={() => setShowWardrobe(false)}
        />
      )}
      {telescopeOrigin && <TelescopeView origin={telescopeOrigin} onClose={() => { setTelescopeOrigin(null); sceneRef.current?.getUp(); }} />}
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
                      sendReaction(emoji);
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
            <BuildStorageDrawer
              storageMode={storageMode}
              selectedBuildItem={selectedBuildItem}
              onChangeMode={setStorageMode}
              onPlace={placeFromStorage}
              onSwap={swapWithStorage}
              onClose={() => setShowStorage(false)}
            />
          )}
        </div>
      )}

      </Suspense>

      {canUseGamesAndCalls && (
        <Suspense fallback={null}>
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
              onTalking={(who, talking) => sceneRef.current?.setTalking(who, talking)}
              onPeerIdUnavailable={() => {
                const nextId = createPeerId();
                setMyPeerId(nextId);
                sceneRef.current?.setSelfId(nextId);
              }}
            />
          </div>
        </Suspense>
      )}

      {bookshelfOpen && (
        <Suspense fallback={null}>
          <BookshelfModal
            open={bookshelfOpen}
            onSelectBook={() => {
              setBookshelfOpen(false);
              setBookOpen(true);
            }}
            onClose={() => setBookshelfOpen(false)}
          />
        </Suspense>
      )}

      {bookOpen && (
        <Suspense fallback={null}>
          <BookReader
            open={bookOpen}
            bounds={bookBounds}
            progress={bookProgress}
            onChangeProgress={setBookProgress}
            onChapterComplete={(chapterIndex) =>
              verifyTaskRef.current({ type: 'book_chapter', chapterIndex, together: rosterRef.current.length > 0 })
            }
            onClose={() => setBookOpen(false)}
          />
        </Suspense>
      )}

      {gamesOpen && canUseGamesAndCalls && tableGamesSession && (
        <Suspense fallback={null}>
          <TableGamesModal
            open={gamesOpen && canUseGamesAndCalls}
            playerName={avatar.name}
            playerId={myPeerId}
            session={tableGamesSession}
            onSessionChange={updateTableGamesSession}
            onGameComplete={(game, outcome, together) =>
              verifyTaskRef.current({ type: 'game', game, outcome, together })
            }
            onClose={() => {
              gamesOpenRef.current = false;
              setGamesOpen(false);
            }}
          />
        </Suspense>
      )}

      <JournalModal
        open={journalOpen}
        author={avatar.name}
        entries={journalEntries}
        onSaveEntry={(entry) => {
          setJournalEntries((prev) => {
            const next = [entry, ...prev.filter((e) => e.id !== entry.id)];
            saveJournalEntries(next);
            return next;
          });
          void channelRef.current?.send({
            type: 'broadcast',
            event: 'journal',
            payload: { action: 'save', entry },
          });
          verifyTaskRef.current({ type: 'journal_saved' });
        }}
        onDeleteEntry={(id) => {
          setJournalEntries((prev) => {
            const next = prev.filter((e) => e.id !== id);
            saveJournalEntries(next);
            return next;
          });
          void channelRef.current?.send({
            type: 'broadcast',
            event: 'journal',
            payload: { action: 'delete', id },
          });
        }}
        onClose={() => setJournalOpen(false)}
      />

      {spotifyOpen && (
        <Suspense fallback={null}>
          <SpotifyPlayer
            open={spotifyOpen}
            minimized={spotifyMinimized}
            url={spotifyUrl}
            playing={spotifyPlaying}
            positionSec={spotifyPosSec}
            updatedAt={spotifyUpdatedAt}
            showMinimizedPill={false}
            onChangeUrl={(nextUrl) => {
              const now = Date.now();
              setSpotifyUrl(nextUrl);
              setSpotifyPlaying(true);
              setSpotifyPosSec(0);
              setSpotifyUpdatedAt(now);
              void channelRef.current?.send({
                type: 'broadcast',
                event: 'spotify',
                payload: {
                  url: nextUrl,
                  open: true,
                  playing: true,
                  positionSec: 0,
                  updatedAt: now,
                  controllerId: myPeerId,
                },
              });
              verifyTaskRef.current({ type: 'music_change' });
            }}
            onTogglePlay={(nextPlaying, currentPos) => {
              const now = Date.now();
              setSpotifyPlaying(nextPlaying);
              setSpotifyPosSec(currentPos);
              setSpotifyUpdatedAt(now);
              void channelRef.current?.send({
                type: 'broadcast',
                event: 'spotify',
                payload: {
                  url: spotifyUrl,
                  open: true,
                  playing: nextPlaying,
                  positionSec: currentPos,
                  updatedAt: now,
                  controllerId: myPeerId,
                },
              });
            }}
            onSeek={(nextPos) => {
              const now = Date.now();
              setSpotifyPosSec(nextPos);
              setSpotifyUpdatedAt(now);
              void channelRef.current?.send({
                type: 'broadcast',
                event: 'spotify',
                payload: {
                  url: spotifyUrl,
                  open: true,
                  playing: spotifyPlaying,
                  positionSec: nextPos,
                  updatedAt: now,
                  controllerId: myPeerId,
                },
              });
            }}
            onSyncNow={(currentPos) => {
              const now = Date.now();
              setSpotifyPosSec(currentPos);
              setSpotifyUpdatedAt(now);
              void channelRef.current?.send({
                type: 'broadcast',
                event: 'spotify',
                payload: {
                  url: spotifyUrl,
                  open: true,
                  playing: spotifyPlaying,
                  positionSec: currentPos,
                  updatedAt: now,
                  controllerId: myPeerId,
                },
              });
            }}
            onMinimize={setSpotifyMinimized}
            onClose={() => {
              const now = Date.now();
              setSpotifyOpen(false);
              setSpotifyPlaying(false);
              setSpotifyUpdatedAt(now);
              setSpotifyMinimized(false);
              void channelRef.current?.send({
                type: 'broadcast',
                event: 'spotify',
                payload: {
                  url: spotifyUrl,
                  open: false,
                  playing: false,
                  positionSec: spotifyPosSec,
                  updatedAt: now,
                  controllerId: myPeerId,
                },
              });
            }}
          />
        </Suspense>
      )}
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
