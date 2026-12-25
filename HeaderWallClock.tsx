import React, { useEffect, useState } from 'react';
import { getWorldTimeState } from '../utils/worldClocks';

export const HeaderWallClock: React.FC = () => {
  const [time, setTime] = useState(() => getWorldTimeState());

  useEffect(() => {
    const id = window.setInterval(() => setTime(getWorldTimeState()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hourAngle = ((time.localHours % 12) + time.localMinutes / 60) * 30;
  const minuteAngle = (time.localMinutes + time.localSeconds / 60) * 6;
  const secondAngle = time.localSeconds * 6;

  return (
    <div className="flex items-center gap-3 bg-amber-950/80 border border-amber-500/40 rounded-xl px-3 py-1.5 shadow-md">
      <svg width="34" height="34" viewBox="0 0 40 40" className="shrink-0" aria-label="Wall Clock">
        <circle cx="20" cy="20" r="18" fill="#fffbeb" stroke="#78350f" strokeWidth="3" />
        <line
          x1="20"
          y1="20"
          x2="20"
          y2="11"
          stroke="#3d2c2e"
          strokeWidth="2.6"
          strokeLinecap="round"
          transform={`rotate(${hourAngle} 20 20)`}
        />
        <line
          x1="20"
          y1="20"
          x2="20"
          y2="7"
          stroke="#3d2c2e"
          strokeWidth="1.8"
          strokeLinecap="round"
          transform={`rotate(${minuteAngle} 20 20)`}
        />
        <line
          x1="20"
          y1="22"
          x2="20"
          y2="5"
          stroke="#e11d48"
          strokeWidth="1.2"
          transform={`rotate(${secondAngle} 20 20)`}
        />
        <circle cx="20" cy="20" r="2" fill="#78350f" />
      </svg>
      <div className="leading-tight">
        <div className="text-xs font-mono font-bold text-amber-100">{time.localTime}</div>
        <div className="text-[10px] font-mono text-amber-300/90">
          SYD {time.sydneyTime} · DGT {time.dumagueteTime}
        </div>
      </div>
    </div>
  );
};
