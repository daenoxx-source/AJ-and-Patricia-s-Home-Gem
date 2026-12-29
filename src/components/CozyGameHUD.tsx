import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Meters } from '../utils/daily';
import { getWorldTimeState } from '../utils/worldClocks';

export type CozyTask = {
  id: string;
  title: string;
  category: 'JUST YOU' | 'TOGETHER' | 'LUCY';
  done: boolean;
  note?: string;
  game?: boolean;
};

export type CozyAnswer = {
  id: string;
  author: 'AJ' | 'PATRICIA';
  answer: string;
  createdAt: string;
};

export type CozyMood = {
  label: string;
  emoji: string;
};

type CozyGameHUDProps = {
  map: ReactNode;
  tasks: CozyTask[];
  answers: CozyAnswer[];
  questionOfTheDay: string;
  roomName: string;
  dayLabel: string;
  meters: { earned: Meters; possible: Meters };
  currentMood: CozyMood;
  moodOptions: CozyMood[];
  settingsControl: ReactNode;
  actions: ReactNode;
  nearbyActions?: ReactNode;
  buildControls: ReactNode;
  presence: ReactNode;
  journalExtras: ReactNode;
  onTaskToggle: (taskId: string, done: boolean) => void;
  onTaskLoss: (taskId: string) => void;
  onMoodChange: (mood: CozyMood) => void;
  onReaction: (emoji: string) => void;
  onChatSend: (message: string) => void;
  onSave: () => void;
  onOpenStorage: () => void;
  onOpenArrange: () => void;
  onOpenCall: () => void;
  onOpenTheater: () => void;
  onMove: (dx: number, dy: number, active: boolean) => void;
  onAnswerSubmit: (answer: string) => void;
  showCall: boolean;
  showTheater: boolean;
  saveStatus: string;
  callLabel: string;
  callActive?: boolean;
  arrangeActive: boolean;
  storageOpen: boolean;
  theaterActive: boolean;
  qotdClosed?: boolean;
};

const REACTIONS = ['😊', '❤️', '🎁'];

