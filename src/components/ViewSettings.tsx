import { useEffect, useState } from 'react';

const ZOOMS = [0.75, 0.8, 0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.2, 1.25, 1.5];
const SIZES = [0.75, 0.85, 1, 1.1, 1.25, 1.5];
const defaults = () => ({ zoom: window.innerWidth < 600 ? 1.25 : 1, ui: 1, lighting: true });

export function useViewSettings() {
  const [view, setView] = useState(() => {
    try {
      return { ...defaults(), ...JSON.parse(localStorage.getItem('cozy-view') ?? '{}') };
    } catch {
      return defaults();
    }
  });
  useEffect(() => {
    document.documentElement.style.setProperty('--ui', String(view.ui));
    try {
      localStorage.setItem('cozy-view', JSON.stringify(view));
    } catch {
      /* not remembered */
    }
  }, [view]);
  return [view as ReturnType<typeof defaults>, setView] as const;
}

const btn = 'min-w-[36px] min-h-[36px] px-2 rounded-lg border border-amber-400/40';

export function ViewSettings({
  view,
  onChange,
  onExit,
  onOpenChange,
  open: controlledOpen,
  hideTrigger = false,
}: {
  view: ReturnType<typeof defaults>;
  onChange: (v: ReturnType<typeof defaults>) => void;
  onExit: () => void;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  hideTrigger?: boolean;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (nextOpen: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };
  const row = (name: string, key: 'zoom' | 'ui', steps: number[]) => {
    const i = Math.max(0, steps.indexOf(view[key]));
    const set = (value: number) => onChange({ ...view, [key]: value });
    return (
      <div className="flex items-center gap-1">
        <span className="w-12">{name}</span>
        <button type="button" aria-label={`${name} smaller`} className={btn} onClick={() => set(steps[Math.max(0, i - 1)])}>−</button>
        <button type="button" title="Reset" className={`${btn} w-14`} onClick={() => set(defaults()[key])}>{Math.round(view[key] * 100)}%</button>
        <button type="button" aria-label={`${name} larger`} className={btn} onClick={() => set(steps[Math.min(steps.length - 1, i + 1)])}>+</button>
      </div>
    );
  };
  return (
    <div className="relative">
      {!hideTrigger && <button type="button" title="View settings" aria-expanded={open} onClick={() => setOpen(!open)} className="p-2.5 rounded-xl bg-[#1e1b18]/85 border border-amber-400/30 text-amber-100 text-xs leading-4">⚙</button>}
      {open && (
        <div className="hud-settings-menu space-y-1 p-2 rounded-xl bg-[#1e1b18] border border-amber-400/30 text-xs font-mono text-amber-100">
          {row('Zoom', 'zoom', ZOOMS)}
          {row('Menus', 'ui', SIZES)}
          <button type="button" className={`${btn} w-full`} onClick={() => onChange({ ...view, lighting: !view.lighting })}>
            Lighting: {view.lighting ? 'on' : 'off'}
          </button>
          <button type="button" className={`${btn} w-full text-rose-200`} onClick={() => { setOpen(false); onOpenChange?.(false); onExit(); }}>
            Exit to lobby
          </button>
        </div>
      )}
    </div>
  );
}
