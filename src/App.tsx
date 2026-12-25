import React, { useEffect, useMemo, useRef, useState } from 'react';
import Phaser from 'phaser';
import {
  BookOpen,
  Film,
  Hammer,
  LogOut,
  MessageSquare,
  Send,
  X,
} from 'lucide-react';
import {
  AvatarConfig,
  FurnitureItem,
  PetState,
  PlayerAction,
  PlayerPresenceState,
  RoomId,
} from './types/game';
import { CLASSIC_BOOK_QUOTES, DEFAULT_FURNITURE, ROOM_ZONES } from './data/defaultHouse';
import { createGameConfig } from './game/phaserConfig';
import { ACTIVITIES, HouseScene } from './game/HouseScene';
import { Lobby } from './components/Lobby';
import { HeaderWallClock } from './components/HeaderWallClock';
import { TheaterCallControls } from './components/TheaterCallControls';
import { isSupabaseConfigured, supabase } from './lib/supabaseClient';
import { getWorldTimeState } from './utils/worldClocks';
import { playMeowSound, playPurrSound } from './utils/soundEffects';

const MAX_PLAYERS = 2;

export default function App() {
  const [inHouse, setInHouse] = useState(false);
  const [roomCode, setRoomCode] = useState('COZY-2P');
  const [avatar, setAvatar] = useState<AvatarConfig>(() => {
    const base: AvatarConfig = {
      name: 'AJ',
      skinTone: '#f1c27d',
      hairColor: '#2b1d16',
      shirtColor: '#f4a261',
      pantsColor: '#2b2d42',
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

  const [furniture, setFurniture] = useState<FurnitureItem[]>(() =>
    DEFAULT_FURNITURE.map((f) => ({ ...f }))
  );
  const [petState, setPetState] = useState<PetState>({
    id: 'lucy',
    grid_x: 23,
    grid_y: 18,
    mood: 'happy',
    last_petted_at: new Date().toISOString(),
  });

  const [buildMode, setBuildMode] = useState(false);
  const [currentRoom, setCurrentRoom] = useState<RoomId>('living');
  const [chatInput, setChatInput] = useState('');
  const [showChat, setShowChat] = useState(true);
  const [showTheater, setShowTheater] = useState(false);
  const [showEmotes, setShowEmotes] = useState(false);
  const [inCall, setInCall] = useState(false);
  const [gait, setGait] = useState('walk');
  const [bookQuoteIndex, setBookQuoteIndex] = useState<number | null>(null);
  const [nearby, setNearby] = useState<string[]>([]);
  const [actionMenu, setActionMenu] = useState<{
    item: FurnitureItem;
    x: number;
    y: number;
  } | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<PlayerPresenceState[]>([]);

  const myPeerId = useMemo(() => `cozy-${Math.random().toString(36).slice(2, 9)}`, []);
  const phaserContainerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<HouseScene | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const latestRef = useRef({ avatar, petState, currentRoom, furniture });
  latestRef.current = { avatar, petState, currentRoom, furniture };

  const theaterStreamRef = useRef<MediaStream | null>(null);
  const inHouseRef = useRef(inHouse);
  inHouseRef.current = inHouse;
  const subscribedRef = useRef(false);

  // Presence says WHO is in the house (sent once; Supabase allows only 5 per 30s).
  // Broadcast says WHERE everyone is (sent on every step).
  const selfRef = useRef({ grid_x: 22, grid_y: 20, action: 'idle' as PlayerAction, gait: 'walk', carry: '' });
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
      payload: { peerId: myPeerId, ...selfRef.current },
    });
  };

  const showPlayers = () => {
    const list = rosterRef.current.map((p) => ({ ...p, ...livesRef.current.get(p.peerId) }));
    setRemotePlayers(list);
    sceneRef.current?.updateRemotePlayers(list.slice(0, MAX_PLAYERS - 1));
  };

  const remotePeerIds = useMemo(
    () => remotePlayers.map((p) => p.peerId).filter(Boolean),
    [remotePlayers]
  );

  // Supabase presence + furniture
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    supabase
      .from('house_furniture')
      .select('*')
      .then(({ data }) => {
        if (data && data.length > 0) {
          setFurniture((prev) => {
            const byId = new Map(prev.map((f) => [f.id, f]));
            for (const row of data as {
              id: string;
              grid_x: number;
              grid_y: number;
              rotation: number;
              room?: RoomId;
            }[]) {
              const cur = byId.get(row.id);
              if (cur) {
                byId.set(row.id, {
                  ...cur,
                  grid_x: row.grid_x,
                  grid_y: row.grid_y,
                  rotation: row.rotation,
                  room: row.room ?? cur.room,
                });
              }
            }
            return dedupeFurniturePositions([...byId.values()]);
          });
        }
      });

    let retryTimer = 0;
    const channel = supabase.channel(`room:${roomCode.trim()}`, {
      config: { presence: { key: myPeerId } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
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
      })
      .on('broadcast', { event: 'state' }, ({ payload }) => {
        if (!payload?.peerId || payload.peerId === myPeerId) return;
        const { peerId, grid_x, grid_y, action, gait, carry } = payload;
        livesRef.current.set(peerId, { grid_x, grid_y, action, gait, carry });
        showPlayers();
      })
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        if (payload?.peerId !== myPeerId && payload?.text) {
          sceneRef.current?.setBubble(payload.text, payload.peerId);
        }
      })
      .on('broadcast', { event: 'furniture' }, ({ payload }) => {
        if (payload?.item) {
          setFurniture((prev) =>
            dedupeFurniturePositions(
              prev.map((f) => (f.id === payload.item.id ? payload.item : f))
            )
          );
        }
      })
      .on('broadcast', { event: 'move' }, ({ payload }) => {
        if (payload?.kind) sceneRef.current?.emote(payload.kind, payload.peerId);
      })
      .on('broadcast', { event: 'act' }, ({ payload }) => {
        if (payload?.kind) sceneRef.current?.doAction(payload.kind, 1);
      })
      .on('broadcast', { event: 'pet' }, ({ payload }) => {
        if (payload?.pet) {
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
  }, [roomCode, myPeerId, retry]);

  // Join the player list on entering the house, leave it on returning to the lobby
  useEffect(() => {
    if (!inHouse) selfRef.current = { grid_x: 22, grid_y: 20, action: 'idle', gait, carry: '' };
    if (!subscribedRef.current) return;
    if (inHouse) enterPresence();
    else void channelRef.current?.untrack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inHouse]);

  // Phaser boot
  useEffect(() => {
    if (!inHouse || !phaserContainerRef.current) return;

    const scene = new HouseScene();
    sceneRef.current = scene;

    const config = createGameConfig('phaser-house-root', [scene]);
    const game = new Phaser.Game(config);
    gameRef.current = game;

    scene.setCallbacks({
      onSelectFurniture: (item, x, y) => {
        if (item.item_type === 'bookshelf_classics') {
          setBookQuoteIndex((prev) => ((prev ?? -1) + 1) % CLASSIC_BOOK_QUOTES.length);
          return;
        }
        if (item.item_type === 'cinema_screen') {
          setShowTheater(true);
          window.dispatchEvent(new Event('theater-share'));
          return;
        }
        setActionMenu({ item, x, y });
      },
      onNearby: setNearby,
      onJump: () => move('jump'),
      onPetLucy: () => {
        playPurrSound();
        playMeowSound();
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
        if (isSupabaseConfigured) {
          void supabase.from('pet_state').upsert(updated);
        }
      },
      onMovePlayer: (gx, gy, action) => {
        selfRef.current = { ...selfRef.current, grid_x: gx, grid_y: gy, action };
        sendState();
      },
      onCarry: (carry) => {
        selfRef.current = { ...selfRef.current, carry };
        sendState();
      },
      onFurnitureMoved: (updatedItem) => {
        setFurniture((prev) => {
          const clash = prev.some(
            (f) =>
              f.id !== updatedItem.id &&
              f.grid_x === updatedItem.grid_x &&
              f.grid_y === updatedItem.grid_y &&
              f.item_type !== 'rug' &&
              updatedItem.item_type !== 'rug'
          );
          if (clash) return prev;
          return prev.map((f) => (f.id === updatedItem.id ? updatedItem : f));
        });
        channelRef.current?.send({
          type: 'broadcast',
          event: 'furniture',
          payload: { item: updatedItem },
        });
        if (isSupabaseConfigured) {
          void supabase.from('house_furniture').upsert({
            id: updatedItem.id,
            room: updatedItem.room,
            item_type: updatedItem.item_type,
            grid_x: updatedItem.grid_x,
            grid_y: updatedItem.grid_y,
            rotation: updatedItem.rotation,
            updated_at: new Date().toISOString(),
          });
        }
      },
      onRoomChange: (room) => setCurrentRoom(room),
    });

    scene.setAvatarConfig(avatar);
    scene.setGait(gait);
    scene.setFurniture(furniture);
    scene.updateRemotePlayers(remotePlayers.slice(0, MAX_PLAYERS - 1));
    scene.setDaytime(getWorldTimeState().isDaytime);
    if (theaterStreamRef.current) {
      scene.setTheaterStream(theaterStreamRef.current);
    }

    const clockInterval = window.setInterval(() => {
      scene.setDaytime(getWorldTimeState().isDaytime);
    }, 30000);

    return () => {
      window.clearInterval(clockInterval);
      game.destroy(true);
      gameRef.current = null;
      sceneRef.current = null;
    };
    // Only boot once per enter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inHouse]);

  useEffect(() => {
    sceneRef.current?.setFurniture(furniture);
  }, [furniture]);

  useEffect(() => {
    sceneRef.current?.setBuildMode(buildMode);
  }, [buildMode]);

  useEffect(() => {
    sceneRef.current?.setAvatarConfig(avatar);
  }, [avatar]);

  const handleTheaterStream = (stream: MediaStream | null, _source: 'local' | 'remote') => {
    theaterStreamRef.current = stream;
    sceneRef.current?.setTheaterStream(stream);
  };

  const move = (kind: string) => {
    sceneRef.current?.emote(kind);
    void channelRef.current?.send({ type: 'broadcast', event: 'move', payload: { kind, peerId: myPeerId } });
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
        connectedPlayers={remotePlayers.length}
        onEnterHouse={() => setInHouse(true)}
      />
    );
  }

  const currentQuote =
    bookQuoteIndex !== null ? CLASSIC_BOOK_QUOTES[bookQuoteIndex] : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#1e1b18]">
      <div id="phaser-house-root" ref={phaserContainerRef} className="w-full h-full" />

      <header className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none z-20">
        <div className="pointer-events-auto flex items-center gap-2 bg-[#1e1b18]/85 border border-amber-400/30 rounded-2xl px-3.5 py-2 backdrop-blur-md">
          <span className="text-xs sm:text-sm font-bold text-amber-100">
            Welcome to our Cozy Home — AJ &amp; Patricia, together always.
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">
            {offline && isSupabaseConfigured ? 'Reconnecting…' : ROOM_ZONES[currentRoom].name}
          </span>
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          <HeaderWallClock />
          <button
            type="button"
            onClick={() => setInHouse(false)}
            className="p-2.5 rounded-xl bg-[#1e1b18]/85 border border-amber-400/30 text-amber-100 hover:bg-amber-900/60"
            title="Back to Sunset Lobby"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Action menu */}
      <div id="action-bubble" className="absolute z-20 -translate-x-1/2 -translate-y-full flex flex-wrap justify-center gap-1 w-max max-w-[260px] p-1.5 rounded-2xl border-2 border-[#2a1810] bg-[#fff3d6] shadow-lg empty:hidden">
        {([['pet', 'Pet Lucy'], ['sit', 'Sit'], ['lie', 'Lie in bed'], ['cook', 'Cook'], ['hug', 'Hug'], ['cuddle', 'Cuddle'], ['kiss', 'Kiss'], ['pick', 'Pick up'], ['put', 'Put down']] as const).filter(([kind]) => nearby.includes(kind)).map(([kind, label]) => (
          <button
            key={kind}
            type="button"
            className="px-2 py-1 rounded-lg text-xs font-mono text-[#2a1810] hover:bg-amber-300"
            onClick={(e) => {
              e.currentTarget.blur();
              const scene = sceneRef.current;
              if (!scene) return;
              if (kind === 'pet') return scene.petLucy();
              if (kind === 'pick' || kind === 'put') return scene.carryItem();
              const done = scene.doAction(kind, kind === 'hug' || kind === 'kiss' || kind === 'cuddle' ? 0 : undefined);
              if (done && (kind === 'hug' || kind === 'kiss' || kind === 'cuddle')) {
                void channelRef.current?.send({ type: 'broadcast', event: 'act', payload: { kind } });
              }
            }}
          >
            {label}
          </button>
        ))}
        {ACTIVITIES.filter(([kind]) => nearby.includes(kind)).map(([kind, label]) => (
          <button key={kind} type="button" className="px-2 py-1 rounded-lg text-xs font-mono text-[#2a1810] hover:bg-amber-300" onClick={(e) => { e.currentTarget.blur(); sceneRef.current?.doAction(kind); }}>
            {label}
          </button>
        ))}
      </div>

      <div className="absolute top-16 right-3 z-30 flex flex-col flex-wrap-reverse content-end gap-1.5 max-h-[calc(100dvh-16rem)]">
        {['feed lucy', `gait: ${gait}`, 'jump', 'wave', 'dance', 'map', showEmotes ? 'less' : 'more', ...(showEmotes ? ['clap', 'cheer', 'point', 'stretch', 'shrug', 'laugh', 'love', 'sad', 'wow', 'shy', 'sit floor'] : [])].map((kind) => (
          <button
            key={kind}
            type="button"
            className="px-3 py-1.5 rounded-xl text-xs font-mono capitalize bg-[#1e1b18]/90 border border-amber-400/40 text-amber-100"
            onClick={(e) => {
              e.currentTarget.blur();
              if (kind.startsWith('gait')) {
                const gaits = ['walk', 'run', 'sneak', 'tired'];
                const next = gaits[(gaits.indexOf(gait) + 1) % gaits.length];
                setGait(next);
                selfRef.current = { ...selfRef.current, gait: next };
                sceneRef.current?.setGait(next);
                sendState();
              } else if (kind === 'more' || kind === 'less') {
                setShowEmotes(kind === 'more');
              } else if (kind === 'sit floor') {
                sceneRef.current?.doAction('floor');
              } else if (kind === 'feed lucy') {
                const problem = sceneRef.current?.feedLucy();
                if (problem) sceneRef.current?.setBubble(problem);
              } else if (kind === 'map') sceneRef.current?.toggleMap();
              else move(kind);
            }}
          >
            {kind}
          </button>
        ))}
      </div>

      <div className="dpad absolute right-3 bottom-24 z-30 grid-cols-3 gap-1 select-none touch-none">
        {([['▲', 0, -1, 2, 1], ['◀', -1, 0, 1, 2], ['▼', 0, 1, 2, 2], ['▶', 1, 0, 3, 2]] as const).map(([icon, dx, dy, col, row]) => (
          <button key={icon} type="button" aria-label={`Move ${icon}`} {...hold(dx, dy)} style={{ gridColumn: col, gridRow: row }} className="w-12 h-12 rounded-xl bg-[#1e1b18]/80 border border-amber-400/50 text-amber-100">
            {icon}
          </button>
        ))}
      </div>

      {actionMenu?.item.item_type === 'cinema_screen' && (
        <div
          className="absolute z-30 bg-[#1e1b18]/95 border border-amber-400/40 rounded-xl p-2 shadow-xl min-w-[140px]"
          style={{
            left: Math.min(actionMenu.x, window.innerWidth - 160),
            top: Math.min(actionMenu.y, window.innerHeight - 120),
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[11px] font-mono text-amber-100">
              {actionMenu.item.label || actionMenu.item.item_type.replace(/_/g, ' ')}
            </span>
            <button type="button" onClick={() => setActionMenu(null)} className="text-amber-200/70">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {actionMenu.item.item_type === 'cinema_screen' && (
            <button
              type="button"
              className="w-full text-left text-xs font-mono px-2 py-1.5 rounded-lg bg-purple-600 text-white hover:bg-purple-500"
              onClick={() => {
                setShowTheater(true);
                setActionMenu(null);
              }}
            >
              Open Theater &amp; Share
            </button>
          )}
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

      {/* Bottom toolbar */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-end justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className={showTheater ? '' : 'hidden'}>
            <TheaterCallControls
              myPeerId={myPeerId}
              remotePeerIds={remotePeerIds}
              onTheaterStream={handleTheaterStream}
              onCallChange={setInCall}
              onTalking={(who, talking) => sceneRef.current?.setTalking(who, talking)}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setBuildMode((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono border ${
                buildMode
                  ? 'bg-amber-500 text-[#1e1b18] border-amber-400'
                  : 'bg-[#1e1b18]/90 text-amber-100 border-amber-400/30'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" />
              {buildMode ? 'Build ON' : 'Build'}
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('cozy-call'))}
              className={`px-3 py-2 rounded-xl text-xs font-mono border ${
                inCall ? 'bg-rose-700 text-white border-rose-400' : 'bg-emerald-700 text-white border-emerald-400'
              }`}
            >
              {inCall ? '📞 Hang up' : '📞 Call'}
            </button>
            <button
              type="button"
              onClick={() => setShowTheater((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono border ${
                showTheater
                  ? 'bg-purple-600 text-white border-purple-400'
                  : 'bg-[#1e1b18]/90 text-amber-100 border-amber-400/30'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              Theater
            </button>
            <button
              type="button"
              onClick={() => setShowChat((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono bg-[#1e1b18]/90 text-amber-100 border border-amber-400/30"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Chat
            </button>
          </div>
        </div>

        {showChat && (
          <form
            onSubmit={sendChat}
            className="pointer-events-auto flex items-center gap-2 bg-[#1e1b18]/90 border border-amber-400/30 rounded-2xl px-3 py-2 w-full max-w-md"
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
    </div>
  );
}

/** If two items share a solid cell, nudge the later one to the nearest free tile */
function dedupeFurniturePositions(items: FurnitureItem[]): FurnitureItem[] {
  const taken = new Set<string>();
  const out: FurnitureItem[] = [];

  for (const raw of items) {
    const item = { ...raw };
    if (item.item_type === 'rug') {
      out.push(item);
      continue;
    }
    let key = `${item.grid_x},${item.grid_y}`;
    if (!taken.has(key)) {
      taken.add(key);
      out.push(item);
      continue;
    }
    // Spiral search for free cell
    let placed = false;
    for (let r = 1; r <= 6 && !placed; r++) {
      for (let dx = -r; dx <= r && !placed; dx++) {
        for (let dy = -r; dy <= r && !placed; dy++) {
          const x = item.grid_x + dx;
          const y = item.grid_y + dy;
          const k = `${x},${y}`;
          if (!taken.has(k)) {
            item.grid_x = x;
            item.grid_y = y;
            taken.add(k);
            out.push(item);
            placed = true;
          }
        }
      }
    }
    if (!placed) out.push(item);
  }
  return out;
}
