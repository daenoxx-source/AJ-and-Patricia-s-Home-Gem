import React, { useEffect, useRef, useState } from 'react';
import { drawAvatar } from '../game/pixelArt';
import { DoorOpen, Upload, Users } from 'lucide-react';
import { AvatarConfig } from '../types/game';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import { HeaderWallClock } from './HeaderWallClock';

interface LobbyProps {
  avatar: AvatarConfig;
  onChangeAvatar: (cfg: AvatarConfig) => void;
  roomCode: string;
  onChangeRoomCode: (code: string) => void;
  playerCode: string;
  onChangePlayerCode: (code: string) => void;
  onLoadProgress: () => void;
  onSaveProgress: () => void;
  progressStatus: string;
  connectedPlayers: number;
  onEnterHouse: () => void;
}

const SKIN_TONES = ['#f8d5c2', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
const HAIR_COLORS = ['#111111', '#2b1d16', '#6f4e37', '#d4a373', '#f2d16b', '#9b2226', '#d87ca6', '#b9b9b9'];
const PANTS_COLORS = ['#2b2d42', '#3f5f8a', '#6b4f3a', '#111111', '#d9cbb0'];
const EYE_COLORS = ['#2a1810', '#6f4e37', '#2f6690', '#3f7d4a', '#6b6b6b'];
const HAIR_STYLES = ['short', 'long', 'ponytail', 'bun', 'curly', 'spiky'] as const;
const SHIRT_COLORS = ['#f4a261', '#e76f51', '#2a9d8f', '#e9c46a', '#6d597a', '#d9577a', '#3a5a9b', '#f4ead2'];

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
  connectedPlayers,
  onEnterHouse,
}) => {
  const [uploading, setUploading] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = preview.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 64, 128);
    drawAvatar(ctx, avatar);
  }, [avatar]);

  const handleFaceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);

    try {
      const img = new Image();
      const reader = new FileReader();
      reader.onload = () => {
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);

      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
      });

      const canvas = document.createElement('canvas');
      const size = 40;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      // crop the middle square so the face isn't stretched
      const side = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      const pixelatedDataUrl = canvas.toDataURL('image/png');

      // the photo stays on this device; only the small pixel face is shared with your partner
      onChangeAvatar({
        ...avatar,
        faceDataUrl: pixelatedDataUrl,
        facePublicUrl: undefined,
        // starting colours taken from a head-and-shoulders photo; adjust below if needed
        hairColor: sample(ctx, 12, 1, 16, 6),
        skinTone: sample(ctx, 14, 19, 12, 8),
        shirtColor: sample(ctx, 8, 35, 24, 5),
      });
    } finally {
      setUploading(false);
    }
  };

  const roomFull = connectedPlayers >= 2;

  return (
    <div className="h-[100dvh] w-full bg-gradient-to-b from-[#2b193d] via-[#7c4d35] to-[#d99b52] flex flex-col justify-between p-4 sm:p-6 overflow-y-auto">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-[#1e1b18]/85 border border-amber-300/30 rounded-2xl px-4 py-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-amber-100 tracking-wide">
            Welcome to our Cozy House - AJ &amp; Patricia&apos;s
          </h1>
          <p className="text-xs text-amber-200/80 font-mono">
            2-Player Pixel Simulation
          </p>
        </div>
        <HeaderWallClock />
      </header>

      <main className="my-6 grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl w-full mx-auto items-center">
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
              disabled={roomFull}
              className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-[#1e1b18] font-bold px-4 py-2.5 rounded-2xl shadow-lg transition disabled:opacity-50"
            >
              <DoorOpen className="w-4 h-4" />
              {roomFull ? 'Room Full (2/2)' : 'Enter Door'}
            </button>
          </div>
        </div>

        <div className="bg-[#1e1b18]/90 border border-amber-300/30 rounded-3xl p-5 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-amber-100">Avatar &amp; Face Pixelator</h2>
            <span className="inline-flex items-center gap-1 text-xs font-mono px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-200">
              <Users className="w-3.5 h-3.5" /> {Math.min(connectedPlayers, 2)}/2 Inside
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl border-2 border-amber-400 bg-[#2b2623] flex items-center justify-center overflow-hidden shrink-0">
              <canvas ref={preview} width={64} height={128} aria-label="Your character" className="h-[72px] w-9 pixel-canvas" />
            </div>
            <div className="flex-1 space-y-2">
              <input
                type="text"
                value={avatar.name}
                onChange={(e) => onChangeAvatar({ ...avatar, name: e.target.value })}
                placeholder="Your name (e.g. AJ or Patricia)"
                className="w-full bg-black/40 border border-amber-300/30 rounded-xl px-3 py-2 text-sm text-amber-50 focus:outline-none focus:border-amber-400"
              />
              <label className="inline-flex items-center gap-2 text-xs font-mono bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 px-3 py-2 rounded-xl cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Pixelating...' : 'Upload Face Photo'}
                <input type="file" accept="image/*" onChange={handleFaceUpload} className="hidden" />
              </label>
              {avatar.faceDataUrl && (
                <button
                  type="button"
                  onClick={() => onChangeAvatar({ ...avatar, faceDataUrl: undefined, facePublicUrl: undefined })}
                  className="ml-2 text-xs font-mono text-amber-200 underline"
                >
                  Remove photo
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2 text-xs font-mono">
            {(
              [
                ['Skin', 'skinTone', SKIN_TONES],
                ['Hair', 'hairColor', HAIR_COLORS],
                ['Eyes', 'eyeColor', EYE_COLORS],
                ['Top', 'shirtColor', SHIRT_COLORS],
                ['Pants', 'pantsColor', PANTS_COLORS],
              ] as const
            ).map(([label, field, colors]) => (
              <div key={field} className="flex items-center gap-2">
                <span className="w-12 shrink-0 text-amber-300/80">{label}</span>
                <div className="flex flex-wrap gap-1.5">
                  {colors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`${label} ${c}`}
                      onClick={() => onChangeAvatar({ ...avatar, [field]: c })}
                      className={`w-6 h-6 rounded-full border-2 ${avatar[field] === c ? 'border-white scale-110' : 'border-white/20'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-1.5">
              {HAIR_STYLES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChangeAvatar({ ...avatar, hairStyle: s })}
                  className={`px-2 py-1 rounded-lg capitalize ${(avatar.hairStyle ?? 'short') === s ? 'bg-amber-500 text-[#1e1b18]' : 'bg-amber-500/20 text-amber-200'}`}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['glasses', 'beard', 'dress'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => onChangeAvatar({ ...avatar, [k]: !avatar[k] })}
                  className={`px-2 py-1 rounded-lg capitalize ${avatar[k] ? 'bg-amber-500 text-[#1e1b18]' : 'bg-amber-500/20 text-amber-200'}`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-amber-300/15">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono text-amber-300/90">Personal Code (Saves Progress)</span>
              {progressStatus && (
                <span className="text-[10px] font-mono text-emerald-300">{progressStatus}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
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
                className="px-3 py-2 rounded-xl text-xs font-mono bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/30 shrink-0"
              >
                Save
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <input
              type="text"
              value={roomCode}
              onChange={(e) => onChangeRoomCode(e.target.value.toUpperCase())}
              placeholder="ROOM CODE"
              className="w-36 bg-black/40 border border-amber-300/30 rounded-xl px-3 py-2.5 text-sm font-mono text-amber-100"
            />
            <button
              onClick={onEnterHouse}
              disabled={roomFull}
              className="flex-1 bg-amber-500 hover:bg-amber-400 text-[#1e1b18] font-bold py-2.5 px-4 rounded-xl transition disabled:opacity-50"
            >
              {roomFull ? 'Room Full (2/2)' : 'Enter Cozy House'}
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
