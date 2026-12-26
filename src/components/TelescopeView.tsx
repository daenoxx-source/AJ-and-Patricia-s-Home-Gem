import { useEffect, useState } from 'react';

const views = [
  { name: 'Orion', image: '/telescope/orion.webp' },
  { name: 'Scorpius', image: '/telescope/scorpius.webp' },
  { name: 'Libra', image: '/telescope/libra.webp' },
  { name: 'Cygnus', image: '/telescope/cygnus.webp' },
  { name: 'Star field 1', image: '/telescope/field-1.webp' },
  { name: 'Star field 2', image: '/telescope/field-2.webp' },
  { name: 'Star field 3', image: '/telescope/field-3.webp' },
];

export function TelescopeView({ onClose }: { onClose: () => void }) {
  const [selected, setSelected] = useState(0);
  const view = views[selected];
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Telescope view" className="fixed inset-0 z-[100] flex justify-center overflow-y-auto bg-black/90 p-3">
      <div className="my-auto flex w-full max-w-xl flex-col items-center gap-3 text-center text-blue-100">
        <div className="flex w-full items-center justify-between px-2">
          <div className="text-left"><h2 className="font-bold tracking-widest">TELESCOPE</h2><p className="text-xs text-blue-200/70">Explore the night sky</p></div>
          <button type="button" onClick={onClose} autoFocus className="rounded-lg border border-blue-200/30 px-3 py-2 text-sm hover:bg-white/10" aria-label="Close telescope">Close</button>
        </div>
        <div className="relative aspect-square w-full max-w-[min(62vh,32rem)] shrink-0">
          <div className="absolute left-[12.9%] top-[13.7%] h-[74.2%] w-[74.2%] overflow-hidden rounded-full bg-[#101a30]">
            <img src={view.image} alt={`${view.name} through the telescope`} className="h-full w-full object-cover" />
          </div>
          <img src="/telescope/eyepiece-frame.webp" alt="" className="pointer-events-none absolute inset-0 h-full w-full" />
          <span className="pointer-events-none absolute left-[36%] top-[3.3%] w-[28%] truncate font-serif text-xs font-bold text-amber-950 sm:text-base">{view.name}</span>
          <button type="button" onClick={onClose} aria-label="Close telescope" className="absolute right-[5.5%] top-[6.5%] h-[6%] w-[6%] rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-white" />
        </div>
        <p className="font-semibold tracking-[.2em]">{view.name}</p>
        <div className="flex flex-wrap justify-center gap-2" aria-label="Choose a constellation">
          {views.map((item, index) => <button key={item.name} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)} className={`rounded-full border px-3 py-1.5 text-sm ${selected === index ? 'border-blue-200 bg-blue-200/20 text-white' : 'border-blue-200/30 text-blue-100 hover:bg-white/10'}`}>{item.name}</button>)}
        </div>
      </div>
    </div>
  );
}
