export interface WorldTimeState {
  sydneyTime: string;
  dumagueteTime: string;
  localTime: string;
  localHours: number;
  localMinutes: number;
  localSeconds: number;
  isDaytime: boolean;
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

  const phHour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      hour: 'numeric',
      hour12: false,
    }).format(now)
  );

  return {
    sydneyTime,
    dumagueteTime,
    localTime,
    localHours: now.getHours(),
    localMinutes: now.getMinutes(),
    localSeconds: now.getSeconds(),
    isDaytime: phHour >= 6 && phHour < 18,
  };
}
