import { SCHEDULE } from '../data/dailySchedule';

export type Who = 'aj' | 'pat';
export const PEOPLE: Who[] = ['aj', 'pat'];
export const NAMES: Record<Who, string> = { aj: 'AJ', pat: 'Patricia' };
export type Slot = 'solo' | 'c1' | 'c2' | 'lucy' | 'qotd';

/** v is null after an undo. The newest write wins, so two devices can be merged safely. */
export interface Entry { v: string | null; at: number }
export interface DailyState {
  start: string; // yyyy-mm-dd of Day 1 (a Thursday)
  startAt: number; // 0 until someone changes it
  done: Record<string, Entry>; // "day|slot|who"
}

const DAY_MS = 86_400_000;
/** One shared calendar day for both players, whatever their own timezones. */
export const todayKey = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(now);

export function lastThursday(date = todayKey()): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 3) % 7));
  return d.toISOString().slice(0, 10);
}

export const createDaily = (): DailyState => ({ start: lastThursday(), startAt: 0, done: {} });

export const dayNumber = (start: string, date = todayKey()) =>
  Math.max(1, Math.round((Date.parse(date) - Date.parse(start)) / DAY_MS) + 1);

export const BONUS = [
  ['Personal', 'Fresh Start'], ['Personal', 'Taste Day'], ['Personal', 'Wind-down'],
  ['Love', 'Together'], ['Love', 'Feature Film'], ['Love', 'Starry Night'], ['Lucy', 'Slow Sunday'],
] as const; // Monday first from index 0

export function planFor(day: number) {
  const [solo, c1, c2, lucy, q] = SCHEDULE[(day - 1) % SCHEDULE.length].split(',');
  // Day 1 is Thursday, which is index 3 in BONUS.
  return { solo, c1, c2, lucy, question: Number(q) - 1, bonus: BONUS[(day + 2) % 7] };
}

export function mergeDaily(a?: DailyState, b?: DailyState): DailyState {
  if (!a || !b) return a ?? b ?? createDaily();
  const newer = b.startAt > a.startAt || (b.startAt === a.startAt && b.start < a.start) ? b : a;
  const done = { ...a.done };
  const isQotdKey = (k: string) => /^\d+\|qotd\|(aj|pat)$/.test(k);
  const nonEmpty = (e?: Entry) => Boolean(e?.v && e.v.trim().length > 0);
  for (const [key, entry] of Object.entries(b.done)) {
    const mine = done[key];
    if (isQotdKey(key)) {
      if (nonEmpty(mine) && nonEmpty(entry)) {
        if (entry.at < mine.at) done[key] = entry;
      } else if (nonEmpty(entry)) {
        done[key] = entry;
      } else if (!mine || entry.at > mine.at) {
        done[key] = entry;
      }
    } else if (!mine || entry.at > mine.at) {
      done[key] = entry;
    }
  }
  return { start: newer.start, startAt: newer.startAt, done };
}

export const valueOf = (s: DailyState, day: number, slot: Slot, who: Who) =>
  s.done[`${day}|${slot}|${who}`]?.v ?? null;

export const hasQotdAnswer = (s: DailyState, day: number, who: Who) => {
  const v = valueOf(s, day, 'qotd', who);
  return v !== null && v.trim().length > 0;
};

export const isQotdComplete = (s: DailyState, day: number) =>
  PEOPLE.every((who) => hasQotdAnswer(s, day, who));

export const mark = (s: DailyState, day: number, slot: Slot, who: Who, v: string | null): DailyState => {
  if (slot === 'qotd' && (isQotdComplete(s, day) || hasQotdAnswer(s, day, who))) return s;
  return {
    ...s,
    done: { ...s.done, [`${day}|${slot}|${who}`]: { v, at: Date.now() } },
  };
};

export interface Meters { aj: number; pat: number; love: number; lucy: number }

/** Meters are worked out from what was done, so syncing can never count anything twice. */
export function meters(s: DailyState): Meters {
  const m: Meters = { aj: 0, pat: 0, love: 0, lucy: 0 };
  const days = new Set(Object.keys(s.done).map((key) => Number(key.split('|')[0])));
  for (const day of days) {
    const plan = planFor(day);
    const both = (slot: Slot) => PEOPLE.every((who) => valueOf(s, day, slot, who) !== null);

    for (const who of PEOPLE) {
      const solo = valueOf(s, day, 'solo', who);
      if (solo === null) continue;
      m[who] += plan.solo.startsWith('SM') ? (solo === 'loss' ? 10 : 20) : 15;
    }
    for (const slot of ['c1', 'c2'] as const) {
      if (!both(slot)) continue;
      const id = plan[slot];
      const love = id.startsWith('CM') ? 25 : 20;
      const personal = id.startsWith('CB') || id === 'CA08' ? 10 : id.startsWith('CM') ? 0 : 5;
      m.love += love;
      m.aj += personal;
      m.pat += personal;
    }
    const carers = PEOPLE.filter((who) => valueOf(s, day, 'lucy', who) !== null);
    if (carers.length) {
      m.lucy += 20;
      if (plan.lucy === 'K07') carers.forEach((who) => { m[who] += 10; });
    }
    if (both('qotd')) m.love += 15;

    // Weekly bonus: everything on the day is finished.
    if (carers.length && (['solo', 'c1', 'c2', 'qotd'] as const).every(both)) {
      const [meter] = plan.bonus;
      if (meter === 'Love') m.love += 25;
      else if (meter === 'Lucy') m.lucy += 25;
      else { m.aj += 25; m.pat += 25; }
    }
  }
  return m;
}

/** Points earned and available on one shared calendar day. */
export function dailyMeters(s: DailyState, day: number): { earned: Meters; possible: Meters } {
  const prefix = `${day}|`;
  const done = Object.fromEntries(Object.entries(s.done).filter(([key]) => key.startsWith(prefix)));
  const complete: DailyState = { ...s, done: {} };
  for (const slot of ['solo', 'c1', 'c2', 'lucy', 'qotd'] as const) {
    for (const who of PEOPLE) {
      complete.done[`${day}|${slot}|${who}`] = { v: slot === 'solo' ? 'win' : 'done', at: 0 };
    }
  }
  return { earned: meters({ ...s, done }), possible: meters(complete) };
}
