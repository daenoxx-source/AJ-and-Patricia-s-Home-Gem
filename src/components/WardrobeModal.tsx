import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_WARDROBE,
  FULL_OUTFIT_PRESETS,
  Outfit,
  outfitLabel,
  PAJAMAS,
  resolveOutfit,
  WARDROBE,
  Wearer,
} from '../data/outfits';
import { renderCompositeOutfit, outfitFrame } from '../game/outfitRenderer';
import type { AvatarConfig, Dir } from '../types/game';

type WardrobeCategory = 'tops' | 'bottoms' | 'fullOutfits' | 'extras';

export function WardrobeModal({
  who,
  outfit,
  avatar,
  onChange,
  onClose,
}: {
  who: Wearer;
  outfit?: Outfit;
  avatar?: AvatarConfig;
  onChange: (outfit?: Outfit) => void;
  onClose: () => void;
}) {
  const [category, setCategory] = useState<WardrobeCategory>('tops');
  const [dir, setDir] = useState<Dir>('down');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const current = resolveOutfit(who, outfit ?? DEFAULT_WARDROBE[who]);
  const button = 'min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-medium transition';
  const plain = `${button} border-amber-400/30 bg-[#2a221c] text-amber-100 hover:bg-amber-900/40`;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 93;
    canvas.height = 151;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let cancelled = false;
    const frame = outfitFrame(dir === 'up', false, 0);
    void renderCompositeOutfit(ctx, who, current, frame, {
      dir,
      glasses: avatar?.glasses,
      cfg: avatar,
    }).catch(() => {
      if (!cancelled) ctx.clearRect(0, 0, 93, 151);
    });
    return () => {
      cancelled = true;
    };
  }, [who, current, dir, avatar]);

  const selectTop = (id: string) => {
    onChange({
      ...current,
      top: id,
      fullOutfit: undefined,
    });
  };

  const selectBottom = (id: string) => {
    onChange({
      ...current,
      bottom: id,
      fullOutfit: undefined,
    });
  };

  const selectFullOutfit = (id: string) => {
    const preset = FULL_OUTFIT_PRESETS[who][id];
    if (!preset) return;
    onChange({
      top: preset.top,
      bottom: preset.bottom,
      hat: preset.hat ?? current.hat,
      accessory: preset.accessory ?? current.accessory,
      fullOutfit: id,
    });
  };

  const selectHat = (id: string) => {
    onChange({
      ...current,
      hat: id,
    });
  };

  const selectAccessory = (id: string) => {
    onChange({
      ...current,
      accessory: id,
    });
  };

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/65 p-3"
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onMouseUp={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-label="Wardrobe"
        onClick={(e) => e.stopPropagation()}
        className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl border-2 border-amber-400/45 bg-[#1e1b18] p-4 text-amber-100 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Change clothes</h2>
          <button type="button" className={plain} onClick={onClose}>
            Done
          </button>
        </div>

        <div className="my-2 flex flex-col items-center gap-1.5">
          <div className="flex h-[170px] w-[112px] items-center justify-center rounded-xl border border-amber-400/25 bg-[#2a211b] p-2">
            <canvas
              ref={canvasRef}
              width={93}
              height={151}
              className="h-full w-auto [image-rendering:pixelated]"
              aria-label="Wardrobe avatar preview"
            />
          </div>
          <div className="flex gap-1">
            {(['left', 'down', 'up', 'right'] as const).map((facing) => (
              <button
                key={facing}
                type="button"
                onClick={() => setDir(facing)}
                className={`h-7 w-7 rounded-lg border text-xs ${
                  dir === facing
                    ? 'border-amber-300 bg-amber-500 font-bold text-[#1e1b18]'
                    : 'border-amber-400/30 bg-[#2c221b] text-amber-100'
                }`}
                title={`Face ${facing}`}
              >
                {facing === 'left' ? '◀' : facing === 'right' ? '▶' : facing === 'up' ? '▲' : '▼'}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-3 flex gap-2">
          <button
            type="button"
            className={`${button} flex-1 border-pink-300/60 bg-pink-900/40 text-pink-100 hover:bg-pink-800/50`}
            onClick={() => onChange(PAJAMAS)}
          >
            Couple pajamas
          </button>
          <button
            type="button"
            className={`${plain} flex-1`}
            onClick={() => onChange({ ...DEFAULT_WARDROBE[who] })}
          >
            Default look
          </button>
        </div>

        <div role="tablist" aria-label="Wardrobe categories" className="mb-3 grid grid-cols-4 gap-1.5">
          {(
            [
              ['tops', 'Tops'],
              ['bottoms', 'Bottoms'],
              ['fullOutfits', 'Outfits'],
              ['extras', 'Hats & Extras'],
            ] as const
          ).map(([id, title]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={category === id}
              onClick={() => setCategory(id)}
              className={`min-h-[38px] rounded-xl border px-2 py-1 text-xs font-semibold ${
                category === id
                  ? 'border-amber-300 bg-amber-500 text-[#1e1b18]'
                  : 'border-amber-400/25 bg-[#2a221c] text-amber-100/80 hover:bg-[#362b23]'
              }`}
            >
              {title}
            </button>
          ))}
        </div>

        {category === 'tops' && (
          <div>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-amber-200/80">Tops</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {WARDROBE[who].tops.map((id) => {
                const worn = current.top === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={worn}
                    onClick={() => selectTop(id)}
                    className={`${plain} ${worn ? '!border-amber-300 !bg-amber-700/70 !font-bold' : ''}`}
                  >
                    {outfitLabel(id)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {category === 'bottoms' && (
          <div>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-amber-200/80">Bottoms</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {WARDROBE[who].bottoms.map((id) => {
                const worn = current.bottom === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={worn}
                    onClick={() => selectBottom(id)}
                    className={`${plain} ${worn ? '!border-amber-300 !bg-amber-700/70 !font-bold' : ''}`}
                  >
                    {outfitLabel(id)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {category === 'fullOutfits' && (
          <div>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-amber-200/80">Full Outfits</h3>
            <div className="grid grid-cols-2 gap-2">
              {WARDROBE[who].fullOutfits.map((id) => {
                const worn = current.fullOutfit === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={worn}
                    onClick={() => selectFullOutfit(id)}
                    className={`${plain} ${worn ? '!border-amber-300 !bg-amber-700/70 !font-bold' : ''}`}
                  >
                    {outfitLabel(id)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {category === 'extras' && (
          <div className="space-y-3">
            <div>
              <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-amber-200/80">Hats</h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {WARDROBE[who].hats.map((id) => {
                  const worn = current.hat === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={worn}
                      onClick={() => selectHat(id)}
                      className={`${plain} ${worn ? '!border-amber-300 !bg-amber-700/70 !font-bold' : ''}`}
                    >
                      {outfitLabel(id)}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-amber-200/80">Glasses &amp; Accessories</h3>
              <div className="grid grid-cols-2 gap-2">
                {WARDROBE[who].accessories.map((id) => {
                  const worn = current.accessory === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={worn}
                      onClick={() => selectAccessory(id)}
                      className={`${plain} ${worn ? '!border-amber-300 !bg-amber-700/70 !font-bold' : ''}`}
                    >
                      {outfitLabel(id)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
