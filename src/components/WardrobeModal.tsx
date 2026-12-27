import { Outfit, outfitLabel, outfitLayers, PAJAMAS, WARDROBE, Wearer } from '../data/outfits';

export function WardrobeModal({ who, outfit, onChange, onClose }: {
  who: Wearer;
  outfit?: Outfit;
  onChange: (outfit?: Outfit) => void;
  onClose: () => void;
}) {
  const current = outfit ?? { top: WARDROBE[who].tops[0], bottom: WARDROBE[who].bottoms[0] };
  const button = 'min-h-[44px] rounded-xl border px-3 text-sm';
  const plain = `${button} border-amber-400/30 text-amber-100`;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 p-3" onClick={onClose}
      onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div role="dialog" aria-label="Wardrobe" onClick={(e) => e.stopPropagation()}
        className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-amber-400/40 bg-[#1e1b18] p-4 text-amber-100">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Change clothes</h2>
          <button type="button" className={plain} onClick={onClose}>Done</button>
        </div>

        <div className="relative mx-auto my-2 h-[195px] w-[120px]">
          {outfitLayers(who, current, 'front_2_idle').map((src) => (
            <img key={src} src={src} alt="" className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
          ))}
        </div>

        <div className="flex gap-2">
          <button type="button" className={`${button} flex-1 border-pink-300/60 bg-pink-900/40`} onClick={() => onChange(PAJAMAS)}>
            Couple pajamas
          </button>
          <button type="button" className={`${plain} flex-1`} onClick={() => onChange(undefined)}>Original outfit</button>
        </div>

        {(['top', 'bottom'] as const).map((part) => (
          <div key={part}>
            <h3 className="mb-1 mt-3 text-sm font-bold">{part === 'top' ? 'Tops' : 'Bottoms'}</h3>
            <div className="grid grid-cols-3 gap-2">
              {WARDROBE[who][`${part}s`].map((id) => {
                const worn = outfit?.[part] === id;
                return (
                  <button key={id} type="button" aria-pressed={worn} onClick={() => onChange({ ...current, [part]: id })}
                    className={`${plain} ${worn ? 'bg-amber-700/60' : ''}`}>
                    {outfitLabel(id)}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
