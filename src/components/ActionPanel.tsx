import { useState } from 'react';
import { ACTIVITIES } from '../game/interactions';
import type { Context } from '../game/HouseScene';

const LABELS: Record<string, string> = {
  ...Object.fromEntries(ACTIVITIES.map(([kind, label]) => [kind, label])),
  pet: 'Pet Lucy',
  feed: 'Feed Lucy',
  pick: 'Pick up',
  put: 'Put down',
  getup: 'Get up',
  hug: 'Hug',
  hold: 'Hold hands',
  kiss: 'Kiss',
  duet: 'Dance together',
  cuddle: 'Cuddle',
  wave: 'Wave',
};
const EMOTES = ['wave', 'love', 'laugh', 'sad', 'cheer', 'clap', 'wow', 'shy', 'point', 'shrug', 'stretch', 'dance'];
const TOGETHER = ['hug', 'hold', 'kiss', 'duet', 'cuddle'];

/** three actions at a time; More steps through the rest */
function paged(list: string[], page: number) {
  const pages = Math.max(1, Math.ceil(list.length / 3));
  const at = page % pages;
  return { pages, at, visible: list.slice(at * 3, at * 3 + 3) };
}

type Tab = 'here' | 'emotes' | 'us' | 'move';

const chip =
  'min-h-[40px] px-2 py-1.5 rounded-xl text-xs font-mono border bg-[#1e1b18]/90 border-amber-400/40 text-amber-100';

export function ActionPanel({
  context,
  gait,
  onAction,
}: {
  context: Context;
  gait: string;
  onAction: (kind: string) => void;
}) {
  const [tab, setTab] = useState<Tab | null>(null);
  const [page, setPage] = useState(0);
  const shown: Tab | null = tab === 'us' && !context.partner ? null : tab;

  const items: Record<Tab, string[]> = {
    here: [...(context.busy ? ['getup'] : []), ...context.room, ...context.near.filter((k) => k === 'pick' || k === 'put')],
    emotes: EMOTES,
    us: TOGETHER,
    move: ['gait', 'jump', 'floor'],
  };
  const label = (kind: string) =>
    kind === 'gait' ? `Gait: ${gait}` : kind === 'floor' ? 'Sit floor' : LABELS[kind] ?? kind;

  const { pages, at, visible } = paged(shown ? items[shown] : [], page);

  const tabs: [Tab | 'map', string][] = [
    ['here', 'Here'],
    ['emotes', 'Emotes'],
    ...(context.partner ? ([['us', 'Us ♥']] as [Tab, string][]) : []),
    ['move', 'Move'],
    ['map', 'Map'],
  ];

  return (
    <div className="ui-scale action-panel absolute top-16 right-3 z-30 flex items-start gap-1.5">
      {shown && (
        <div className="action-flyout flex flex-col gap-1 w-[132px] overflow-y-auto overscroll-contain p-1.5 rounded-2xl bg-[#1e1b18]/80 border border-amber-400/30">
          {items[shown].length === 0 && (
            <span className="text-[11px] font-mono text-amber-100/70 p-1">Nothing to do here</span>
          )}
          {visible.map((kind) => (
            <button
              key={kind}
              type="button"
              className={`${chip} capitalize`}
              onClick={(e) => {
                e.currentTarget.blur();
                onAction(kind);
                // close after picking, so the house stays visible
                if (kind !== 'gait') setTab(null);
              }}
            >
              {label(kind)}
            </button>
          ))}
          {pages > 1 && (
            <button type="button" className={`${chip} opacity-80`} onClick={() => setPage(at + 1)}>
              More {at + 1}/{pages}
            </button>
          )}
        </div>
      )}
      <div className="action-tabs flex flex-col gap-1.5 w-[72px]">
        {tabs.map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={shown === id}
            className={`${chip} ${shown === id ? '!bg-amber-500 !text-[#1e1b18] font-bold' : ''}`}
            onClick={(e) => {
              e.currentTarget.blur();
              if (id === 'map') return onAction('map');
              setTab(shown === id ? null : id);
              setPage(0);
            }}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** the few things within reach, floating over the character */
export function ActionBubble({ context, onAction }: { context: Context; onAction: (kind: string) => void }) {
  const [page, setPage] = useState(0);
  const near = context.busy
    ? ['getup']
    : [...(context.partner ? ['hug', 'wave'] : []), ...context.near];
  const { pages, at, visible } = paged(near, page);
  return (
    <div
      id="action-bubble"
      className="absolute z-20 -translate-x-1/2 -translate-y-full flex flex-col gap-1 w-[128px] p-1.5 rounded-2xl border-2 border-[#2a1810] bg-[#fff3d6] shadow-lg empty:hidden"
    >
      {visible.map((kind) => (
        <button
          key={kind}
          type="button"
          className="min-h-[32px] px-2 py-1 rounded-lg text-xs font-mono text-[#2a1810] hover:bg-amber-300"
          onClick={(e) => {
            e.currentTarget.blur();
            onAction(kind);
          }}
        >
          {LABELS[kind] ?? kind}
        </button>
      ))}
      {pages > 1 && (
        <button
          type="button"
          className="min-h-[28px] rounded-lg text-[11px] font-mono text-[#2a1810]/70 border-t border-[#2a1810]/20"
          onClick={() => setPage(at + 1)}
        >
          More {at + 1}/{pages}
        </button>
      )}
    </div>
  );
}
