export type SkyPhase = 'dawn' | 'day' | 'sunset' | 'night';
export type SkyClockSource = 'dumaguete' | 'sydney' | 'sunset';

export interface WorldTimeState {
  sydneyTime: string;
  dumagueteTime: string;
  localTime: string;
  localHours: number;
  localMinutes: number;
  localSeconds: number;
  dumagueteHours: number;
  dumagueteMinutes: number;
  sydneyHours: number;
  sydneyMinutes: number;
  isDaytime: boolean;
  skyPhase: SkyPhase;
  weatherIcon: string;
  weatherLabel: string;
}

function getZoneClockParts(now: Date, timeZone: string): { hours: number; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return { hours: h, minutes: m };
}

export function skyPhaseForTime(hours: number, minutes: number): SkyPhase {
  const total = hours * 60 + minutes;
  if (total >= 4 * 60 + 30 && total < 7 * 60) return 'dawn';
  if (total >= 7 * 60 && total < 16 * 60 + 30) return 'day';
  if (total >= 16 * 60 + 30 && total < 19 * 60) return 'sunset';
  return 'night';
}

export function weatherForPhase(phase: SkyPhase): { icon: string; label: string } {
  switch (phase) {
    case 'dawn':
      return { icon: '🌅', label: 'Sunrise' };
    case 'day':
      return { icon: '☀️', label: 'Sunny' };
    case 'sunset':
      return { icon: '🌇', label: 'Golden Hour' };
    case 'night':
      return { icon: '🌙', label: 'Starry Night' };
  }
}

export function getWorldTimeState(): WorldTimeState {
  const now = new Date();

  const sydneyTime = new Intl.DateTimeFormat('en-AU', {
    timeZone: 'Australia/Sydney',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  const dumagueteTime = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  const localTime = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  const ph = getZoneClockParts(now, 'Asia/Manila');
  const syd = getZoneClockParts(now, 'Australia/Sydney');
  const skyPhase = skyPhaseForTime(ph.hours, ph.minutes);
  const weather = weatherForPhase(skyPhase);

  return {
    sydneyTime,
    dumagueteTime,
    localTime,
    localHours: now.getHours(),
    localMinutes: now.getMinutes(),
    localSeconds: now.getSeconds(),
    dumagueteHours: ph.hours,
    dumagueteMinutes: ph.minutes,
    sydneyHours: syd.hours,
    sydneyMinutes: syd.minutes,
    isDaytime: ph.hours >= 6 && ph.hours < 18,
    skyPhase,
    weatherIcon: weather.icon,
    weatherLabel: weather.label,
  };
}
