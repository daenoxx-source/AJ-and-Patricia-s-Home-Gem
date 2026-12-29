import React, { useEffect, useState } from 'react';
import { getWorldTimeState, SkyClockSource } from '../utils/worldClocks';

interface HeaderWallClockProps {
  skySource?: SkyClockSource;
  onChangeSkySource?: (source: SkyClockSource) => void;
}

export const HeaderWallClock: React.FC<HeaderWallClockProps> = ({
  skySource,
  onChangeSkySource,
}) => {
  const [time, setTime] = useState(() => getWorldTimeState());

  useEffect(() => {
    const id = window.setInterval(() => setTime(getWorldTimeState()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hourAngle = ((time.localHours % 12) + time.localMinutes / 60) * 30;
  const minuteAngle = (time.localMinutes + time.localSeconds / 60) * 6;
  const secondAngle = time.localSeconds * 6;

  return (
    <div className="relative inline-flex flex-col items-end">
      {/* Hanging iron chains */}
      <div className="pointer-events-none flex w-full justify-between px-5 -mb-0.5">
        <div className="h-3.5 w-1.5 border-x-2 border-dashed border-[#4e342e] bg-[#2a1d19]/60" />
        <div className="h-3.5 w-1.5 border-x-2 border-dashed border-[#4e342e] bg-[#2a1d19]/60" />
      </div>

      {/* Wooden clock board */}
      <div className="rounded-xl border-2 border-[#3b1c0e] bg-gradient-to-b from-[#9c5a2c] to-[#743d1c] p-1 shadow-[0_6px_14px_rgba(20,10,5,0.55)]">
        <div className="flex items-center gap-2.5 rounded-lg border border-[#b47441] bg-gradient-to-b from-[#fbf0d9] to-[#efd9b0] px-3 py-1.5 text-[#3a1f10]">
          <svg width="34" height="34" viewBox="0 0 40 40" className="shrink-0" aria-label="Wall Clock">
            <circle cx="20" cy="20" r="18" fill="#fffaf0" stroke="#5d2d14" strokeWidth="3" />
            <circle cx="20" cy="20" r="15" fill="none" stroke="#c89a63" strokeWidth="1" />
            <line
              x1="20"
              y1="20"
              x2="20"
              y2="11"
              stroke="#3b1d0f"
              strokeWidth="2.8"
              strokeLinecap="round"
              transform={`rotate(${hourAngle} 20 20)`}
            />
            <line
              x1="20"
              y1="20"
              x2="20"
              y2="7"
              stroke="#3b1d0f"
              strokeWidth="1.9"
              strokeLinecap="round"
              transform={`rotate(${minuteAngle} 20 20)`}
            />
            <line
              x1="20"
              y1="22"
              x2="20"
              y2="5"
              stroke="#c8372d"
              strokeWidth="1.2"
              transform={`rotate(${secondAngle} 20 20)`}
            />
            <circle cx="20" cy="20" r="2.2" fill="#5d2d14" />
          </svg>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight tabular-nums text-[#3a1e0e]">
              {time.localTime}
            </div>
            <div className="text-[10px] font-mono font-medium tabular-nums text-[#6d3d20]">
              SYD {time.sydneyTime} · DGT {time.dumagueteTime}
            </div>
          </div>
        </div>
      </div>

      {skySource && onChangeSkySource && (
        <div
          className="mt-1 flex items-center gap-1 rounded-lg border border-[#3b1c0e] bg-[#4a2613]/90 px-1.5 py-0.5 text-[10px] font-mono text-amber-100 shadow"
          role="group"
          aria-label="Lobby sky time"
        >
          {(
            [
              ['dumaguete', 'DGT Sky'],
              ['sydney', 'SYD Sky'],
              ['sunset', 'Sunset'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onChangeSkySource(id)}
              className={`rounded px-1.5 py-0.5 transition ${
                skySource === id
                  ? 'bg-amber-400 font-bold text-[#2b160a]'
                  : 'text-amber-100/80 hover:bg-amber-500/20'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
