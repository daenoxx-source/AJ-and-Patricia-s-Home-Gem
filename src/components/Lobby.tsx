import React, { useEffect, useRef, useState } from 'react';
import { DoorOpen, RotateCcw, Upload, Users } from 'lucide-react';
import { AvatarConfig } from '../types/game';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import { HeaderWallClock } from './HeaderWallClock';
import { DEFAULT_LOOKS, renderStyledSprite, whoFromConfig } from '../game/avatarRenderer';
import { SPRITE_ATLAS } from '../game/spriteAtlas';
import { isPersonality, personalityFor } from '../game/personality';

interface LobbyProps {
  avatar: AvatarConfig;
  onChangeAvatar: React.Dispatch<React.SetStateAction<AvatarConfig>>;
  roomCode: string;
  onChangeRoomCode: (code: string) => void;
  playerCode: string;
  onChangePlayerCode: (code: string) => void;
  onLoadProgress: () => void;
  onSaveProgress: () => void;
  progressStatus: string;
  homeReady: boolean;
  connectedPlayers: number;
  onEnterHouse: () => void;
}

const SKIN_TONES = ['#f8d5c2', '#efc596', '#e0ac69', '#c68642', '#8d5524'];
const HAIR_COLORS = ['#1e1b18', '#363430', '#70452e', '#6f4e37', '#d4a373', '#f2d16b', '#9b2226', '#d87ca6', '#b9b9b9'];
const JACKET_COLORS = ['#736848', '#89492f', '#3a5a9b', '#2a9d8f', '#6d597a', '#9b2226', '#2b2d42', '#d4a373'];
const SHIRT_COLORS = ['#edc9a8', '#f4ead2', '#ad6848', '#f4a261', '#e76f51', '#2a9d8f', '#e9c46a', '#d9577a'];
const PANTS_COLORS = ['#303a4a', '#4e372c', '#2b2d42', '#3f5f8a', '#6b4f3a', '#1e1b18', '#d9cbb0'];
const SHOE_COLORS = ['#70452e', '#2b1d16', '#1e1b18', '#8d5524', '#5c4033', '#b9b9b9'];

/** middle (median) colour of an area, so that stray pixels don't skew it */
function sample(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const d = ctx.getImageData(x, y, w, h).data;
  const hex = [0, 1, 2].map((channel) => {
    const values: number[] = [];
    for (let i = channel; i < d.length; i += 4) values.push(d[i]);
    values.sort((a, b) => a - b);
    return values[values.length >> 1].toString(16).padStart(2, '0');
  });
  return `#${hex.join('')}`;
}

