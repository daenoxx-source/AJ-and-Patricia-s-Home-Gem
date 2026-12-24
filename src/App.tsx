import React, { useEffect, useMemo, useRef, useState } from 'react';
import Phaser from 'phaser';
import { BookOpen, Film, Hammer, LogOut, MessageSquare, Send, Sparkles } from 'lucide-react';
import { AvatarConfig, FurnitureItem, PetState, PlayerAction, PlayerPresenceState, RoomId } from './types/game';
import { CLASSIC_BOOK_QUOTES, DEFAULT_FURNITURE, ROOM_ZONES } from './data/defaultHouse';
import { createGameConfig } from './game/phaserConfig';
import { HouseScene } from './game/HouseScene';
import { Lobby } from './components/Lobby';
import { HeaderWallClock } from './components/HeaderWallClock';
import { TheaterCallControls } from './components/TheaterCallControls';
import { isSupabaseConfigured, supabase } from './lib/supabaseClient';
import { getWorldTimeState } from './utils/worldClocks';
import { playMeowSound, playPurrSound } from './utils/soundEffects';

export default function App() {
  const [inHouse, setInHouse] = useState(false);
  const [roomCode, setRoomCode] = useState('COZY-2P');
  const [avatar, setAvatar] = useState<AvatarConfig>({
    name: 'AJ',
    skinTone: '#f1c27d',
    hairColor: '#2b1d16',
    shirtColor: '#f4a261',
    pantsColor: '#2b2d42',
  });

  const [furniture, setFurniture] = useState<FurnitureItem[]>(DEFAULT_FURNITURE);
  const [petState, setPetState] = useState<PetState>({
    id: 'lucy',
    grid_x: 11,
    grid_y: 8,
    mood: 'happy',
    last_petted_at: new Date().toISOString(),
  });

  const [buildMode, setBuildMode] = useState(false);
  const [currentRoom, setCurrentRoom] = useState<RoomId>('living');
  const [chatInput, setChatInput] = useState('');
  const [showChat, setShowChat] = useState(true);
  const [showTheater, setShowTheater] = useState(false);
  const [bookQuoteIndex, setBookQuoteIndex] = useState<number | null>(null);
  const [actionMenu, setActionMenu] = useState<{ item: FurnitureItem; x: number; y: number } | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<PlayerPresenceState[]>([]);

  const myPeerId = useMemo(() => `cozy-${Math.random().toString(36).slice(2, 8)}`, []);
  const phaserContainerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<HouseScene | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    supabase
      .from('house_furniture')
      .select('*')
      .then(({ data }) => {
        if (data && data.length > 0) {
          setFurniture((prev) =>
            prev.map((def) => {
              const found = data.find((row: { id: string; grid_x: number; grid_y: number; rotation: number }) => row.id === def.id);
              return found ? { ...def, grid_x: found.grid_x, grid_y: found.grid_y, rotation: found.rotation } : def;
            })
          );
        }
      });

    const channel = supabase.channel(`room:${roomCode}`, {
      config: { presence: { key: myPeerId } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const others: PlayerPresenceState[] = [];
        Object.entries(state).forEach(([key, metas]) => {
          if (key === myPeerId) return;
          const latest = (metas as unknown as PlayerPresenceState[])[0];
          if (latest) others.push(latest);
        });
        setRemotePlayers(others.slice(0, 1));
        sceneRef.current?.updateRemotePlayers(others.slice(0, 1));
      })
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        if (payload?.peerId !== myPeerId && payload?.text) {
          sceneRef.current?.setBubble(`${payload.name}: ${payload.text}`);
        }
      })
      .on('broadcast', { event: 'furniture' }, ({ payload }) => {
        if (payload?.item) {
          setFurniture((prev) => prev.map((f) => (f.id === payload.item.id ? payload.item : f)));
        }
      })
      .on('broadcast', { event: 'pet' }, ({ payload }) => {
        if (payload?.pet) {
          setPetState(payload.pet);
          sceneRef.current?.setPetState(payload.pet);
          sceneRef.current?.spawnHeartBurst(520, 260);
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            peerId: myPeerId,
            config: avatar,
            room: currentRoom,
            grid_x: 10,
            grid_y: 9,
            action: 'idle',
          });
        }
      });

    channelRef.current = channel;
    return () => {
      channel.unsubscribe();
    };
  }, [roomCode, myPeerId]);

  useEffect(() => {
    if (!inHouse || !phaserContainerRef.current) return;

    const scene = new HouseScene();
    sceneRef.current = scene;

    const config = createGameConfig('phaser-house-root', [scene]);
    const game = new Phaser.Game(config);
    gameRef.current = game;

    const clockInterval = window.setInterval(() => {
      scene.setDaytime(getWorldTimeState().isDaytime);
    }, 30000);

    game.events.once('ready', () => {
      scene.scene.restart({
        furniture,
        avatar,
        pet: petState,
        isDaytime: getWorldTimeState().isDaytime,
        callbacks: {
          onSelectFurniture: (item: FurnitureItem, x: number, y: number) => {
            if (item.item_type === 'bookshelf_classics') {
              setBookQuoteIndex((prev) => ((prev ?? -1) + 1) % CLASSIC_BOOK_QUOTES.length);
              return;
            }
            setActionMenu({ item, x, y });
          },
          onPetLucy: () => {
            playPurrSound();
            playMeowSound();
            const updated: PetState = {
              ...petState,
              mood: 'purring',
              last_petted_at: new Date().toISOString(),
            };
            setPetState(updated);
            channelRef.current?.send({ type: 'broadcast', event: 'pet', payload: { pet: updated } });
            if (isSupabaseConfigured) {
              supabase.from('pet_state').upsert(updated);
            }
          },
          onMovePlayer: (gx: number, gy: number, action: PlayerAction) => {
            channelRef.current?.track({
              peerId: myPeerId,
              config: avatar,
              room: currentRoom,
              grid_x: gx,
              grid_y: gy,
              action,
            });
          },
          onFurnitureMoved: (updatedItem: FurnitureItem) => {
            setFurniture((prev) => prev.map((f) => (f.id === updatedItem.id ? updatedItem : f)));
            channelRef.current?.send({ type: 'broadcast', event: 'furniture', payload: { item: updatedItem } });
            if (isSupabaseConfigured) {
              supabase.from('house_furniture').upsert({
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
          onRoomChange: (room: RoomId) => setCurrentRoom(room),
        },
      });
    });

    return () => {
      window.clearInterval(clockInterval);
      game.destroy(true);
      gameRef.current = null;
      sceneRef.current = null;
    };
  }, [inHouse]);

  useEffect(() => {
    sceneRef.current?.setFurniture(furniture);
  }, [furniture]);

  useEffect(() => {
    sceneRef.current?.setBuildMode(buildMode);
  }, [buildMode]);

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    sceneRef.current?.setBubble(`${avatar.name}: ${text}`);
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
        connectedPlayers={remotePlayers.length + 1}
        onEnterHouse={() => setInHouse(true)}
      />
    );
  }

  const currentQuote = bookQuoteIndex !== null ? CLASSIC_BOOK_QUOTES[bookQuoteIndex] : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#1e1b18]">
      <div id="phaser-house-root" ref={phaserContainerRef} className="w-full h-full" />

      <header className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none z-20">
        <div className="pointer-events-auto flex items-center gap-2 bg-[#1e1b18]/85 border border-amber-400/30 rounded-2xl px-3.5 py-2 backdrop-blur-md">
          <span className="text-xs sm:text-sm font-bold text-amber-100">
            Welcome to our Cozy Home — AJ &amp; Patricia, together always.
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">
            {ROOM_ZONES[currentRoom].name}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <HeaderWallClock />
          <button
            onClick={() => setInHouse(false)}
            className="p-2.5 rounded-xl bg-[#1e1b18]/85 border border-amber-400/30 text-amber-100 hover:bg-amber-900/60"
            title="Back to Sunset Lobby"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {actionMenu && (
        <div
          style={{ left: Math.min(actionMenu.x, window.innerWidth - 180), top: Math.min(actionMenu.y, window.innerHeight - 180) }}
          className="fixed z-30 bg-[#1e1b18]/95 border border-amber-400/50 rounded-2xl p-2 shadow-2xl w-44 space-y-1"
        >
          <div className="text-[11px] font-mono text-amber-300 px-2 py-1 border-b border-white/10">
            {actionMenu.item.label}
          </div>
          {actionMenu.item.actions.map((act) => (
            <button
              key={act}
              onClick={() => {
                sceneRef.current?.walkTo(actionMenu.item.grid_x, actionMenu.item.grid_y + 1, act);
                setActionMenu(null);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-mono text-amber-50 hover:bg-amber-500/30 capitalize"
            >
              {act}
            </button>
          ))}
          <button
            onClick={() => setActionMenu(null)}
            className="w-full text-left px-2.5 py-1 rounded-lg text-[11px] font-mono text-rose-300 hover:bg-white/10"
          >
            Cancel
          </button>
        </div>
      )}

      {currentQuote && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 max-w-md w-[90%] bg-[#2b1d16]/95 border-2 border-amber-400/60 rounded-2xl p-4 shadow-2xl">
          <div className="flex items-center justify-between text-xs font-mono text-amber-300 mb-1">
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" /> {currentQuote.title}
            </span>
            <button onClick={() => setBookQuoteIndex(null)} className="text-amber-100 hover:text-rose-300">
              ✕
            </button>
          </div>
          <p className="text-sm text-amber-50 italic">{currentQuote.quote}</p>
          <p className="text-xs font-mono text-amber-200/80 mt-2 text-right">— {currentQuote.author}</p>
        </div>
      )}

      {showTheater && (
        <div className="fixed bottom-20 right-3 z-30">
          <TheaterCallControls myPeerId={myPeerId} remotePeerIds={remotePlayers.map((p) => p.peerId)} />
        </div>
      )}

      <div className="fixed bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 bg-[#1e1b18]/90 border border-amber-400/30 rounded-2xl p-1.5 backdrop-blur-md">
          <button
            onClick={() => setBuildMode((b) => !b)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono ${buildMode ? 'bg-amber-500 text-[#1e1b18] font-bold' : 'text-amber-100 hover:bg-white/10'}`}
          >
            <Hammer className="w-3.5 h-3.5" /> {buildMode ? 'Done Moving' : 'Move Furniture'}
          </button>
          <button
            onClick={() => {
              playPurrSound();
              sceneRef.current?.spawnHeartBurst(520, 260);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono text-amber-100 hover:bg-white/10"
          >
            <Sparkles className="w-3.5 h-3.5 text-rose-400" /> Pet Lucy
          </button>
          <button
            onClick={() => setShowTheater((s) => !s)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono ${showTheater ? 'bg-purple-600 text-white' : 'text-amber-100 hover:bg-white/10'}`}
          >
            <Film className="w-3.5 h-3.5" /> Theater &amp; Call
          </button>
          <button
            onClick={() => setShowChat((s) => !s)}
            className="p-2 rounded-xl text-amber-100 hover:bg-white/10"
            title="Toggle Chat"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
        </div>

        {showChat && (
          <form
            onSubmit={sendChat}
            className="pointer-events-auto flex items-center gap-1.5 bg-[#1e1b18]/90 border border-amber-400/30 rounded-2xl p-1.5 backdrop-blur-md flex-1 max-w-sm"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Say something (speech bubble above head)..."
              className="flex-1 bg-transparent px-2.5 py-1.5 text-xs text-amber-50 focus:outline-none"
            />
            <button type="submit" className="p-2 rounded-xl bg-amber-500 text-[#1e1b18] hover:bg-amber-400">
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
