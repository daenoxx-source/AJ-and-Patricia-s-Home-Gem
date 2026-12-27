import { useState } from 'react';
import { ACTIVITIES } from '../game/interactions';
import type { Context } from '../game/HouseScene';

const LABELS: Record<string, string> = {
  ...Object.fromEntries(ACTIVITIES.map(([kind, label]) => [kind, label])),
  pet: 'Pet Lucy',
  feed: 'Feed Lucy',
  call_lucy: 'Call Lucy',
  play_lucy: 'Play with Lucy',
  pick: 'Pick up',
  put: 'Put down',
  getup: 'Get up',
  close_fridge: 'Close fridge',
  hug: 'Hug',
  hold: 'Hold hands',
  kiss: 'Kiss',
  duet: 'Dance together',
  cuddle: 'Cuddle',
  wave: 'Wave',
};
const EMOTES = ['wave', 'love', 'laugh', 'sad', 'cheer', 'clap', 'wow', 'shy', 'point', 'shrug', 'stretch', 'dance'];
const TOGETHER = ['hug', 'hold', 'kiss', 'duet', 'cuddle'];

type Tab = 'here' | 'emotes' | 'us' | 'move';

const chip =
  'min-h-[40px] px-2 py-1.5 rounded-xl text-xs font-mono border bg-[#1e1b18]/90 border-amber-400/40 text-amber-100';

export function ActionPanel({
  context,
  gait,
  onAction,
  onReactions,
}: {
  context: Context;
  gait: string;
  onAction: (kind: string) => void;
  onReactions: () => void;
}) {
  const [tab, setTab] = useState<Tab | null>(null);
  const shown: Tab | null = tab === 'us' && !context.partner ? null : tab;

  const items: Record<Tab, string[]> = {
    here: [...(context.busy ? [context.fridge ? 'close_fridge' : 'getup'] : []), ...context.room, ...context.near.filter((k) => k === 'pick' || k === 'put')],
    emotes: EMOTES,
    us: TOGETHER,
    move: ['gait', 'jump', 'floor'],
  };
  const label = (kind: string) =>
    kind === 'gait' ? `Gait: ${gait}` : kind === 'floor' ? 'Sit floor' : LABELS[kind] ?? kind;

  const tabs: [Tab | 'map' | 'wander' | 'look' | 'cupboard', string, string][] = [
    ['here', "I'm Here", '🏠'],
    ['emotes', 'Feelings', '😊'],
    ['wander', 'Wander', '🐾'],
    ['look', 'Look Around', '🔭'],
    ['cupboard', 'Cupboard', '🗄️'],
    ['map', 'Map', '🗺️'],
  ];

  return (
    <div className="ui-scale action-panel absolute top-16 right-3 z-30 flex items-start gap-1.5"
      onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      {shown && (
        <div key={shown} className="action-flyout flex flex-col gap-1 w-[132px] overflow-y-auto overscroll-contain p-1.5 rounded-2xl bg-[#1e1b18]/80 border border-amber-400/30">
          {items[shown].length === 0 && (
            <span className="text-[11px] font-mono text-amber-100/70 p-1">Nothing to do here</span>
          )}
          {items[shown].map((kind) => (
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
        </div>
      )}
      <div className="action-tabs flex flex-col gap-1.5 w-[72px]">
        {tabs.map(([id, name, icon]) => (
          <button
            key={id}
            type="button"
            aria-pressed={shown === id}
            className={`${chip} action-hud-button ${shown === id ? '!bg-amber-500 !text-[#1e1b18] font-bold' : ''}`}
            onClick={(e) => {
              e.currentTarget.blur();
              if (id === 'map') return onAction('map');
              if (id === 'wander') return onAction('wander');
              if (id === 'cupboard') return onAction('cupboard');
              if (id === 'look') return onAction('floor');
              if (id === 'emotes') {
                onReactions();
                setTab(null);
                return;
              }
              setTab(shown === id ? null : id);
            }}
          >
            <span aria-hidden="true" className="action-hud-icon">{icon}</span>
            <span>{name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** the few things within reach, floating tightly beside the character */
export function ActionBubble({ context, onAction }: { context: Context; onAction: (kind: string) => void }) {
  const wardrobe = context.near.includes('dress') ? ['dress'] : [];
  const near = context.busy
    ? [context.fridge ? 'close_fridge' : 'getup', ...wardrobe, ...(context.dining ? ['eat', 'sip'] : [])]
    : [...wardrobe, ...context.near.filter((kind) => kind !== 'dress'), ...(context.close ? ['hug', 'wave'] : [])];
  const visible = near
    .filter((kind) => kind !== 'sweep' && kind !== 'tidy')
    .slice(0, context.dining ? 3 : 2);
  return (
    <div
      id="action-bubble"
      className="absolute z-20 flex flex-col gap-0.5 w-fit max-w-[116px] p-0.5 rounded-lg border-[1.5px] border-[#2a1810] bg-[#fff3d6]/95 shadow-md empty:hidden"
      onMouseDown={(e) => e.stopPropagation()}
      onMouseUp={(e) => e.stopPropagation()}
    >
      {visible.map((kind) => (
        <button
          key={kind}
          type="button"
          className="px-2 py-0.5 rounded-md text-[10.5px] leading-tight font-mono font-medium text-[#2a1810] whitespace-nowrap hover:bg-amber-300/90 transition-colors"
          onClick={(e) => {
            e.currentTarget.blur();
            onAction(kind);
          }}
        >
          {LABELS[kind] ?? kind}
        </button>
      ))}
    </div>
  );
}
