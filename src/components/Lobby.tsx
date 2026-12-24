import React, { useState } from 'react';
import { DoorOpen, Upload, Users } from 'lucide-react';
import { AvatarConfig } from '../types/game';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { HeaderWallClock } from './HeaderWallClock';

interface LobbyProps {
  avatar: AvatarConfig;
  onChangeAvatar: (cfg: AvatarConfig) => void;
  roomCode: string;
  onChangeRoomCode: (code: string) => void;
  connectedPlayers: number;
  onEnterHouse: () => void;
}

const SKIN_TONES = ['#f8d5c2', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
const HAIR_COLORS = ['#2b1d16', '#6f4e37', '#d4a373', '#9b2226', '#4a4e69'];
const SHIRT_COLORS = ['#f4a261', '#e76f51', '#2a9d8f', '#e9c46a', '#6d597a'];

export const Lobby: React.FC<LobbyProps> = ({
  avatar,
  onChangeAvatar,
  roomCode,
  onChangeRoomCode,
  connectedPlayers,
  onEnterHouse,
}) => {
  const [uploading, setUploading] = useState(false);
  const [lobbyImageFailed, setLobbyImageFailed] = useState(false);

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
      const size = 24;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, size, size);
      const pixelatedDataUrl = canvas.toDataURL('image/png');

      let facePublicUrl: string | undefined;
      if (isSupabaseConfigured) {
        const path = `faces/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true });
        if (!error) {
          const { data } = supabase.storage.from('avatars').getPublicUrl(path);
          facePublicUrl = data.publicUrl;
        }
      }

      onChangeAvatar({
        ...avatar,
        faceDataUrl: pixelatedDataUrl,
        facePublicUrl,
      });
    } finally {
      setUploading(false);
    }
  };

  const roomFull = connectedPlayers >= 2;

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-[#2b193d] via-[#7c4d35] to-[#d99b52] flex flex-col justify-between p-4 sm:p-6 overflow-y-auto">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-[#1e1b18]/85 backdrop-blur-md border border-amber-300/30 rounded-2xl px-4 py-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-amber-100 tracking-wide">
            Welcome to our Cozy Home — AJ &amp; Patricia, together always.
          </h1>
          <p className="text-xs text-amber-200/80 font-mono">
            Cottage Porch, Beach &amp; Sunset Lobby · 2-Player Pixel Simulation
          </p>
        </div>
        <HeaderWallClock />
      </header>

      <main className="my-6 grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl w-full mx-auto items-center">
        <div className="relative rounded-3xl overflow-hidden border-4 border-amber-200/70 shadow-2xl bg-[#3d2c2e] aspect-[16/10] flex flex-col justify-end p-5">
          {!lobbyImageFailed ? (
            <img
              src="/lobby-cottage.jpg"
              alt="Pixel-art cottage lobby by the sunset beach"
              onError={() => setLobbyImageFailed(true)}
              className="absolute inset-0 w-full h-full object-cover pixel-canvas"
            />
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-b from-[#ff7b54] via-[#ffb26b] to-[#ffd56b]" />
              <div className="absolute top-8 right-12 w-16 h-16 rounded-full bg-amber-100 shadow-[0_0_40px_#fef08a]" />
            </>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#1e1b18]/75 via-transparent to-[#1e1b18]/15" />
          <div className="relative z-10 flex items-end justify-between gap-3">
            <div className="bg-[#2b1d16]/90 border border-amber-300/40 rounded-2xl px-3.5 py-2 text-xs font-mono text-amber-100">
              ✦ Cottage Porch, Beach &amp; Sunset · Click Door to Enter ✦
            </div>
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
              <Users className="w-3.5 h-3.5" /> {Math.min(connectedPlayers, 2)}/2 Players
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl border-2 border-amber-400 bg-[#2b2623] flex items-center justify-center overflow-hidden shrink-0">
              {avatar.faceDataUrl ? (
                <img src={avatar.faceDataUrl} alt="Pixel face" className="w-full h-full object-cover pixel-canvas" />
              ) : (
                <div
                  className="w-12 h-12 rounded-full border-2 border-amber-950"
                  style={{ backgroundColor: avatar.skinTone }}
                />
              )}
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
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs font-mono">
            <div>
              <div className="text-amber-300/80 mb-1">Skin</div>
              <div className="flex gap-1.5">
                {SKIN_TONES.map((c) => (
                  <button
                    key={c}
                    onClick={() => onChangeAvatar({ ...avatar, skinTone: c })}
                    className={`w-6 h-6 rounded-full border-2 ${avatar.skinTone === c ? 'border-white scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div>
              <div className="text-amber-300/80 mb-1">Hair</div>
              <div className="flex gap-1.5">
                {HAIR_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => onChangeAvatar({ ...avatar, hairColor: c })}
                    className={`w-6 h-6 rounded-full border-2 ${avatar.hairColor === c ? 'border-white scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div>
              <div className="text-amber-300/80 mb-1">Outfit</div>
              <div className="flex gap-1.5">
                {SHIRT_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => onChangeAvatar({ ...avatar, shirtColor: c })}
                    className={`w-6 h-6 rounded-full border-2 ${avatar.shirtColor === c ? 'border-white scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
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
