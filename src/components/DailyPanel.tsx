import { useState } from 'react';
import { X } from 'lucide-react';
import { QUESTIONS, TASKS } from '../data/dailySchedule';
import {
  dayNumber, DailyState, lastThursday, meters, NAMES, PEOPLE, planFor, Slot, todayKey, valueOf, Who,
} from '../utils/daily';

interface Props {
  daily: DailyState;
  who: Who;
  onMark: (day: number, slot: Slot, value: string | null) => void;
  onGo: (taskId: string, day: number, slot: Slot) => void;
  onStart: (start: string) => void;
  onClose: () => void;
}

const button = 'min-h-[36px] px-3 rounded-lg text-xs border';
const primary = `${button} bg-emerald-700 border-emerald-400 text-white`;
const quiet = `${button} border-amber-400/40 text-amber-100`;

export function DailyPanel({ daily, who, onMark, onGo, onStart, onClose }: Props) {
  const day = dayNumber(daily.start, todayKey());
  const plan = planFor(day);
  const partner = PEOPLE.find((p) => p !== who)!;
  const [draft, setDraft] = useState('');
  const totals = meters(daily);
  const mine = valueOf(daily, day, 'qotd', who);
  const theirs = valueOf(daily, day, 'qotd', partner);

  const row = (slot: Slot, id: string, label: string) => {
    const done = valueOf(daily, day, slot, who);
    const other = valueOf(daily, day, slot, partner);
    const shared = slot === 'c1' || slot === 'c2';
    const game = id.startsWith('SM');
    const status = slot === 'lucy'
      ? done ? 'You did it' : other ? `${NAMES[partner]} did it` : ''
      : shared
        ? done && other ? 'Done together' : done ? `Waiting for ${NAMES[partner]}` : other ? `${NAMES[partner]} is ready` : ''
        : done ? (done === 'win' ? 'Won' : done === 'loss' ? 'Played' : 'Done') : '';
    return (
      <li className="border-t border-amber-400/20 py-3">
        <p className="text-[11px] text-amber-200/70">{label}</p>
        <p className="text-sm text-amber-50">{TASKS[id]}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {done === null && (slot !== 'lucy' || other === null) && (
            <>
              <button type="button" className={quiet} onClick={() => onGo(id, day, slot)}>Go there</button>
              <button type="button" className={primary} onClick={() => onMark(day, slot, game ? 'win' : 'done')}>
                {game ? 'I won' : 'Mark done'}
              </button>
              {game && <button type="button" className={quiet} onClick={() => onMark(day, slot, 'loss')}>I lost</button>}
            </>
          )}
          {status && <span className="text-xs text-emerald-300">{status}</span>}
          {done !== null && <button type="button" className="text-xs underline text-amber-200/70" onClick={() => onMark(day, slot, null)}>Undo</button>}
        </div>
      </li>
    );
  };

  return (
    <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/60 p-3" onKeyDown={(e) => e.stopPropagation()}>
      <div role="dialog" aria-modal="true" aria-label="Today" className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl border border-amber-400/50 bg-[#1e1b18] p-4 font-mono text-amber-100">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-base font-bold">Day {day}</h2>
            <p className="text-xs text-amber-200/70">{plan.bonus[1]}: finish everything for +25 {plan.bonus[0]}</p>
          </div>
          <button type="button" aria-label="Close" className="p-2" onClick={onClose}><X className="w-4 h-4" /></button>
        </div>
        <dl className="my-3 grid grid-cols-4 gap-2 text-center">
          {([['AJ', totals.aj], ['Patricia', totals.pat], ['Love', totals.love], ['Lucy', totals.lucy]] as const).map(([name, value]) => (
            <div key={name}>
              <dt className="text-[10px] text-amber-200/70">{name}</dt>
              <dd className="text-lg font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-[11px] text-amber-200/70">You’re playing as {NAMES[who]}.</p>
        <ul>
          {row('solo', plan.solo, 'Just you')}
          {row('c1', plan.c1, 'Together')}
          {row('c2', plan.c2, 'Together')}
          {row('lucy', plan.lucy, 'Lucy')}
        </ul>
        <div className="border-t border-amber-400/20 pt-3">
          <p className="text-[11px] text-amber-200/70">Question of the day</p>
          <p className="text-sm text-amber-50">{QUESTIONS[plan.question]}</p>
          {mine === null ? (
            <div className="mt-2">
              <textarea aria-label="Your answer" value={draft} maxLength={500} onChange={(e) => setDraft(e.target.value)} className="w-full rounded-lg border border-amber-400/30 bg-black/30 p-2 text-sm" rows={3} />
              <button type="button" className={primary} disabled={!draft.trim()} onClick={() => { onMark(day, 'qotd', draft.trim()); setDraft(''); }}>Save answer</button>
              {theirs !== null && <p className="mt-1 text-xs text-emerald-300">{NAMES[partner]} has answered. Save yours to see it.</p>}
            </div>
          ) : (
            <div className="mt-2 space-y-1 text-xs break-words">
              <p>You: {mine}</p>
              <p>{NAMES[partner]}: {theirs ?? 'not answered yet'}</p>
              <button type="button" className="underline text-amber-200/70" onClick={() => { setDraft(mine); onMark(day, 'qotd', null); }}>Edit my answer</button>
            </div>
          )}
        </div>
        <label className="mt-4 flex items-center gap-2 text-[11px] text-amber-200/70">
          Day 1 (snaps to a Thursday)
          <input type="date" value={daily.start} max={todayKey()} onChange={(e) => e.target.value && onStart(lastThursday(e.target.value))} className="bg-black/30 rounded px-1 [color-scheme:dark]" />
        </label>
      </div>
    </div>
  );
}