export const Lobby: React.FC<LobbyProps> = ({
  avatar,
  onChangeAvatar,
  roomCode,
  onChangeRoomCode,
  playerCode,
  onChangePlayerCode,
  onLoadProgress,
  onSaveProgress,
  progressStatus,
  homeReady,
  connectedPlayers,
  onEnterHouse,
}) => {
  const [uploading, setUploading] = useState(false);
  const [pixelSize, setPixelSize] = useState(28);
  const [sheetImg, setSheetImg] = useState<HTMLImageElement | null>(null);
  const [facing, setFacing] = useState<'down' | 'left' | 'right' | 'up'>('down');
  const [rawFaceSrc, setRawFaceSrc] = useState<string | null>(null);
  const preview = useRef<HTMLCanvasElement>(null);

  const who = whoFromConfig(avatar);
  const frameName = `${who}_${facing}`;
  const frameRect = SPRITE_ATLAS[frameName] ?? SPRITE_ATLAS.aj_down;

  // Load the exact sprites.png used inside the house
  useEffect(() => {
    const img = new Image();
    img.src = '/sprites.png';
    img.onload = () => setSheetImg(img);
  }, []);

  // Re-render live preview matching the in-game avatar exactly
  useEffect(() => {
    const canvas = preview.current;
    if (!canvas || !sheetImg) return;
    canvas.width = frameRect[2];
    canvas.height = frameRect[3];
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const draw = () => renderStyledSprite(ctx, sheetImg, frameName, avatar, draw);
    draw();
  }, [avatar, sheetImg, frameName, frameRect]);

  const pixelateFaceFromSrc = async (src: string, size: number) => {
    const img = new Image();
    img.src = src;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject();
    });
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const side = Math.min(img.width, img.height);
    ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
    return {
      url: canvas.toDataURL('image/png'),
      hair: sample(ctx, Math.round(size * 0.3), 1, Math.round(size * 0.4), Math.max(2, Math.round(size * 0.15))),
      skin: sample(ctx, Math.round(size * 0.35), Math.round(size * 0.48), Math.round(size * 0.3), Math.max(2, Math.round(size * 0.2))),
    };
  };

  const handleFaceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve) => {
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
      });
      setRawFaceSrc(dataUrl);
      const res = await pixelateFaceFromSrc(dataUrl, pixelSize);
      onChangeAvatar((current) => ({
        ...current,
        faceDataUrl: res.url,
        facePublicUrl: undefined,
        hairColor: res.hair,
        skinTone: res.skin,
      }));
    } finally {
      setUploading(false);
    }
  };

  const handlePixelSizeChange = async (size: number) => {
    setPixelSize(size);
    if (!rawFaceSrc) return;
    const res = await pixelateFaceFromSrc(rawFaceSrc, size);
    onChangeAvatar((current) => ({
      ...current,
      faceDataUrl: res.url,
      facePublicUrl: undefined,
    }));
  };

  const applyPreset = (preset: 'aj' | 'pat') => {
    const def = DEFAULT_LOOKS[preset];
    onChangeAvatar({
      ...avatar,
      name: preset === 'pat' ? (avatar.name.trim().toLowerCase().startsWith('p') ? avatar.name : 'Patricia') : (avatar.name.trim().toLowerCase().startsWith('p') ? 'AJ' : avatar.name || 'AJ'),
      skinTone: def.skinTone,
      hairColor: def.hairColor,
      shirtColor: def.shirtColor,
      jacketColor: def.jacketColor,
      pantsColor: def.pantsColor,
      shoeColor: def.shoeColor,
      faceDataUrl: undefined,
      facePublicUrl: undefined,
      glasses: false,
      beard: false,
    });
    setRawFaceSrc(null);
  };

  const resetOutfit = () => {
    const def = DEFAULT_LOOKS[who];
    onChangeAvatar({
      ...avatar,
      skinTone: def.skinTone,
      hairColor: def.hairColor,
      shirtColor: def.shirtColor,
      jacketColor: def.jacketColor,
      pantsColor: def.pantsColor,
      shoeColor: def.shoeColor,
      glasses: false,
      beard: false,
      faceDataUrl: undefined,
      facePublicUrl: undefined,
    });
    setRawFaceSrc(null);
  };

  const roomFull = connectedPlayers >= 3;

  return (
    <div className="h-[100dvh] w-full bg-gradient-to-b from-[#2b193d] via-[#7c4d35] to-[#d99b52] flex flex-col justify-between p-4 sm:p-6 overflow-y-auto">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-[#1e1b18]/85 border border-amber-300/30 rounded-2xl px-4 py-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-amber-100 tracking-wide">
            Welcome to our Cozy House - AJ &amp; Patricia&apos;s
          </h1>
          <p className="text-xs text-amber-200/80 font-mono">
            3-Player Pixel Simulation
          </p>
        </div>
        <HeaderWallClock />
      </header>

      <main className="my-5 grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl w-full mx-auto items-center">
        <div className="relative rounded-3xl overflow-hidden border-4 border-amber-200/70 shadow-2xl bg-[#3d2c2e] aspect-[16/10] flex flex-col justify-end p-5">
          <img
            src="/lobby-cottage.webp"
            alt="Pixel-art cottage lobby by the sunset beach"
            decoding="async"
            loading="eager"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
            className="absolute inset-0 w-full h-full object-cover pixel-canvas"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1e1b18]/65 via-transparent to-transparent" />
          <div className="relative z-10 flex items-end justify-end">
            <button
              onClick={onEnterHouse}
              disabled={roomFull || !homeReady}
              className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-[#1e1b18] font-bold px-4 py-2.5 rounded-2xl shadow-lg transition disabled:opacity-50"
            >
              <DoorOpen className="w-4 h-4" />
              {roomFull ? 'Room Full (3/3)' : !homeReady ? 'Load a home code first' : 'Enter Door'}
            </button>
          </div>
        </div>

        <div className="bg-[#1e1b18]/92 border border-amber-300/30 rounded-3xl p-5 space-y-3.5 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-amber-100">Avatar &amp; Face Pixelator</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={resetOutfit}
                className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-300/25"
                title="Reset to default sprite look"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
              <span className="inline-flex items-center gap-1 text-xs font-mono px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-200">
                <Users className="w-3.5 h-3.5" /> {Math.min(connectedPlayers, 3)}/3 Inside
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex flex-col items-center gap-1 shrink-0">
              <div className="w-[84px] h-[112px] rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-[#3d2e24] to-[#261e18] flex items-center justify-center overflow-hidden shadow-inner">
                <canvas
                  ref={preview}
                  width={frameRect[2]}
                  height={frameRect[3]}
                  aria-label="Your in-game character preview"
                  className="h-[100px] w-auto pixel-canvas"
                />
              </div>
              <div className="flex gap-1">
                {(['left', 'down', 'up', 'right'] as const).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => setFacing(dir)}
                    className={`w-5 h-5 rounded text-[9px] font-mono flex items-center justify-center ${
                      facing === dir ? 'bg-amber-500 text-[#1e1b18] font-bold' : 'bg-amber-500/15 text-amber-200/80 hover:bg-amber-500/30'
                    }`}
                    title={`Turn ${dir}`}
                  >
                    {dir === 'left' ? '◀' : dir === 'right' ? '▶' : dir === 'up' ? '▲' : '▼'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-2 min-w-0">
              <div className="flex gap-1.5">
                {(['aj', 'pat'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition ${
                      who === p ? 'bg-amber-500 text-[#1e1b18]' : 'bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    }`}
                  >
                    {p === 'aj' ? 'AJ' : 'Patricia'}
                  </button>
                ))}
                <input
                  type="text"
                  value={avatar.name}
                  onChange={(e) => onChangeAvatar({ ...avatar, name: e.target.value })}
                  placeholder="Your name"
                  className="flex-1 min-w-0 bg-black/40 border border-amber-300/30 rounded-xl px-2.5 py-1 text-sm text-amber-50 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-mono bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 px-3 py-1.5 rounded-xl cursor-pointer border border-amber-300/25">
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Pixelating...' : 'Upload Face Photo'}
                  <input type="file" accept="image/*" onChange={handleFaceUpload} className="hidden" />
                </label>
                {avatar.faceDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setRawFaceSrc(null);
                      onChangeAvatar({ ...avatar, faceDataUrl: undefined, facePublicUrl: undefined });
                    }}
                    className="text-[11px] font-mono text-amber-200/90 underline hover:text-amber-100"
                  >
                    Remove
                  </button>
                )}
              </div>

              {rawFaceSrc && (
                <div className="flex items-center gap-2 text-[10px] font-mono text-amber-200/80">
                  <span>Pixel detail</span>
                  <input
                    type="range"
                    min={16}
                    max={48}
                    step={4}
                    value={pixelSize}
                    onChange={(e) => void handlePixelSizeChange(Number(e.target.value))}
                    className="w-24 accent-amber-400"
                  />
                  <span>{pixelSize}px</span>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px] font-mono">
                {(['glasses', 'beard'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onChangeAvatar({ ...avatar, [k]: !avatar[k] })}
                    className={`px-2 py-0.5 rounded-lg capitalize border transition ${
                      avatar[k]
                        ? 'bg-amber-500 text-[#1e1b18] border-amber-400 font-bold'
                        : 'bg-amber-500/15 text-amber-200 border-amber-300/20'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-mono text-amber-200">
            Personality
            <select
              aria-label="Personality"
              value={personalityFor(avatar)}
              onChange={(event) => {
                if (isPersonality(event.target.value)) onChangeAvatar({ ...avatar, personality: event.target.value });
              }}
              className="rounded-lg border border-amber-300/30 bg-[#2a1c13] px-2 py-1 text-amber-100"
            >
              <option value="playful">Playful</option>
              <option value="calm">Calm</option>
              <option value="affectionate">Affectionate</option>
              <option value="curious">Curious</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs font-mono text-amber-200">
            <input type="checkbox" checked={avatar.autonomous !== false}
              onChange={(event) => onChangeAvatar({ ...avatar, autonomous: event.target.checked })}
              className="accent-amber-500" />
            Allow independent idle activities
          </label>

          <div className="space-y-1.5 text-[11px] font-mono">
            {(
              [
                ['Skin', 'skinTone', SKIN_TONES],
                ['Hair', 'hairColor', HAIR_COLORS],
                [who === 'aj' ? 'Jacket' : 'Outer', 'jacketColor', JACKET_COLORS],
                ['Shirt', 'shirtColor', SHIRT_COLORS],
                ['Pants', 'pantsColor', PANTS_COLORS],
                ['Shoes', 'shoeColor', SHOE_COLORS],
              ] as const
            ).map(([label, field, colors]) => (
              <div key={field} className="flex items-center gap-2">
                <span className="w-12 shrink-0 text-amber-300/80">{label}</span>
                <div className="flex flex-wrap gap-1">
                  {colors.map((c) => {
                    const active = (avatar[field] ?? DEFAULT_LOOKS[who][field]).toLowerCase() === c.toLowerCase();
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-label={`${label} ${c}`}
                        onClick={() => onChangeAvatar({ ...avatar, [field]: c })}
                        className={`w-5 h-5 rounded-full border-2 transition ${
                          active ? 'border-white scale-110 shadow' : 'border-white/20 hover:border-white/60'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 pt-2 border-t border-amber-300/15">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono text-amber-300/90">Personal Home Code (Saves Progress)</span>
              {progressStatus && (
                <span role="status" className="text-[10px] font-mono text-emerald-300">{progressStatus}</span>
              )}
            </div>
            <p className="text-[10px] font-mono text-amber-200/70">
              Share both the home code and room code to play in the same house.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                name="personal-progress-code"
                autoComplete="off"
                value={playerCode}
                onChange={(e) => onChangePlayerCode(e.target.value.toUpperCase())}
                placeholder="MY-CODE"
                className="flex-1 min-w-0 bg-black/40 border border-amber-300/30 rounded-xl px-3 py-2 text-xs font-mono text-amber-100 focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={onLoadProgress}
                className="px-3 py-2 rounded-xl text-xs font-mono bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 border border-amber-300/30 shrink-0"
              >
                Load
              </button>
              <button
                type="button"
                onClick={onSaveProgress}
                disabled={!homeReady}
                className="px-3 py-2 rounded-xl text-xs font-mono bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/30 shrink-0"
              >
                Save
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <input
              type="text"
              name="cozy-room-code"
              autoComplete="off"
              value={roomCode}
              onChange={(e) => onChangeRoomCode(e.target.value.toUpperCase())}
              placeholder="ROOM CODE"
              className="w-36 bg-black/40 border border-amber-300/30 rounded-xl px-3 py-2.5 text-sm font-mono text-amber-100"
            />
            <button
              onClick={onEnterHouse}
              disabled={roomFull || !homeReady}
              className="flex-1 bg-amber-500 hover:bg-amber-400 text-[#1e1b18] font-bold py-2.5 px-4 rounded-xl transition disabled:opacity-50"
            >
              {roomFull ? 'Room Full (3/3)' : !homeReady ? 'Load a home code first' : 'Enter Cozy House'}
            </button>
          </div>
        </div>
      </main>

      <footer className="text-center text-xs font-mono text-amber-100/80">
        {isSupabaseConfigured ? 'Supabase Realtime Connected' : 'Running in Local Offline Mode (Add Supabase keys in Render for 2-player sync)'}
      </footer>
    </div>
  );
};