const CSS = `
  .cozy-hud-root {
    --cozy-left: clamp(190px, 18vw, 250px);
    --cozy-top: 60px;
    --cozy-bottom: 52px;
    --map-top: var(--cozy-top);
    --map-bottom: var(--cozy-bottom);
    --map-left: calc(var(--cozy-left) + 8px);
    --map-right: 8px;
    --map-width: calc(100vw - var(--map-left) - var(--map-right));
    --map-height: calc(100dvh - var(--map-top) - var(--map-bottom));
    position: fixed; inset: 0; z-index: 1; overflow: hidden;
    isolation: isolate; background: #171311; color: #fff0d5;
    font-family: Georgia, "Trebuchet MS", sans-serif;
  }
  .cozy-topbar {
    position: absolute; z-index: 5; top: 3px; left: 8px; right: 8px; height: 54px;
    display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 7px;
  }
  .cozy-top-left, .cozy-top-right { display: flex; align-items: center; gap: 7px; min-width: 0; overflow-x: auto; scrollbar-width: thin; }
  .cozy-top-left > *, .cozy-top-right > * { flex-shrink: 0; }
  .cozy-top-right { justify-content: safe flex-end; }
  .cozy-wood {
    border: 2px solid #b96a35; border-radius: 12px;
    background: linear-gradient(180deg,#71351e,#492115 55%,#3b1b12);
    box-shadow: inset 0 2px 0 #ffda9761,inset 0 -2px 0 #180804b3,0 2px 3px #090605;
  }
  .cozy-top-segment {
    min-width: 0; height: 39px; display: flex; align-items: center; gap: 8px;
    padding: 0 10px; white-space: nowrap;
  }
  .cozy-welcome { font-size: 12px; font-weight: 700; }
  .cozy-room { flex: 0 0 auto; border: 1px solid #72b78a; border-radius: 6px; background: #176849; padding: 4px 7px; font-size: 10px; }
  .cozy-meters { height: 54px; justify-content: center; gap: 9px; font-size: 10px; }
  .cozy-meter-part { display: flex; flex-direction: column; gap: 3px; white-space: nowrap; }
  .cozy-meter-label { display: flex; justify-content: space-between; gap: 6px; }
  .cozy-bump { display: inline-block; animation: cozy-bump .7s ease-out; }
  @keyframes cozy-bump { 40% { transform: scale(1.45); color: #ffd166; } }
  @media (prefers-reduced-motion: reduce) { .cozy-bump { animation: none; } }
  .cozy-meter-part meter { width: 75px; height: 9px; accent-color: #e58b71; }
  .cozy-meter-part meter::-webkit-meter-bar { background: #32170e; border: 1px solid #d39a5d; border-radius: 5px; }
  .cozy-meter-part meter::-webkit-meter-optimum-value { background: #e58b71; border-radius: 4px; }
  .cozy-meter-part meter::-moz-meter-bar { background: #e58b71; border-radius: 4px; }
  .cozy-clock { margin-left: auto; line-height: 1.1; font-size: 11px; }
  .cozy-clock small { display: block; color: #e9c9a1; font-size: 9px; }
  .cozy-presence { font-size: 9px; }
  .cozy-top-icon,.cozy-save { height: 39px; min-width: 39px; display: grid; place-items: center; color: #fff0d5; cursor: pointer; }
  .cozy-save { min-width: 65px; display: flex; gap: 5px; padding: 0 8px; border-color: #55a98a; background: linear-gradient(#08765c,#07523f); font-size: 11px; font-weight: 700; }
  .cozy-save-status { max-width: 120px; color: #b8d9c8; font-size: 9px; line-height: 1.1; }
  .cozy-map-viewport {
    position: absolute; z-index: 1; inset: var(--cozy-top) 8px var(--cozy-bottom) calc(var(--cozy-left) + 8px);
    display: flex; align-items: center; justify-content: flex-end; overflow: hidden; pointer-events: none;
  }
  .cozy-map-content {
    position: relative; width: min(100%,calc((100dvh - var(--cozy-top) - var(--cozy-bottom)) * 1.848958));
    aspect-ratio: 1420 / 768; max-height: 100%; flex: 0 1 auto; pointer-events: auto;
  }
  .cozy-map-content > * { width: 100%; height: 100%; }
  .cozy-map-content canvas { display: block; width: 100% !important; height: 100% !important; object-fit: contain; }
  .cozy-left-rail,.cozy-right-rail {
    position: absolute; z-index: 3; top: var(--map-top); bottom: var(--map-bottom);
    display: flex; flex-direction: column; gap: 7px; min-height: 0;
  }
  .cozy-left-rail { left: 8px; width: min(360px, calc(var(--map-left) - 14px)); }
  .cozy-right-rail {
    top: calc(var(--map-top) + var(--map-height) * .08);
    right: calc(var(--map-right) + var(--map-width) * .02);
    bottom: calc(var(--map-bottom) + 4px); width: 126px;
  }
  .cozy-hud-root > .daily-panel { z-index: 4; }
  .cozy-tasks-card,.cozy-qotd-card {
    border: 2px solid #b96a35; border-radius: 11px; overflow: hidden;
    background: linear-gradient(180deg,#592918,#35180f); box-shadow: inset 0 2px 0 #ffd8a033,0 2px 4px #080504;
  }
  .cozy-tasks-card { flex: 0 1 auto; min-height: 0; max-height: 58%; display: flex; flex-direction: column; }
  .cozy-card-heading { min-height: 32px; padding: 0 9px; display: flex; align-items: center; justify-content: space-between; background: linear-gradient(#8a4826,#623019); border-bottom: 2px solid #c17a3c; font-size: 14px; font-weight: 700; }
  .cozy-card-heading button { border: 0; background: transparent; color: #ffe7c2; cursor: pointer; font-size: 16px; }
  .cozy-task-list { padding: 5px 8px 7px; overflow-y: auto; min-height: 0; }
  .cozy-task-intro { padding: 0 1px 6px; margin-bottom: 3px; border-bottom: 1px solid #e1a66959; color: #f4d7b3; font-size: 12px; }
  .cozy-task-row { display: grid; grid-template-columns: 20px minmax(0,1fr) auto; gap: 6px; padding: 6px 0; border-bottom: 1px solid #e1a66940; align-items: start; }
  .cozy-task-row:last-child { border-bottom: 0; }
  .cozy-task-row input { appearance: none; width: 18px; height: 18px; margin: 1px 0 0; border: 1.5px solid #f4d9b4; border-radius: 3px; background: #32170e; cursor: pointer; }
  .cozy-task-row input:checked { background: #79a96d; border-color: #c8e2a8; box-shadow: inset 0 0 0 3px #31532c; }
  .cozy-task-copy { min-width: 0; }
  .cozy-task-category { display: block; color: #eec38d; font-size: 11px; letter-spacing: .4px; }
  .cozy-task-title { display: block; font-size: 14px; line-height: 1.25; overflow-wrap: anywhere; }
  .cozy-task-note { display: block; margin-top: 2px; color: #d5b18d; font-size: 12px; line-height: 1.2; }
  .cozy-task-done .cozy-task-title { text-decoration: line-through; opacity: .65; }
  .cozy-task-loss { align-self: center; border: 1px solid #d39a5d; border-radius: 5px; background: #63301a; color: #ffebcf; padding: 3px 4px; cursor: pointer; font-size: 12px; }
  .cozy-task-buttons { display: flex; flex-direction: column; gap: 3px; }
  .cozy-journal-extras { padding: 6px 8px; color: #f4d5a5; font-size: 12px; }
  .cozy-journal-extras input { max-width: 100%; color: #32190f; }
  .cozy-journal-extras details { margin-top: 6px; }
  .cozy-journal-extras summary { cursor: pointer; }
  .cozy-journal-history { max-height: 120px; overflow-y: auto; overflow-wrap: anywhere; }
  .cozy-qotd-card { flex: 1 1 42%; min-height: 105px; display: flex; flex-direction: column; overflow-y: auto; }
  .cozy-qotd-title { padding: 7px 9px 5px; color: #4a2415; background: linear-gradient(#ffe5b4,#efc58a); border-bottom: 2px solid #b96a35; font-size: 14px; font-weight: 700; }
  .cozy-qotd-question { padding: 8px 9px 5px; color: #ffe6c1; font-size: 14px; line-height: 1.3; }
  .cozy-answer-input { display: flex; gap: 4px; padding: 0 7px 7px; }
  .cozy-answer-input input,.cozy-chat-input { min-width: 0; border: 1px solid #c17a3c; border-radius: 7px; background: #32190f; color: #fff0d5; outline: none; }
  .cozy-answer-input input { width: 100%; padding: 6px; font-size: 14px; }
  .cozy-answer-input button { border: 1px solid #e3a34c; border-radius: 7px; background: #e58a22; color: #35180f; padding: 0 8px; cursor: pointer; }
  .cozy-pinned-answers { min-height: 0; overflow-y: auto; padding: 0 8px 7px; display: flex; flex-direction: column; gap: 4px; }
  .cozy-pinned-answer { padding: 5px 6px; border: 1px solid #dd9f6059; border-radius: 6px; background: #230f098c; font-size: 12px; line-height: 1.25; overflow-wrap: anywhere; }
  .cozy-pinned-answer strong { color: #ffd08e; }
  .cozy-pinned-answer time { display: block; margin-top: 2px; color: #c7a17b; font-size: 11px; }
  .cozy-right-rail > .action-panel { position: static; width: 100%; min-height: 0; flex: 0 1 auto; overflow-y: auto; }
  .cozy-right-rail .action-tabs { gap: 4px; align-items: center; }
  .cozy-right-rail .action-hud-button { width: 92px; height: 44px; min-height: 44px; padding: 4px 10px; font-size: 12px; white-space: nowrap; transition: transform .12s ease, filter .12s ease, opacity .15s ease; }
  .cozy-right-rail .action-hud-button:hover:not(:disabled) { filter: brightness(1.12); transform: translateY(-1px); }
  .cozy-right-rail .action-hud-button.action-hud-disabled { opacity: .42; filter: grayscale(.65); cursor: not-allowed; box-shadow: inset 0 0 0 2px #8a5630; }
  .cozy-direction-pad { position: relative; z-index: 12; flex: 0 0 auto; margin-top: auto; display: grid; grid-template-columns: repeat(3,1fr); gap: 3px; justify-items: center; padding: 4px; border-radius: 14px; background: rgba(23, 14, 10, 0.55); border: 1px solid #b96a3545; touch-action: none; }
  .cozy-direction-pad button { width: 42px; height: 42px; color: #ffe5c0; cursor: pointer; font-size: 16px; touch-action: none; user-select: none; transition: transform .08s ease, filter .08s ease; }
  .cozy-direction-pad button:active { transform: scale(.93); filter: brightness(1.2); }
  .cozy-direction-pad button:nth-child(1) { grid-column: 2; }
  .cozy-direction-pad button:nth-child(2) { grid-column: 1; }
  .cozy-direction-pad button:nth-child(3) { grid-column: 2; }
  .cozy-direction-pad button:nth-child(4) { grid-column: 3; }
  .cozy-bottom-bar {
    position: absolute; z-index: 5; left: calc(var(--map-left) + 6px); top: calc(100% - var(--map-bottom) + 2px); width: min(960px, calc(100% - var(--map-left) - 14px)); height: 50px;
    display: flex; justify-content: safe center; gap: 6px; align-items: center; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin;
  }
  .cozy-utility { height: 48px; flex: 0 0 auto; padding: 0 12px; display: flex; align-items: center; justify-content: center; gap: 5px; color: #fff0d5; cursor: pointer; font-size: 13px; white-space: nowrap; }
  .cozy-storage-open { background: linear-gradient(#08765c,#07523f); }
  .cozy-arrange-active { background: linear-gradient(#b86b22,#7a3e1a); }
  .cozy-chat-form { height: 48px; min-width: 180px; max-width: 290px; flex: 1 0 200px; display: flex; align-items: center; padding: 0 4px 0 10px; gap: 4px; }
  .cozy-chat-input { flex: 1; width: 100%; height: 34px; border: 0; background: transparent; font-size: 13px; }
  .cozy-chat-input::placeholder { color: #b99578; }
  .cozy-send { width: 29px; height: 29px; flex: 0 0 29px; border: 1px solid #ffd27d; border-radius: 50%; background: #ed941f; color: #35180f; cursor: pointer; }
  .cozy-mood-wrap { position: relative; min-width: 0; }
  .cozy-mood-button { height: 48px; padding: 0 12px; display: flex; align-items: center; justify-content: center; gap: 5px; color: #fff0d5; cursor: pointer; font-size: 13px; white-space: nowrap; }
  .cozy-mood-menu { position: fixed; z-index: 100; width: 190px; max-height: 230px; overflow-y: auto; padding: 7px; display: grid; grid-template-columns: 1fr 1fr; gap: 5px; border: 2px solid #b96a35; border-radius: 10px; background: #3e1c12; box-shadow: 0 4px 12px #000; }
  .cozy-mood-option { padding: 6px 5px; border: 1px solid #8f4a27; border-radius: 6px; background: #63301a; color: #ffebcf; cursor: pointer; font-size: 10px; text-align: left; }
  .cozy-reaction { height: 48px; width: 48px; flex: 0 0 48px; display: grid; place-items: center; padding: 0; color: #fff0d5; cursor: pointer; font-size: 22px; }
  .cozy-build-control-dock { position: absolute; z-index: 5; left: 8px; bottom: calc(var(--map-bottom) + 2px); max-width: calc(100vw - 16px); overflow-x: auto; }
  .cozy-tasks-toggle { display: none; }
  .cozy-action-button:hover,.cozy-utility:hover,.cozy-reaction:hover,.cozy-top-icon:hover { filter: brightness(1.15); }
  @media (max-width: 1150px) {
    .cozy-top-right .cozy-settings-slot { order: -3; }
    .cozy-top-right .cozy-save { order: -2; }
    .cozy-top-right .cozy-clock-segment { order: -1; }
  }
  @media (max-width: 900px) {
    .cozy-hud-root { --cozy-left: 178px; }
    .cozy-topbar { gap: 5px; }
  }
  @media (max-width: 650px) {
    .cozy-hud-root { --cozy-left: 0px; }
    .cozy-topbar, .cozy-top-left, .cozy-top-right { gap: 3px; }
    .cozy-topbar .cozy-tasks-toggle { order: -1; height: 36px; padding: 0 8px; font-size: 10px; }
    .cozy-topbar .cozy-save { min-width: 50px; padding: 0 4px; font-size: 10px; }
    .cozy-topbar > .cozy-meters { gap: 3px; padding: 0 5px; font-size: 9px; }
    .cozy-meter-label { gap: 3px; }
    .cozy-meter-part meter { width: 100%; min-width: 28px; }
    .cozy-left-rail { display: none; }
    .cozy-left-rail.cozy-mobile-open { display: flex; top: var(--cozy-top); left: 8px; right: auto; bottom: var(--cozy-bottom); width: min(230px, calc(100vw - 16px)); z-index: 6; }
    .cozy-tasks-toggle { display: flex; }
    .cozy-right-rail { gap: 3px; }
    .cozy-right-rail .action-hud-button { height: 44px; min-height: 44px; padding: 4px 9px; font-size: 11px; }
    .cozy-right-rail .action-hud-icon { font-size: 18px; }
    .cozy-right-rail .action-tabs { gap: 3px; }
    .cozy-map-viewport { left: 6px; }
    .cozy-map-content { width: 100%; }
    .cozy-bottom-bar { top: auto; bottom: 4px; left: 8px; width: calc(100% - 16px); gap: 3px; justify-content: flex-start; }
    .cozy-chat-form { min-width: 170px; flex: 0 0 170px; }
    .cozy-mood-wrap { flex: 0 0 auto; }
    .cozy-mood-button { padding: 0 9px; font-size: 12px; }
  }
  @media (max-height: 500px) {
    .cozy-right-rail { top: var(--cozy-top); bottom: max(66px, calc(var(--map-bottom) + 12px)); }
    .cozy-right-rail { width: 136px; }
    .cozy-right-rail .action-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px; }
    .cozy-right-rail .action-hud-button { width: 100%; height: 40px; min-height: 40px; padding: 2px; flex-direction: column; gap: 0; font-size: 10px; }
    .cozy-right-rail .action-hud-icon { font-size: 14px; }
    .cozy-direction-pad button { width: 34px; height: 34px; }
  }
  @media (orientation: portrait) and (max-width: 650px) {
    .cozy-map-viewport { align-items: flex-start; }
    .cozy-right-rail {
      top: calc(100% - var(--map-bottom) + 2px); bottom: auto;
      left: 6px; right: 6px; width: auto;
    }
    .cozy-right-rail > .action-panel { overflow: visible; }
    .cozy-right-rail .action-tabs { display: flex; flex-direction: row; align-items: stretch; }
    .cozy-right-rail .action-hud-button { width: 100%; flex: 1 1 0; min-width: 0; }
    .cozy-direction-pad { align-self: flex-end; margin-top: 2px; }
    .cozy-bottom-bar { top: calc(100% - var(--map-bottom) + 138px); bottom: auto; }
  }
`;

