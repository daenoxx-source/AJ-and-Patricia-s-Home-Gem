import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

type Tab = 'here' | 'emotes' | 'us' | 'room' | 'move';

const chip =
  'min-h-[40px] px-2 py-1.5 rounded-xl text-xs font-mono border bg-[#1e1b18]/90 border-amber-400/40 text-amber-100';

export function ActionBubble({ context, onAction }: { context: Context; onAction: (kind: string) => void }) {
  const priority = (kind: string) =>
    kind === 'getup' || kind === 'close_fridge' ? 0
      : kind === 'feed' ? 1
        : kind === 'dress' ? 2
          : kind === 'sweep' || kind === 'tidy' ? 4 : 3;
  const actions = [...new Set([
    ...(context.busy ? [context.fridge ? 'close_fridge' : 'getup'] : []),
    ...context.near,
    ...(context.busy && context.dining ? ['eat'] : []),
    ...(context.close && !context.busy ? ['hug', 'wave'] : []),
  ])].sort((a, b) => priority(a) - priority(b)).slice(0, 2);
  if (!actions.length) return null;
  return (
    <div id="action-bubble" role="group" aria-label="Nearby actions"
      className="fixed z-[2] invisible flex flex-col gap-0.5 w-max max-w-[150px] p-1 rounded-lg border-2 border-[#2a1810] bg-[#fff3d6]/95 shadow-md"
      onPointerDown={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}>
      {actions.map((kind) => (
        <button key={kind} type="button"
          className="min-h-[32px] px-2 py-1 rounded-md text-xs leading-tight font-mono text-left font-medium text-[#2a1810] hover:bg-amber-300/90"
          onClick={(event) => { event.stopPropagation(); event.currentTarget.blur(); onAction(kind); }}>
          {LABELS[kind] ?? kind}
        </button>
      ))}
    </div>
  );
}

export function ActionPanel({
  context,
  gait,
  onAction,
  onReactions,
  activeTab,
  onActiveTabChange,
}: {
  context: Context;
  gait: string;
  onAction: (kind: string) => void;
  onReactions: () => void;
  activeTab?: Tab | null;
  onActiveTabChange?: (tab: Tab | null) => void;
}) {
  const [internalTab, setInternalTab] = useState<Tab | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [pickerContainer, setPickerContainer] = useState<HTMLElement | null>(null);
  const controlled = activeTab !== undefined;
  const tab = controlled ? activeTab : internalTab;
  const setTab = (nextTab: Tab | null) => {
    if (controlled) onActiveTabChange?.(nextTab);
    else setInternalTab(nextTab);
  };
  const shown: Tab | null = tab === 'us' && !context.partner ? null : tab;

  useEffect(() => {
    setPickerContainer(panelRef.current?.closest('.cozy-hud-root')?.parentElement ?? document.body);
  }, []);

  useEffect(() => {
    if (!shown) return;
    const close = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest('[data-action-panel], [data-action-picker]')) {
        if (controlled) onActiveTabChange?.(null);
        else setInternalTab(null);
      }
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [shown, controlled, onActiveTabChange]);

  const items: Record<Tab, string[]> = {
    here: EMOTES,
    emotes: EMOTES,
    us: TOGETHER,
    room: [...new Set([...(context.busy ? [context.fridge ? 'close_fridge' : 'getup'] : []), ...context.near, ...context.room])],
    move: ['gait', 'jump', 'floor'],
  };
  const label = (kind: string) =>
    kind === 'gait' ? `Gait: ${gait}` : kind === 'floor' ? 'Sit floor' : LABELS[kind] ?? kind;

  const tabs: [Tab | 'map', string, string][] = [
    ['here', "I'm Here", '🏠'],
    ['us', 'Together', '💕'],
    ['emotes', 'Feelings', '😊'],
    ['room', 'Room', '🛋️'],
    ['move', 'Wander', '🐾'],
    ['map', 'Map', '🗺️'],
  ];
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

  return (
    <div ref={panelRef} data-action-panel className="action-panel"
      onPointerDown={stop} onMouseDown={stop} onMouseUp={stop} onTouchStart={stop}>
      {shown && pickerContainer && createPortal(
        <div data-action-picker key={shown} className="hud-reaction-picker action-flyout flex flex-col gap-1 overscroll-contain p-1.5 rounded-xl bg-[#492618] border border-amber-400/30"
          onPointerDown={stop} onMouseDown={stop} onTouchStart={stop}
          aria-label={`${shown === 'here' ? "I'm Here" : shown === 'move' ? 'Wander' : shown === 'us' ? 'Together' : shown === 'room' ? 'Room' : shown} actions`}>
          <button type="button" className={chip} onClick={() => setTab(null)}>← Back</button>
          {items[shown].length === 0 && (
            <span className="text-[11px] font-mono text-amber-100/70 p-1">Nothing to do here</span>
          )}
          {items[shown].map((kind) => (
            <button
              key={kind}
              type="button"
              className={`${chip} capitalize`}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                onAction(kind);
                // close after picking, so the house stays visible
                if (kind !== 'gait') setTab(null);
              }}
            >
              {label(kind)}
            </button>
          ))}
        </div>,
        pickerContainer,
      )}
      <div className="action-tabs flex flex-col gap-1.5">
        {tabs.map(([id, name, icon]) => {
          const disabled = id === 'us' && !context.partner;
          return (
            <button
              key={id}
              type="button"
              disabled={disabled}
              aria-disabled={disabled || undefined}
              title={disabled ? 'Move close to your partner to interact together' : undefined}
              aria-expanded={id === 'here' || id === 'move' || id === 'us' || id === 'room' ? shown === id : undefined}
              className={`${chip} action-hud-button ${shown === id ? '!bg-amber-500 !text-[#1e1b18] font-bold' : ''} ${disabled ? 'action-hud-disabled' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                if (disabled) return;
                if (id === 'map') {
                  setTab(null);
                  return onAction('map');
                }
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
          );
        })}
      </div>
    </div>
  );
}
