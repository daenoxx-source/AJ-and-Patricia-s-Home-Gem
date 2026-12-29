import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { DoorOpen, Pencil, RotateCcw, Upload, Users } from 'lucide-react';
import { AvatarConfig } from '../types/game';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import { HeaderWallClock } from './HeaderWallClock';
import { DEFAULT_LOOKS, whoFromConfig } from '../game/avatarRenderer';
import { outfitFrame, renderCompositeOutfit } from '../game/outfitRenderer';

const LobbyCottageScene = lazy(() =>
  import('./LobbyCottageScene').then((m) => ({ default: m.LobbyCottageScene })),
);
import { DEFAULT_WARDROBE, FULL_OUTFIT_PRESETS, outfitLabel, resolveOutfit, WARDROBE } from '../data/outfits';
import { isPersonality, personalityFor } from '../game/personality';
import { getWorldTimeState, skyPhaseForTime, SkyClockSource } from '../utils/worldClocks';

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

const CornerVine: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 48 48"
    aria-hidden="true"
    className={`pointer-events-none w-10 h-10 ${className}`}
  >
    <path
      d="M4 42 C10 28, 18 16, 40 6"
      fill="none"
      stroke="#365c1b"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <ellipse cx="12" cy="30" rx="5" ry="3" transform="rotate(-35 12 30)" fill="#629429" stroke="#2c4914" strokeWidth="1.3" />
    <ellipse cx="22" cy="21" rx="5" ry="3" transform="rotate(-25 22 21)" fill="#79ae35" stroke="#2c4914" strokeWidth="1.3" />
    <ellipse cx="32" cy="12" rx="4.5" ry="2.8" transform="rotate(-15 32 12)" fill="#629429" stroke="#2c4914" strokeWidth="1.3" />
    <ellipse cx="18" cy="34" rx="4" ry="2.5" transform="rotate(20 18 34)" fill="#79ae35" stroke="#2c4914" strokeWidth="1.3" />
    <ellipse cx="28" cy="24" rx="4" ry="2.5" transform="rotate(25 28 24)" fill="#568322" stroke="#2c4914" strokeWidth="1.3" />
  </svg>
);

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
  const [uploadError, setUploadError] = useState('');
  const [pixelSize, setPixelSize] = useState(28);
  const [facing, setFacing] = useState<'down' | 'left' | 'right' | 'up'>('down');
  const [rawFaceSrc, setRawFaceSrc] = useState<string | null>(null);
  const [skySource, setSkySource] = useState<SkyClockSource>('sunset');
  const [worldTime, setWorldTime] = useState(() => getWorldTimeState());
  const preview = useRef<HTMLCanvasElement>(null);

  const who = whoFromConfig(avatar);
  const wearer = who === 'aj' ? 'man' : 'woman';
  const resolvedOutfit = resolveOutfit(wearer, avatar.wardrobe ?? DEFAULT_WARDROBE[wearer]);

  useEffect(() => {
    const id = window.setInterval(() => setWorldTime(getWorldTimeState()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Re-render live preview matching the unified in-game modular avatar
  useEffect(() => {
    const canvas = preview.current;
    if (!canvas) return;
    canvas.width = 93;
    canvas.height = 151;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let cancelled = false;
    const frame = outfitFrame(facing === 'up', false, 0);
    void renderCompositeOutfit(ctx, wearer, resolvedOutfit, frame, {
      dir: facing,
      glasses: avatar.glasses,
      cfg: avatar,
    }).catch(() => {
      if (!cancelled) ctx.clearRect(0, 0, 93, 151);
    });
    return () => {
      cancelled = true;
    };
  }, [avatar, wearer, resolvedOutfit, facing]);

  const activeSkyPhase =
    skySource === 'sunset'
      ? 'sunset'
      : skySource === 'sydney'
        ? skyPhaseForTime(worldTime.sydneyHours, worldTime.sydneyMinutes)
        : skyPhaseForTime(worldTime.dumagueteHours, worldTime.dumagueteMinutes);

  const pixelateFaceFromSrc = async (src: string, size: number) => {
    const img = new Image();
    img.src = src;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not decode selected image'));
    });
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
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
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });
      const res = await pixelateFaceFromSrc(dataUrl, pixelSize);
      setRawFaceSrc(dataUrl);
      onChangeAvatar((current) => ({
        ...current,
        faceDataUrl: res.url,
        facePublicUrl: undefined,
        hairColor: res.hair,
        skinTone: res.skin,
      }));
    } catch {
      setUploadError('Could not load that image. Try a PNG or JPG photo.');
    } finally {
      setUploading(false);
    }
  };

  const handlePixelSizeChange = async (size: number) => {
    setPixelSize(size);
    if (!rawFaceSrc) return;
    try {
      const res = await pixelateFaceFromSrc(rawFaceSrc, size);
      onChangeAvatar((current) => ({
        ...current,
        faceDataUrl: res.url,
        facePublicUrl: undefined,
      }));
    } catch {
      setUploadError('Could not adjust pixel detail for this photo.');
    }
  };

  const applyPreset = (preset: 'aj' | 'pat') => {
    const def = DEFAULT_LOOKS[preset];
    const presetWearer = preset === 'aj' ? 'man' : 'woman';
    const trimmed = avatar.name.trim();
    const lower = trimmed.toLowerCase();
    const nextName =
      preset === 'pat'
        ? lower.startsWith('p')
          ? trimmed
          : 'Patricia'
        : lower === 'aj'
          ? trimmed
          : 'AJ';
    onChangeAvatar({
      ...avatar,
      name: nextName,
      skinTone: def.skinTone,
      hairColor: def.hairColor,
      shirtColor: def.shirtColor,
      jacketColor: def.jacketColor,
      pantsColor: def.pantsColor,
      shoeColor: def.shoeColor,
      wardrobe: { ...DEFAULT_WARDROBE[presetWearer] },
      faceDataUrl: undefined,
      facePublicUrl: undefined,
      glasses: preset === 'aj',
      beard: false,
    });
    setRawFaceSrc(null);
    setUploadError('');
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
      wardrobe: { ...DEFAULT_WARDROBE[wearer] },
      glasses: false,
      beard: false,
      faceDataUrl: undefined,
      facePublicUrl: undefined,
    });
    setRawFaceSrc(null);
    setUploadError('');
  };

  const roomFull = connectedPlayers >= 3;
  const canEnter = homeReady && !roomFull;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#2b1a14] select-none">
      {/* Full-bleed animated cozy beach & cottage backdrop */}
      <div className="fixed inset-0 z-0 bg-gradient-to-b from-[#b57b9c] via-[#f0a678] to-[#35748c]">
        <Suspense fallback={null}>
          <LobbyCottageScene
            skyPhase={activeSkyPhase}
            avatar={avatar}
            onDoorClick={() => {
              if (canEnter) onEnterHouse();
            }}
          />
        </Suspense>
      </div>

      {/* Subtle edge vignette for legibility */}
      <div className="pointer-events-none fixed inset-0 z-[1] bg-gradient-to-b from-black/15 via-transparent to-black/25" />

      {/* Main foreground overlay grid */}
      <div className="relative z-10 flex h-full w-full flex-col justify-between overflow-y-auto px-3 pb-2 pt-0 sm:px-6">
        {/* Top hanging wooden plaques */}
        <header className="flex flex-wrap items-start justify-between gap-3">
          {/* Top-left hanging wooden welcome sign */}
          <div className="relative inline-flex flex-col items-start">
            <div className="pointer-events-none flex w-full justify-between px-9 -mb-0.5">
              <div className="h-3.5 w-1.5 border-x-2 border-dashed border-[#4e342e] bg-[#2a1d19]/60" />
              <div className="h-3.5 w-1.5 border-x-2 border-dashed border-[#4e342e] bg-[#2a1d19]/60" />
            </div>
            <div className="relative rounded-xl border-[3px] border-[#3d1c0c] bg-gradient-to-b from-[#b46c38] via-[#9e592a] to-[#7c411c] px-5 py-2.5 shadow-[0_7px_16px_rgba(20,10,5,0.55)]">
              {/* Plank groove & rivets */}
              <div className="pointer-events-none absolute inset-x-2 top-1/2 h-px bg-[#4a220e]/45" />
              <span className="pointer-events-none absolute left-2 top-2 h-1.5 w-1.5 rounded-full bg-[#4a220e]" />
              <span className="pointer-events-none absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#4a220e]" />
              <span className="pointer-events-none absolute left-2 bottom-2 h-1.5 w-1.5 rounded-full bg-[#4a220e]" />
              <span className="pointer-events-none absolute right-2 bottom-2 h-1.5 w-1.5 rounded-full bg-[#4a220e]" />

              <h1
                className="relative z-10 text-center text-base font-bold leading-snug tracking-wide text-[#fff3d6] sm:text-xl"
                style={{ textShadow: '0 2px 0 #3d1c0c' }}
              >
                Welcome to our Cozy House —
                <span className="block">AJ &amp; Patricia&apos;s</span>
              </h1>

              {/* Bottom corner vines */}
              <CornerVine className="absolute -bottom-3 -left-3 scale-90" />
              <CornerVine className="absolute -bottom-3 -right-3 -scale-x-90 scale-y-90" />
            </div>
          </div>

          {/* Top-right hanging clock & sky toggle */}
          <HeaderWallClock skySource={skySource} onChangeSkySource={setSkySource} />
        </header>

        {/* Center split: Open beach with Enter Door signpost on left + Wood & Parchment Card on right */}
        <main className="mx-auto my-auto flex w-full max-w-6xl flex-1 flex-col items-end justify-end gap-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Open scenic beach zone (desktop) with floating Enter Door signpost */}
          <div className="hidden lg:flex flex-1 min-h-[260px] self-stretch items-end justify-end pb-14 pr-10 pointer-events-none">
            <div className="pointer-events-auto relative flex items-center gap-2">
              <button
                type="button"
                onClick={onEnterHouse}
                disabled={!canEnter}
                className="inline-flex items-center gap-2 rounded-xl border-[3px] border-[#4f280e] bg-gradient-to-b from-[#ffd35c] to-[#e59a28] px-4 py-2 text-sm font-bold text-[#351a09] shadow-[0_5px_0_#4f280e,0_8px_16px_rgba(0,0,0,0.45)] transition hover:brightness-105 active:translate-y-0.5 disabled:opacity-55"
              >
                <DoorOpen className="h-4 w-4 shrink-0" />
                {roomFull ? 'Room Full (3/3)' : !homeReady ? 'Load a home code first' : 'Enter Door'}
              </button>
              {/* Decorative wooden lantern post next to Enter Door */}
              <div className="flex flex-col items-center" aria-hidden="true">
                <div className="h-2.5 w-2.5 rounded-full border-2 border-[#3b1c0e] bg-[#ffe074] shadow-[0_0_8px_#ffcb47]" />
                <div className="h-5 w-1.5 bg-[#4a2613] border-x border-[#2c1408]" />
              </div>
            </div>
          </div>

          {/* Right Framed Wood & Parchment Avatar & Face Pixelator Panel */}
          <section
            aria-label="Avatar and Home Setup"
            className="relative w-full max-w-[460px] shrink-0 rounded-2xl border-[3px] border-[#3d1c0c] bg-gradient-to-b from-[#8b4d27] to-[#633217] p-2.5 shadow-[0_14px_32px_rgba(12,6,3,0.72)] lg:w-[450px]"
          >
            {/* Climbing corner vines */}
            <CornerVine className="absolute -left-3 -top-3 rotate-90 z-20" />
            <CornerVine className="absolute -right-3 -top-3 rotate-180 z-20" />
            <CornerVine className="absolute -bottom-3 -left-3 z-20" />
            <CornerVine className="absolute -bottom-3 -right-3 -scale-x-100 z-20" />

            {/* Wooden Header Bar */}
            <div className="mb-2 flex items-center justify-between gap-2 px-1.5 pt-0.5">
              <h2
                className="text-sm font-bold tracking-wide text-[#fff1d0] sm:text-base"
                style={{ textShadow: '0 1.5px 0 #34170a' }}
              >
                Avatar &amp; Face Pixelator
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={resetOutfit}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#3d1c0c] bg-[#5c2e16] px-2.5 py-1 text-[11px] font-mono text-amber-100 shadow-inner hover:bg-[#70391c]"
                  title="Reset to default sprite look"
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
                <span className="inline-flex items-center gap-1 rounded-lg border border-[#3d1c0c] bg-[#4a2310] px-2.5 py-1 text-[11px] font-mono text-amber-200 tabular-nums">
                  <Users className="h-3.5 w-3.5" /> {Math.min(connectedPlayers, 3)}/3 Inside
                </span>
              </div>
            </div>

            {/* Warm Parchment Sheet */}
            <div className="relative rounded-xl border-2 border-[#a87542] bg-gradient-to-b from-[#f6e8c8] to-[#ebd4a6] p-3 text-[#3c2212] shadow-inner space-y-2.5">
              {/* Top Portrait + Name & Face Upload */}
              <div className="flex items-start gap-3.5">
                <div className="flex flex-col items-center gap-1.5 shrink-0">
                  <div className="flex h-[104px] w-[82px] items-center justify-center overflow-hidden rounded-xl border-[3px] border-[#5d331a] bg-gradient-to-b from-[#3d2920] to-[#231712] shadow-inner">
                    <canvas
                      ref={preview}
                      width={93}
                      height={151}
                      aria-label="Your in-game character preview"
                      className="h-[92px] w-auto pixel-canvas"
                    />
                  </div>
                  <div className="flex gap-1">
                    {(['left', 'down', 'up', 'right'] as const).map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => setFacing(dir)}
                        className={`flex h-5 w-5 items-center justify-center rounded border text-[9px] font-mono transition ${
                          facing === dir
                            ? 'border-[#5a2b0f] bg-[#d48b35] font-bold text-[#2b1507]'
                            : 'border-[#9e7042] bg-[#784625] text-amber-100 hover:bg-[#8d542e]'
                        }`}
                        title={`Turn ${dir}`}
                      >
                        {dir === 'left' ? '◀' : dir === 'right' ? '▶' : dir === 'up' ? '▲' : '▼'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  {/* AJ / Patricia preset buttons + name input */}
                  <div className="flex items-center gap-1.5">
                    {(['aj', 'pat'] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => applyPreset(p)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                          who === p
                            ? 'border-[#6d3e14] bg-[#df9b3c] text-[#2c1506] shadow-sm'
                            : 'border-[#9d744a] bg-[#8e572f] text-amber-50 hover:bg-[#a06438]'
                        }`}
                      >
                        {p === 'aj' ? 'AJ' : 'Patricia'}
                      </button>
                    ))}
                    <div className="relative flex-1 min-w-0">
                      <input
                        type="text"
                        value={avatar.name}
                        onChange={(e) => onChangeAvatar({ ...avatar, name: e.target.value })}
                        placeholder="Your name"
                        aria-label="Character name"
                        className="w-full rounded-lg border border-[#4f2c16] bg-[#3d2213] px-2.5 py-1 pr-6 text-xs font-semibold text-amber-50 placeholder:text-amber-200/50 focus:border-amber-400 focus:outline-none"
                      />
                      <Pencil className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-amber-200/70" />
                    </div>
                  </div>

                  {/* Upload Face Photo */}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#5d331a] bg-[#8e552d] px-3 py-1.5 text-xs font-semibold text-amber-50 shadow-sm hover:bg-[#a06236]">
                      <Upload className="h-3.5 w-3.5" />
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
                        className="text-[11px] font-mono font-semibold text-[#7b3a17] underline hover:text-[#4e210a]"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {uploadError && (
                    <p role="alert" className="text-[11px] font-mono text-rose-800">{uploadError}</p>
                  )}

                  {rawFaceSrc && (
                    <div className="flex items-center gap-2 text-[10px] font-mono text-[#5f3a20]">
                      <span>Pixel detail</span>
                      <input
                        type="range"
                        min={16}
                        max={48}
                        step={4}
                        value={pixelSize}
                        onChange={(e) => void handlePixelSizeChange(Number(e.target.value))}
                        className="w-24 accent-[#9e5822]"
                      />
                      <span className="tabular-nums">{pixelSize}px</span>
                    </div>
                  )}

                  {/* Glasses / Beard toggles */}
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {(['glasses', 'beard'] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => onChangeAvatar({ ...avatar, [k]: !avatar[k] })}
                        className={`rounded-lg border px-2.5 py-0.5 font-semibold capitalize transition ${
                          avatar[k]
                            ? 'border-[#804816] bg-[#e39c3c] text-[#2b1507]'
                            : 'border-[#b38e61] bg-[#d9bf90] text-[#4e2f19] hover:bg-[#cfb07a]'
                        }`}
                      >
                        {k} {avatar[k] ? '✓' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Personality & Idle checkbox */}
              <div className="space-y-1.5 border-t border-[#c9a873] pt-2">
                <label className="flex items-center gap-2.5 text-xs font-semibold text-[#472916]">
                  <span>Personality</span>
                  <select
                    aria-label="Personality"
                    value={personalityFor(avatar)}
                    onChange={(event) => {
                      if (isPersonality(event.target.value)) onChangeAvatar({ ...avatar, personality: event.target.value });
                    }}
                    className="rounded-lg border border-[#4f2c16] bg-[#3d2213] px-2.5 py-1 text-xs text-amber-100 focus:outline-none"
                  >
                    <option value="playful">Playful</option>
                    <option value="calm">Calm</option>
                    <option value="affectionate">Affectionate</option>
                    <option value="curious">Curious</option>
                  </select>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[#4a2b17]">
                  <input
                    type="checkbox"
                    checked={avatar.autonomous !== false}
                    onChange={(event) => onChangeAvatar({ ...avatar, autonomous: event.target.checked })}
                    className="h-3.5 w-3.5 rounded accent-[#a65c23]"
                  />
                  Allow independent idle activities
                </label>
              </div>

              {/* Quick Outfit & Hat Selection */}
              <div className="flex flex-wrap items-center gap-1.5 border-t border-[#c9a873] pt-2 text-[11px]">
                <span className="w-12 shrink-0 font-semibold text-[#5a371e]">Outfit</span>
                <select
                  aria-label="Starter outfit"
                  value={resolvedOutfit.fullOutfit || ''}
                  onChange={(event) => {
                    const id = event.target.value;
                    if (!id) {
                      onChangeAvatar({ ...avatar, wardrobe: { ...DEFAULT_WARDROBE[wearer] } });
                      return;
                    }
                    const preset = FULL_OUTFIT_PRESETS[wearer][id];
                    if (preset) {
                      onChangeAvatar({
                        ...avatar,
                        wardrobe: {
                          ...resolvedOutfit,
                          top: preset.top,
                          bottom: preset.bottom,
                          hat: preset.hat ?? resolvedOutfit.hat,
                          accessory: preset.accessory ?? resolvedOutfit.accessory,
                          fullOutfit: id,
                        },
                      });
                    }
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-[#4f2c16] bg-[#3d2213] px-2 py-1 text-[11px] text-amber-100 focus:outline-none"
                >
                  <option value="">Classic Signature</option>
                  {WARDROBE[wearer].fullOutfits.map((id) => (
                    <option key={id} value={id}>{outfitLabel(id)}</option>
                  ))}
                </select>
                <select
                  aria-label="Hat style"
                  value={resolvedOutfit.hat}
                  onChange={(event) => {
                    onChangeAvatar({
                      ...avatar,
                      wardrobe: { ...resolvedOutfit, hat: event.target.value },
                    });
                  }}
                  className="rounded-lg border border-[#4f2c16] bg-[#3d2213] px-2 py-1 text-[11px] text-amber-100 focus:outline-none"
                >
                  {WARDROBE[wearer].hats.map((id) => (
                    <option key={id} value={id}>Hat: {outfitLabel(id)}</option>
                  ))}
                </select>
              </div>

              {/* Color Swatches */}
              <div className="space-y-1.5 text-[11px]">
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
                    <span className="w-12 shrink-0 font-semibold text-[#5a371e]">{label}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {colors.map((c) => {
                        const active = (avatar[field] ?? DEFAULT_LOOKS[who][field]).toLowerCase() === c.toLowerCase();
                        return (
                          <button
                            key={c}
                            type="button"
                            aria-label={`${label} ${c}`}
                            onClick={() => onChangeAvatar({ ...avatar, [field]: c })}
                            className={`h-5 w-5 rounded-full border-2 transition ${
                              active
                                ? 'scale-110 border-[#2b1507] ring-2 ring-[#fff8e6]'
                                : 'border-[#5a3921]/70 hover:scale-105 hover:border-[#2b1507]'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Wooden Home Code & Enter Footer */}
            <div className="mt-2.5 space-y-2 px-1 text-[#fff1d0]">
              <div>
                <div className="text-[11px] font-semibold text-amber-200">
                  Personal Home Code (Saves Progress)
                </div>
                <p className="text-[10px] text-amber-100/75">
                  Share both the home code and room code to play in the same house.
                </p>
                {progressStatus && (
                  <p role="status" className="mt-0.5 break-words text-[10px] font-mono text-emerald-300">
                    {progressStatus}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  name="personal-progress-code"
                  autoComplete="off"
                  value={playerCode}
                  onChange={(e) => onChangePlayerCode(e.target.value.toUpperCase())}
                  placeholder="MY-CODE"
                  className="min-w-0 flex-1 rounded-lg border border-[#3a1b0d] bg-[#361c10] px-2.5 py-1.5 text-xs font-mono text-amber-100 placeholder:text-amber-200/40 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={onLoadProgress}
                  className="shrink-0 rounded-lg border border-[#3a1b0d] bg-[#5e3119] px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-[#733c1f]"
                >
                  Load
                </button>
                <button
                  type="button"
                  onClick={onSaveProgress}
                  disabled={!homeReady}
                  className="shrink-0 rounded-lg border border-[#2a4f38] bg-[#2e6b48] px-3 py-1.5 text-xs font-semibold text-emerald-50 hover:bg-[#387f56] disabled:opacity-50"
                >
                  Save
                </button>
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                <input
                  type="text"
                  name="cozy-room-code"
                  autoComplete="off"
                  value={roomCode}
                  onChange={(e) => onChangeRoomCode(e.target.value.toUpperCase())}
                  placeholder="ROOM CODE"
                  className="w-28 shrink-0 rounded-lg border border-[#3a1b0d] bg-[#361c10] px-2.5 py-2 text-xs font-mono text-amber-100 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={onEnterHouse}
                  disabled={!canEnter}
                  className="flex-1 rounded-xl border-2 border-[#5c3010] bg-gradient-to-b from-[#ffd35c] to-[#e59b28] px-4 py-2 text-sm font-bold text-[#2b1507] shadow-[0_3px_0_#4a240c] transition hover:brightness-105 active:translate-y-0.5 disabled:opacity-55"
                >
                  {roomFull ? 'Room Full (3/3)' : !homeReady ? 'Load a home code first' : 'Enter Cozy House →'}
                </button>
              </div>
            </div>
          </section>
        </main>

        {/* Quiet bottom status bar */}
        <footer className="text-center text-[11px] font-mono text-amber-50/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
          {isSupabaseConfigured
            ? 'Supabase Realtime Connected'
            : 'Local Offline Mode — configure Supabase keys for 2-player sync'}
        </footer>
      </div>
    </div>
  );
};
