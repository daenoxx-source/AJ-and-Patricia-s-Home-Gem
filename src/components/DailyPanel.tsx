import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { QUESTIONS, TASKS } from '../data/dailySchedule';
import {
  dayNumber, DailyState, lastThursday, NAMES, PEOPLE, planFor, Slot, todayKey, valueOf, Who,
} from '../utils/daily';

interface Props {
  daily: DailyState;
  who: Who;
  onMark: (day: number, slot: Slot, value: string | null) => void;
  onGo: (taskId: string, day: number, slot: Slot) => void;
  onStart: (start: string) => void;
  onClose: () => void;
}

const button = 'min-h-[32px] px-2 rounded-md text-[11px] font-bold border border-[#8c633b]';
const primary = `${button} bg-[#597957] text-white hover:bg-[#486746]`;
const quiet = `${button} bg-[#fff4d8] text-[#563923] hover:bg-[#f5dfb6]`;

export function DailyPanel({ daily, who, onMark, onGo, onStart, onClose }: Props) {
  const [date, setDate] = useState(todayKey);
  const [draft, setDraft] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => setDate(todayKey()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const day = dayNumber(daily.start, date);
  useEffect(() => { setDraft(''); }, [day, who]);
  const plan = planFor(day);
  const partner = PEOPLE.find((p) => p !== who)!;
  const mine = valueOf(daily, day, 'qotd', who);

  const row = (slot: Slot, id: string, label: string) => {
    const done = valueOf(daily, day, slot, who);
    const other = valueOf(daily, day, slot, partner);
    const shared = slot === 'c1' || slot === 'c2';
    const game = id.startsWith('SM');
    const status = slot === 'lucy'
      ? done ? 'You did it' : other ? `${NAMES[partner]} did it` : 'Not done yet'
      : shared
        ? done && other ? 'Done together' : done ? `Waiting for ${NAMES[partner]}` : other ? `${NAMES[partner]} is ready` : 'Not done yet'
        : done ? (done === 'win' ? 'Won' : done === 'loss' ? 'Played' : 'Done') : 'Not done yet';
    return (
      <li key={slot} className="flex items-start gap-2 border-t border-[#c7a77a] py-2.5">
        <span aria-hidden="true" className={`mt-1 h-3 w-3 shrink-0 border-2 border-[#876344] ${done || (slot === 'lucy' && other) ? 'bg-[#72936a]' : 'bg-[#fff8e6]'}`} />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#876344]">{label}</p>
          <p className="text-xs font-bold leading-snug text-[#47301f]">{TASKS[id]}</p>
          <p className="mt-1 text-[10px] text-[#657c4d]">{status}</p>
        </div>
        <div className="flex shrink-0 flex-col items-stretch gap-1">
          {done === null && (slot !== 'lucy' || other === null) && (
            <>
              <button type="button" className={quiet} onClick={() => onGo(id, day, slot)}>Go there</button>
              <button type="button" className={primary} onClick={() => onMark(day, slot, game ? 'win' : 'done')}>
                {game ? 'I won' : 'Mark done'}
              </button>
              {game && <button type="button" className={quiet} onClick={() => onMark(day, slot, 'loss')}>I lost</button>}
            </>
          )}
          {done !== null && <button type="button" className={quiet} onClick={() => onMark(day, slot, null)}>Undo</button>}
        </div>
      </li>
    );
  };

  const answerHistory = Object.keys(daily.done)
    .filter((key) => key.endsWith('|qotd|aj') || key.endsWith('|qotd|pat'))
    .map((key) => {
      const [dayText, , person] = key.split('|');
      const answerDay = Number(dayText);
      const calendarDate = new Date(Date.parse(daily.start) + (answerDay - 1) * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const answer = daily.done[key]?.v;
      return answer ? {
        key,
        day: answerDay,
        person: person as Who,
        calendarDate,
        answer,
        question: QUESTIONS[planFor(answerDay).question],
      } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.day - a.day || b.person.localeCompare(a.person));

  return (
    <aside aria-label="Daily journal" className="daily-panel absolute left-3 z-30 flex flex-col overflow-hidden rounded-xl border-2 border-[#65452d] bg-[#f7e7c2] font-mono shadow-[3px_4px_0_#30201680]"
      onKeyDown={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <div className="daily-panel-header shrink-0 border-b-2 border-[#a97d4b] bg-[#76533a] px-3 py-2 text-[#fff1d2]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">Daily Tasks <span className="text-[#f6d692]">· Day {day}</span></h2>
          </div>
          <button type="button" aria-label="Close daily journal" className="rounded-md p-1 hover:bg-[#96704c]" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
      </div>
      <div className="min-h-0 overflow-y-auto overscroll-contain px-3 pb-3">
        <div className="py-2">
          <h3 className="text-xs font-bold text-[#5b3b26]">Today&apos;s tasks</h3>
          <p className="mt-1 text-[10px] leading-snug text-[#806246]">{plan.bonus[1]}: finish everything for +25 {plan.bonus[0]}.</p>
          <p className="mt-1 text-[10px] text-[#806246]">Playing as {NAMES[who]}</p>
        </div>
        <ul>
          {row('solo', plan.solo, 'Just you')}
          {row('c1', plan.c1, 'Together')}
          {row('c2', plan.c2, 'Together')}
          {row('lucy', plan.lucy, 'Lucy')}
        </ul>
        <section className="mt-2 rounded-lg border-2 border-[#c7a77a] bg-[#fff8e6] px-2 py-2" aria-labelledby="daily-question">
          <h3 id="daily-question" className="text-xs font-bold text-[#5b3b26]">Question of the day</h3>
          <p className="mt-1 text-xs leading-snug text-[#47301f]">{QUESTIONS[plan.question]}</p>
          <dl className="mt-2 space-y-1.5">
            {PEOPLE.map((person) => (
              <div key={person} className="rounded-md border border-[#d6bb92] bg-[#fff8e6] p-2 text-xs">
                <dt className="text-[10px] font-bold text-[#806246]">{NAMES[person]}{person === who ? ' (you)' : ''}</dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words text-[#47301f]">{valueOf(daily, day, 'qotd', person) ?? 'Not answered yet'}</dd>
              </div>
            ))}
          </dl>
          <button type="button" className={`${quiet} mt-2 w-full`} onClick={() => setShowHistory((open) => !open)}>
            {showHistory ? 'Hide answer history' : 'View all answers'}
          </button>
          {showHistory && (
            <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto rounded-md border border-[#d6bb92] bg-[#fffaf0] p-2">
              {answerHistory.length === 0 ? (
                <p className="text-[10px] text-[#806246]">No saved answers yet.</p>
              ) : answerHistory.map((item) => (
                <article key={item.key} className="border-b border-[#e2cfa9] pb-1.5 last:border-0">
                  <p className="text-[9px] font-bold text-[#806246]">{item.calendarDate} · {NAMES[item.person]} · Day {item.day}</p>
                  <p className="mt-0.5 text-[10px] leading-snug text-[#47301f]">{item.answer}</p>
                </article>
              ))}
            </div>
          )}
          {mine === null ? (
            <form className="mt-2" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { onMark(day, 'qotd', draft.trim()); setDraft(''); } }}>
              <label htmlFor="daily-answer" className="text-[10px] font-bold text-[#806246]">Your answer</label>
              <textarea id="daily-answer" value={draft} maxLength={500} onChange={(e) => setDraft(e.target.value)} className="mt-1 w-full rounded-md border border-[#b9986d] bg-[#fffaf0] p-2 text-xs text-[#47301f]" rows={3} />
              <button type="submit" className={`${primary} disabled:opacity-50`} disabled={!draft.trim()}>Save answer</button>
            </form>
          ) : (
            <p className="mt-2 text-[10px] font-bold text-[#657c4d]">Answer saved</p>
          )}
        </section>
        <label className="mt-4 flex flex-wrap items-center gap-2 text-[10px] text-[#806246]">
          Day 1 (Thursday)
          <input type="date" value={daily.start} max={date} onChange={(e) => e.target.value && onStart(lastThursday(e.target.value))} className="rounded border border-[#b9986d] bg-[#fff8e6] px-1 text-[#47301f]" />
        </label>
      </div>
    </aside>
  );
}