export function CozyGameHUD({
  map, tasks, answers, questionOfTheDay, roomName, dayLabel, meters,
  currentMood, moodOptions, settingsControl, actions, nearbyActions, onTaskToggle, onTaskLoss, onMoodChange, onReaction,
  onChatSend, onSave, onOpenStorage, onOpenArrange, onOpenCall, onOpenTheater,
  onMove, onAnswerSubmit, showCall, showTheater, saveStatus, buildControls, presence, journalExtras, callLabel,
  callActive, arrangeActive, storageOpen, theaterActive, qotdClosed,
}: CozyGameHUDProps) {
  const [answer, setAnswer] = useState('');
  const [chat, setChat] = useState('');
  const [moodOpen, setMoodOpen] = useState(false);
  const [moodPosition, setMoodPosition] = useState({ bottom: 0, right: 0 });
  const [tasksOpen, setTasksOpen] = useState(true);
  const [mobileTasksOpen, setMobileTasksOpen] = useState(false);
  const [clockZone, setClockZone] = useState<'dgt' | 'syd'>('dgt');
  const [clock, setClock] = useState(getWorldTimeState);
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const moodWrapRef = useRef<HTMLDivElement>(null);
  const groupedTasks = useMemo(() => {
    const order: CozyTask['category'][] = ['JUST YOU', 'TOGETHER', 'LUCY'];
    return order.map((category) => ({ category, items: tasks.filter((task) => task.category === category) }))
      .filter((group) => group.items.length > 0);
  }, [tasks]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(getWorldTimeState()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!moodOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return;
      if (moodWrapRef.current?.contains(event.target)) return;
      if (event.target.closest('[data-mood-menu]')) return;
      setMoodOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoodOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moodOpen]);

  useEffect(() => {
    const root = rootRef.current;
    const content = mapRef.current;
    if (!root || !content) return;
    const measure = () => {
      const bounds = content.getBoundingClientRect();
      const outer = root.getBoundingClientRect();
      root.style.setProperty('--map-top', `${bounds.top - outer.top}px`);
      root.style.setProperty('--map-bottom', `${outer.bottom - bounds.bottom}px`);
      root.style.setProperty('--map-left', `${bounds.left - outer.left}px`);
      root.style.setProperty('--map-right', `${outer.right - bounds.right}px`);
      root.style.setProperty('--map-width', `${bounds.width}px`);
      root.style.setProperty('--map-height', `${bounds.height}px`);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(content);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const sendChat = (event: FormEvent) => {
    event.preventDefault();
    const message = chat.trim();
    if (!message) return;
    onChatSend(message);
    setChat('');
  };
  const bothAnswered = useMemo(() => {
    const hasAj = answers.some((item) => item.author === 'AJ' && item.answer.trim().length > 0);
    const hasPat = answers.some((item) => item.author === 'PATRICIA' && item.answer.trim().length > 0);
    return hasAj && hasPat;
  }, [answers]);
  const isQotdClosed = Boolean(qotdClosed) || bothAnswered;

  const submitAnswer = (event: FormEvent) => {
    event.preventDefault();
    if (isQotdClosed) return;
    const value = answer.trim();
    if (!value) return;
    onAnswerSubmit(value);
    setAnswer('');
  };
  const stopPadEvent = (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
  };
  const directions = [
    { label: 'Move up', icon: '▲', dx: 0, dy: -1 },
    { label: 'Move left', icon: '◀', dx: -1, dy: 0 },
    { label: 'Move down', icon: '▼', dx: 0, dy: 1 },
    { label: 'Move right', icon: '▶', dx: 1, dy: 0 },
  ];

  return (
    <div ref={rootRef} className="cozy-hud-root">
      <style>{CSS}</style>
      <header className="cozy-topbar">
        <div className="cozy-top-left">
          <button className="cozy-wood cozy-utility cozy-tasks-toggle" type="button" onClick={() => setMobileTasksOpen((open) => !open)} aria-expanded={mobileTasksOpen}>Tasks</button>
          <div className="cozy-wood cozy-top-segment">
            <span aria-hidden="true">🏠</span>
            <span className="cozy-welcome">AJ &amp; Patricia&apos;s Cozy House</span>
            <span className="cozy-room">{roomName}</span>
          </div>
          {presence}
        </div>
        <div className="cozy-wood cozy-top-segment cozy-meters">
          {([['aj', 'AJ'], ['pat', 'Patricia'], ['love', 'Love'], ['lucy', 'Lucy']] as const).map(([key, label]) => (
            <label className="cozy-meter-part" key={key}>
              <span className="cozy-meter-label"><span>{label}</span><b key={meters.earned[key]} className="cozy-bump">{meters.earned[key]}/{meters.possible[key]}</b></span>
              <meter min={0} max={meters.possible[key]} value={meters.earned[key]} aria-label={`${label} daily points`} />
            </label>
          ))}
        </div>
        <div className="cozy-top-right">
          <button
            type="button"
            onClick={() => setClockZone((z) => (z === 'dgt' ? 'syd' : 'dgt'))}
            title="Switch primary clock between Dumaguete and Sydney"
            className="cozy-wood cozy-top-segment cozy-clock-segment cursor-pointer text-left"
          >
            <span aria-hidden="true">🕒</span>
            <span className="cozy-clock">
              <b>{clockZone === 'dgt' ? clock.dumagueteTime : clock.sydneyTime}</b>
              <small>SYD {clock.sydneyTime} · DGT {clock.dumagueteTime}</small>
            </span>
          </button>
          <span className="cozy-wood cozy-top-icon cozy-weather" title={`${clock.weatherLabel} in Dumaguete`}>{clock.weatherIcon}</span>
          <div className="cozy-settings-slot">{settingsControl}</div>
          <button className="cozy-wood cozy-save" type="button" onClick={onSave}>▣ Save</button>
          {saveStatus && <span className="cozy-save-status" role="status">{saveStatus}</span>}
        </div>
      </header>

      <main className="cozy-map-viewport" aria-label="Playable house map">
        <div ref={mapRef} className="cozy-map-content">{map}</div>
      </main>
      {nearbyActions}

      <aside className={`cozy-left-rail ${mobileTasksOpen ? 'cozy-mobile-open' : ''}`} aria-label="Daily tasks and question">
        <section className="cozy-tasks-card">
          <div className="cozy-card-heading">
            <span>Daily Tasks · {dayLabel}</span>
            <button type="button" onClick={() => setTasksOpen((open) => !open)} aria-label={tasksOpen ? 'Collapse daily tasks' : 'Expand daily tasks'}>
              {tasksOpen ? '−' : '+'}
            </button>
          </div>
          {tasksOpen && <div className="cozy-task-list">
            <div className="cozy-task-intro">Today&apos;s tasks · Your little plans for today</div>
            {groupedTasks.map((group) => <div key={group.category}>
              {group.items.map((task) => <div className={`cozy-task-row ${task.done ? 'cozy-task-done' : ''}`} key={task.id}>
                <input type="checkbox" checked={task.done} onChange={(event) => onTaskToggle(task.id, event.target.checked)} aria-label={`Mark ${task.title} ${task.done ? 'not done' : 'done'}`} />
                <span className="cozy-task-copy">
                  <span className="cozy-task-category">{task.category}</span>
                  <span className="cozy-task-title">{task.title}</span>
                  {task.note && <span className="cozy-task-note">{task.note}</span>}
                </span>
                {task.game && !task.done && <span className="cozy-task-buttons">
                  <button type="button" className="cozy-task-loss" onClick={() => onTaskLoss(task.id)}>I lost</button>
                </span>}
              </div>)}
            </div>)}
          </div>}
        </section>
        <section className="cozy-qotd-card">
          <div className="cozy-qotd-title">📌 Question of the day</div>
          <div className="cozy-qotd-question">{questionOfTheDay}</div>
          {!isQotdClosed && <form className="cozy-answer-input" onSubmit={submitAnswer}>
            <input value={answer} maxLength={500} onChange={(event) => setAnswer(event.target.value)} placeholder="Write your answer..." aria-label="Your answer to the question of the day" />
            <button type="submit" aria-label="Save answer">↗</button>
          </form>}
          <div className="cozy-pinned-answers">{answers.map((item) =>
            <article className="cozy-pinned-answer" key={item.id}>
              <strong>{item.author}:</strong> {item.answer}<time>{item.createdAt}</time>
            </article>
          )}</div>
          <div className="cozy-journal-extras">{journalExtras}</div>
        </section>
      </aside>

      <aside className="cozy-right-rail" aria-label="Game actions">
        {actions}
        <div
          className="cozy-direction-pad"
          aria-label="Movement controls"
          onPointerDown={stopPadEvent}
          onPointerMove={stopPadEvent}
          onPointerUp={stopPadEvent}
          onPointerCancel={stopPadEvent}
          onMouseDown={stopPadEvent}
          onMouseUp={stopPadEvent}
          onTouchStart={stopPadEvent}
          onTouchEnd={stopPadEvent}
          onClick={stopPadEvent}
        >
          {directions.map(({ label, icon, dx, dy }) =>
            <button
              className="cozy-wood"
              key={label}
              type="button"
              aria-label={label}
              onPointerDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* ignore unsupported */ }
                onMove(dx, dy, true);
              }}
              onPointerMove={(event) => event.stopPropagation()}
              onPointerUp={(event) => {
                event.stopPropagation();
                try { event.currentTarget.releasePointerCapture?.(event.pointerId); } catch { /* ignore unsupported */ }
                onMove(dx, dy, false);
              }}
              onPointerCancel={(event) => {
                event.stopPropagation();
                onMove(dx, dy, false);
              }}
              onMouseDown={stopPadEvent}
              onMouseUp={stopPadEvent}
              onTouchStart={stopPadEvent}
              onTouchEnd={(event) => { event.stopPropagation(); onMove(dx, dy, false); }}
              onClick={stopPadEvent}
              onContextMenu={(event) => event.preventDefault()}
            >{icon}</button>,
          )}
        </div>
      </aside>

      {buildControls && <div className="cozy-build-control-dock">{buildControls}</div>}
      <footer className="cozy-bottom-bar">
        <button className={`cozy-wood cozy-utility ${storageOpen ? 'cozy-storage-open' : ''}`} type="button" onClick={onOpenStorage} aria-pressed={storageOpen}><span>📦</span>Storage</button>
        <button className={`cozy-wood cozy-utility ${arrangeActive ? 'cozy-arrange-active' : ''}`} type="button" onClick={onOpenArrange} aria-pressed={arrangeActive}><span>🔨</span>Arrange</button>
        <form className="cozy-wood cozy-chat-form" onSubmit={sendChat}>
          <input className="cozy-chat-input" value={chat} maxLength={80} onChange={(event) => setChat(event.target.value)} placeholder="Say something cozy..." aria-label="Chat message" />
          <button className="cozy-send" type="submit" aria-label="Send chat">➤</button>
        </form>
        <div ref={moodWrapRef} className="cozy-mood-wrap">
          <button className="cozy-wood cozy-mood-button" type="button" onClick={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            setMoodPosition({ bottom: window.innerHeight - bounds.top + 6, right: Math.max(8, window.innerWidth - bounds.right) });
            setMoodOpen((open) => !open);
          }} aria-expanded={moodOpen}>
            <span>{currentMood.emoji}</span><strong>{currentMood.label}</strong><span>⌄</span>
          </button>
          {moodOpen && createPortal(<div data-mood-menu className="cozy-mood-menu" style={moodPosition}>{moodOptions.map((mood) =>
            <button className="cozy-mood-option" key={mood.label} type="button" onClick={() => { onMoodChange(mood); setMoodOpen(false); }}>
              {mood.emoji} {mood.label}
            </button>,
          )}</div>, document.body)}
        </div>
        {REACTIONS.map((emoji) =>
          <button className="cozy-wood cozy-reaction" key={emoji} type="button" onClick={() => onReaction(emoji)} aria-label={`Send ${emoji} reaction`}>{emoji}</button>,
        )}
        {showCall && <button className={`cozy-wood cozy-utility ${(callActive ?? callLabel === 'Hang up') ? 'cozy-arrange-active' : ''}`} type="button" onClick={onOpenCall} aria-pressed={callActive ?? callLabel === 'Hang up'}><span>📞</span>{callLabel}</button>}
        {showTheater && <button className={`cozy-wood cozy-utility ${theaterActive ? 'cozy-arrange-active' : ''}`} type="button" onClick={onOpenTheater} aria-pressed={theaterActive}><span>🎞️</span>Theater</button>}
      </footer>
    </div>
  );
}
