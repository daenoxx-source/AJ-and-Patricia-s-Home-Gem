import { useEffect, useState } from 'react';

const constellations = [
  { name: 'Orion', stars: [[32, 24], [67, 25], [43, 48], [49, 51], [55, 54], [35, 77], [68, 78]], lines: [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [5, 6]] },
  { name: 'Scorpius', stars: [[23, 24], [31, 31], [38, 37], [46, 45], [53, 56], [56, 68], [62, 76], [72, 79], [79, 73], [78, 64], [21, 40], [24, 53]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [10, 2], [11, 2]] },
  { name: 'Libra', stars: [[28, 35], [60, 27], [73, 55], [43, 69]], lines: [[0, 1], [1, 2], [2, 3], [3, 0]] },
  { name: 'Cygnus', stars: [[50, 16], [50, 35], [49, 53], [49, 78], [25, 45], [37, 49], [65, 48], [77, 42]], lines: [[0, 1], [1, 2], [2, 3], [4, 5], [5, 2], [2, 6], [6, 7]] },
];

const backgroundStars = Array.from({ length: 180 }, (_, i) => ({
  x: (i * 73 + 19) % 100,
  y: (i * 137 + Math.floor(i / 3) * 17) % 100,
  r: i % 13 === 0 ? 0.32 : 0.13,
  opacity: 0.2 + (i % 5) * 0.1,
}));

export function TelescopeView({ onClose }: { onClose: () => void }) {
  const [selected, setSelected] = useState(0);
  const constellation = constellations[selected];
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Telescope view" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-3">
      <div className="flex max-h-full w-full max-w-xl flex-col items-center gap-3 text-center text-blue-100">
        <div className="flex w-full items-center justify-between px-2">
          <div className="text-left"><h2 className="font-bold tracking-widest">TELESCOPE</h2><p className="text-xs text-blue-200/70">Explore the night sky</p></div>
          <button type="button" onClick={onClose} autoFocus className="rounded-lg border border-blue-200/30 px-3 py-2 text-sm hover:bg-white/10" aria-label="Close telescope">Close</button>
        </div>
        <svg viewBox="0 0 100 100" role="img" aria-label={`${constellation.name} constellation through the telescope`} className="min-h-0 w-full max-w-[min(70vh,32rem)] rounded-full shadow-[0_0_40px_#24375a]">
          <defs>
            <radialGradient id="telescope-sky"><stop stopColor="#283052"/><stop offset="0.75" stopColor="#101a30"/><stop offset="1" stopColor="#060b17"/></radialGradient>
            <radialGradient id="star-glow"><stop stopColor="#e9faff" stopOpacity=".95"/><stop offset=".25" stopColor="#84c9ff" stopOpacity=".55"/><stop offset="1" stopColor="#84c9ff" stopOpacity="0"/></radialGradient>
            <clipPath id="telescope-circle"><circle cx="50" cy="50" r="44"/></clipPath>
          </defs>
          <circle cx="50" cy="50" r="49" fill="#080b12" stroke="#313844" strokeWidth="1.5"/>
          <circle cx="50" cy="50" r="46.5" fill="#131823" stroke="#04060b" strokeWidth="2"/>
          <g clipPath="url(#telescope-circle)">
            <circle cx="50" cy="50" r="44" fill="url(#telescope-sky)"/>
            {backgroundStars.map((star, i) => <circle key={i} cx={star.x} cy={star.y} r={star.r} fill="#b9ddff" opacity={star.opacity}/>)}
            {constellation.lines.map(([a, b], i) => <line key={i} x1={constellation.stars[a][0]} y1={constellation.stars[a][1]} x2={constellation.stars[b][0]} y2={constellation.stars[b][1]} stroke="#98b9e8" strokeWidth=".22" opacity=".55"/>)}
            {constellation.stars.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="3" fill="url(#star-glow)"/><path d={`M${x - 1.2} ${y}h2.4 M${x} ${y - 1.2}v2.4`} stroke="#d7f3ff" strokeWidth=".2"/><circle cx={x} cy={y} r=".48" fill="#fff"/></g>)}
          </g>
          <circle cx="50" cy="50" r="44" fill="none" stroke="#333b4b" strokeWidth="1"/>
        </svg>
        <p className="font-semibold tracking-[.2em]">{constellation.name}</p>
        <div className="flex flex-wrap justify-center gap-2" aria-label="Choose a constellation">
          {constellations.map((item, index) => <button key={item.name} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)} className={`rounded-full border px-3 py-1.5 text-sm ${selected === index ? 'border-blue-200 bg-blue-200/20 text-white' : 'border-blue-200/30 text-blue-100 hover:bg-white/10'}`}>{item.name}</button>)}
        </div>
      </div>
    </div>
  );
}
