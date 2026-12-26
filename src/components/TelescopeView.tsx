import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export const TELESCOPE_VIEWS = [
  { name: 'Orion', image: '/telescope/orion.webp' },
  { name: 'Scorpius', image: '/telescope/scorpius.webp' },
  { name: 'Libra', image: '/telescope/libra.webp' },
  { name: 'Cygnus', image: '/telescope/cygnus.webp' },
  { name: 'Ursa Major', image: '/telescope/ursa-major.webp' },
  { name: 'Cassiopeia', image: '/telescope/cassiopeia.webp' },
  { name: 'Leo', image: '/telescope/leo.webp' },
  { name: 'Lyra', image: '/telescope/lyra.webp' },
];

const PAN_MS = 1600;
const SETTLE_MS = 450;

export function nextTelescopeIndex(index: number, direction: -1 | 1, count: number): number {
  return (index + direction + count) % count;
}

export function TelescopeView({ origin, onClose }: { origin: { x: number; y: number }; onClose: () => void }) {
  const [selected, setSelected] = useState(0);
  const [trackIndex, setTrackIndex] = useState(1);
  const [phase, setPhase] = useState<'intro' | 'idle' | 'panning' | 'settling'>('intro');
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const view = TELESCOPE_VIEWS[selected];
  const images = [TELESCOPE_VIEWS[TELESCOPE_VIEWS.length - 1], ...TELESCOPE_VIEWS, TELESCOPE_VIEWS[0]];

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const bounds = panel.getBoundingClientRect();
    const dx = origin.x - (bounds.left + bounds.width / 2);
    const dy = origin.y - (bounds.top + bounds.height / 2);
    const duration = reducedMotion ? 0 : 1800;
    const animation = panel.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(0.06)`, opacity: 0.5 }, { transform: 'translate(0, 0) scale(1)', opacity: 1 }],
      { duration, easing: 'ease-in-out', fill: 'both' },
    );
    const backdrop = backdropRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration, fill: 'both' });
    animation.onfinish = () => setPhase('idle');
    return () => { animation.cancel(); backdrop?.cancel(); };
  }, [origin, reducedMotion]);

  useEffect(() => {
    if (phase === 'panning') {
      const timer = window.setTimeout(() => {
        setTrackIndex(selected + 1);
        setPhase('settling');
      }, reducedMotion ? 0 : PAN_MS);
      return () => window.clearTimeout(timer);
    }
    if (phase === 'settling') {
      const timer = window.setTimeout(() => setPhase('idle'), reducedMotion ? 0 : SETTLE_MS);
      return () => window.clearTimeout(timer);
    }
  }, [phase, reducedMotion, selected]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const move = (direction: -1 | 1) => {
    if (phase !== 'idle') return;
    setTrackIndex(selected + 1 + direction);
    setSelected(nextTelescopeIndex(selected, direction, TELESCOPE_VIEWS.length));
    setPhase('panning');
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Telescope view" className="fixed inset-0 z-[100] flex justify-center overflow-y-auto p-3">
      <div ref={backdropRef} className="fixed inset-0 bg-black/90" />
      <div ref={panelRef} className="relative my-auto flex w-full max-w-xl flex-col items-center gap-3 text-center text-blue-100">
        <div className="flex w-full items-center justify-between px-2">
          <div className="text-left"><h2 className="font-bold tracking-widest">TELESCOPE</h2><p className="text-xs text-blue-200/70">Explore the night sky</p></div>
          <button type="button" onClick={onClose} autoFocus className="rounded-lg border border-blue-200/30 px-3 py-2 text-sm hover:bg-white/10" aria-label="Close telescope">Close</button>
        </div>
        <div className="relative aspect-square w-full max-w-[min(62vh,32rem)] shrink-0">
          <div role="img" aria-label={`${view.name} through the telescope`} className="absolute left-[12.9%] top-[13.7%] h-[74.2%] w-[74.2%] overflow-hidden rounded-full bg-[#101a30]">
            <div className="flex h-full w-full" style={{ transform: `translateX(-${trackIndex * 100}%)`, transition: phase === 'panning' && !reducedMotion ? `transform ${PAN_MS}ms ease-in-out` : 'none' }}>
              {images.map((item, index) => <img key={`${item.name}-${index}`} src={item.image} alt="" draggable={false} className="h-full w-full shrink-0 object-cover" />)}
            </div>
          </div>
          <img src="/telescope/eyepiece-frame.webp" alt="" className="pointer-events-none absolute inset-0 h-full w-full" />
          <span className="pointer-events-none absolute left-[36%] top-[3.3%] w-[28%] truncate font-serif text-xs font-bold text-amber-950 sm:text-base">{view.name}</span>
          <button type="button" onClick={onClose} aria-label="Close telescope" className="absolute right-[5.5%] top-[6.5%] h-[6%] w-[6%] rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-white" />
        </div>
        <p aria-live="polite" aria-atomic="true" className="font-semibold tracking-[.2em]">{view.name}</p>
        <div className="flex justify-center gap-3">
          <button type="button" onClick={() => move(-1)} disabled={phase !== 'idle'} className="rounded-full border border-blue-200/40 px-5 py-1.5 text-sm hover:bg-white/10 disabled:opacity-40">Back</button>
          <button type="button" onClick={() => move(1)} disabled={phase !== 'idle'} className="rounded-full border border-blue-200/40 px-5 py-1.5 text-sm hover:bg-white/10 disabled:opacity-40">Next</button>
        </div>
      </div>
    </div>
  );
}
