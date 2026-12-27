import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { getWorldTimeState } from '../utils/worldClocks';

export type CozyTask = {
  id: string;
  title: string;
  category: 'JUST YOU' | 'TOGETHER' | 'LUCY';
  done: boolean;
  note?: string;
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
  ajMeter: number;
  patriciaMeter: number;
  lucyMeter: number;
  currentMood: CozyMood;
  moodOptions: CozyMood[];
  settingsControl: ReactNode;
  actions: ReactNode;
  buildControls: ReactNode;
  presence: ReactNode;
  journal: ReactNode;
  onTaskToggle: (taskId: string, done: boolean) => void;
  onTaskGo: (taskId: string) => void;
  onMoodChange: (mood: CozyMood) => void;
  onReaction: (emoji: string) => void;
  onChatSend: (message: string) => void;
  onSave: () => void;
  onOpenDaily: () => void;
  onOpenStorage: () => void;
  onOpenArrange: () => void;
  onOpenCall: () => void;
  onOpenTheater: () => void;
  onMove: (dx: number, dy: number, active: boolean) => void;
  onAnswerSubmit: (answer: string) => void;
  showTasks: boolean;
  showCall: boolean;
  showTheater: boolean;
  saveStatus: string;
  callLabel: string;
  arrangeActive: boolean;
  storageOpen: boolean;
  theaterActive: boolean;
};

const REACTIONS = ['😊', '❤️', '🎁'];

const CSS = `
  .cozy-hud-root {
    --cozy-left: clamp(190px, 18vw, 250px);
    --cozy-right: clamp(86px, 8vw, 112px);
    --cozy-top: 62px;
    --cozy-bottom: 54px;
    position: fixed; inset: 0; z-index: 1; overflow: hidden;
    isolation: isolate; background: #171311; color: #fff0d5;
    font-family: Georgia, "Trebuchet MS", sans-serif;
  }
  .cozy-topbar {
    position: absolute; z-index: 5; top: 7px; left: 8px; right: 8px; height: 43px;
    display: flex; align-items: center; gap: 7px;
  }
  .cozy-wood {
    border: 2px solid #b96a35; border-radius: 12px;
    background: linear-gradient(180deg,#71351e,#492115 55%,#3b1b12);
    box-shadow: inset 0 2px 0 #ffda9761,inset 0 -2px 0 #180804b3,0 2px 3px #090605;
  }
  .cozy-top-segment {
    min-width: 0; height: 39px; display: flex; align-items: center; gap: 8px;
    padding: 0 10px; white-space: nowrap;
  }
  .cozy-welcome { flex: 1; overflow: hidden; text-overflow: ellipsis; font-size: 12px; font-weight: 700; }
  .cozy-room { flex: 0 0 auto; border: 1px solid #72b78a; border-radius: 6px; background: #176849; padding: 4px 7px; font-size: 10px; }
  .cozy-meters { justify-content: center; font-size: 10px; }
  .cozy-meter-part { white-space: nowrap; }
  .cozy-clock { margin-left: auto; line-height: 1.1; font-size: 11px; }
  .cozy-clock small { display: block; color: #e9c9a1; font-size: 9px; }
  .cozy-presence { max-width: 130px; overflow: hidden; text-overflow: ellipsis; font-size: 9px; }
  .cozy-top-icon,.cozy-save { height: 39px; min-width: 39px; display: grid; place-items: center; color: #fff0d5; cursor: pointer; }
  .cozy-save { min-width: 65px; display: flex; gap: 5px; padding: 0 8px; border-color: #55a98a; background: linear-gradient(#08765c,#07523f); font-size: 11px; font-weight: 700; }
  .cozy-save-status { position: absolute; right: 0; top: 44px; color: #b8d9c8; font-size: 9px; white-space: nowrap; }
  .cozy-map-viewport {
    position: absolute; z-index: 1; inset: var(--cozy-top) calc(var(--cozy-right) + 28px) var(--cozy-bottom) calc(var(--cozy-left) + 28px);
    display: flex; align-items: center; justify-content: center; overflow: hidden; pointer-events: none;
  }
  .cozy-map-content {
    position: relative; width: min(100%,calc((100dvh - var(--cozy-top) - var(--cozy-bottom)) * 1.848958));
    aspect-ratio: 1420 / 768; max-height: 100%; flex: 0 1 auto; pointer-events: auto;
  }
  .cozy-map-content > * { width: 100%; height: 100%; }
  .cozy-map-content canvas { display: block; width: 100% !important; height: 100% !important; object-fit: contain; }
  .cozy-left-rail,.cozy-right-rail {
    position: absolute; z-index: 3; top: var(--cozy-top); bottom: calc(var(--cozy-bottom) + 7px);
    display: flex; flex-direction: column; gap: 7px; min-height: 0;
  }
  .cozy-left-rail { left: 8px; width: calc(var(--cozy-left) - 12px); }
  .cozy-right-rail { right: 8px; width: calc(var(--cozy-right) - 12px); }
  .cozy-hud-root > .daily-panel { z-index: 4; }
  .cozy-tasks-card,.cozy-qotd-card {
    border: 2px solid #b96a35; border-radius: 11px; overflow: hidden;
    background: linear-gradient(180deg,#592918,#35180f); box-shadow: inset 0 2px 0 #ffd8a033,0 2px 4px #080504;
  }
  .cozy-tasks-card { flex: 0 1 auto; min-height: 0; max-height: 58%; display: flex; flex-direction: column; }
  .cozy-card-heading { min-height: 32px; padding: 0 9px; display: flex; align-items: center; justify-content: space-between; background: linear-gradient(#8a4826,#623019); border-bottom: 2px solid #c17a3c; font-size: 11px; font-weight: 700; }
  .cozy-card-heading button { border: 0; background: transparent; color: #ffe7c2; cursor: pointer; font-size: 16px; }
  .cozy-task-list { padding: 5px 8px 7px; overflow-y: auto; min-height: 0; }
  .cozy-task-intro { padding: 0 1px 6px; margin-bottom: 3px; border-bottom: 1px solid #e1a66959; color: #f4d7b3; font-size: 9px; }
  .cozy-task-row { display: grid; grid-template-columns: 13px minmax(0,1fr) auto; gap: 6px; padding: 5px 0; border-bottom: 1px solid #e1a66940; align-items: start; }
  .cozy-task-row:last-child { border-bottom: 0; }
  .cozy-task-row input { appearance: none; width: 12px; height: 12px; margin: 2px 0 0; border: 1px solid #f4d9b4; border-radius: 1px; background: #32170e; cursor: pointer; }
  .cozy-task-row input:checked { background: #79a96d; border-color: #c8e2a8; box-shadow: inset 0 0 0 2px #31532c; }
  .cozy-task-copy { min-width: 0; }
  .cozy-task-category { display: block; color: #eec38d; font-size: 8px; letter-spacing: .4px; }
  .cozy-task-title { display: block; font-size: 11px; line-height: 1.2; overflow-wrap: anywhere; }
  .cozy-task-note { display: block; margin-top: 2px; color: #d5b18d; font-size: 9px; line-height: 1.2; }
  .cozy-task-done .cozy-task-title { text-decoration: line-through; opacity: .65; }
  .cozy-task-go { align-self: center; border: 1px solid #d39a5d; border-radius: 5px; background: #63301a; color: #ffebcf; padding: 3px 4px; cursor: pointer; font-size: 9px; }
  .cozy-qotd-card { flex: 1 1 42%; min-height: 105px; display: flex; flex-direction: column; }
  .cozy-qotd-title { padding: 7px 9px 5px; color: #4a2415; background: linear-gradient(#ffe5b4,#efc58a); border-bottom: 2px solid #b96a35; font-size: 11px; font-weight: 700; }
  .cozy-qotd-question { padding: 8px 9px 5px; color: #ffe6c1; font-size: 11px; line-height: 1.3; }
  .cozy-answer-input { display: flex; gap: 4px; padding: 0 7px 7px; }
  .cozy-answer-input input,.cozy-chat-input { min-width: 0; border: 1px solid #c17a3c; border-radius: 7px; background: #32190f; color: #fff0d5; outline: none; }
  .cozy-answer-input input { width: 100%; padding: 6px; font-size: 10px; }
  .cozy-answer-input button { border: 1px solid #e3a34c; border-radius: 7px; background: #e58a22; color: #35180f; padding: 0 8px; cursor: pointer; }
  .cozy-pinned-answers { min-height: 0; overflow-y: auto; padding: 0 8px 7px; display: flex; flex-direction: column; gap: 4px; }
  .cozy-pinned-answer { padding: 5px 6px; border: 1px solid #dd9f6059; border-radius: 6px; background: #230f098c; font-size: 9px; line-height: 1.25; overflow-wrap: anywhere; }
  .cozy-pinned-answer strong { color: #ffd08e; }
  .cozy-pinned-answer time { display: block; margin-top: 2px; color: #c7a17b; font-size: 8px; }
  .cozy-right-rail > .action-panel { position: static; width: 100%; min-height: 0; flex: 1; overflow: visible; }
  .cozy-right-rail .action-tabs { gap: 5px; }
  .cozy-right-rail .action-hud-button { min-height: 42px; font-size: 10px; }
  .cozy-direction-pad { margin-top: auto; display: grid; grid-template-columns: repeat(3,1fr); gap: 3px; justify-items: center; }
  .cozy-direction-pad button { width: 23px; height: 23px; color: #ffe5c0; cursor: pointer; font-size: 12px; touch-action: none; }
  .cozy-direction-pad button:nth-child(1) { grid-column: 2; }
  .cozy-direction-pad button:nth-child(2) { grid-column: 1; }
  .cozy-direction-pad button:nth-child(3) { grid-column: 2; }
  .cozy-direction-pad button:nth-child(4) { grid-column: 3; }
  .cozy-bottom-bar {
    position: absolute; z-index: 5; left: 8px; right: 8px; bottom: 7px; height: 38px;
    display: flex; gap: 6px; align-items: center;
  }
  .cozy-utility { height: 36px; min-width: 38px; padding: 0 8px; display: flex; align-items: center; justify-content: center; gap: 5px; color: #fff0d5; cursor: pointer; font-size: 10px; white-space: nowrap; }
  .cozy-storage-open { background: linear-gradient(#08765c,#07523f); }
  .cozy-arrange-active { background: linear-gradient(#b86b22,#7a3e1a); }
  .cozy-chat-form { height: 36px; min-width: 100px; flex: 1; display: flex; align-items: center; padding: 0 3px 0 10px; gap: 4px; }
  .cozy-chat-input { flex: 1; width: 100%; height: 27px; border: 0; background: transparent; font-size: 11px; }
  .cozy-chat-input::placeholder { color: #b99578; }
  .cozy-send { width: 29px; height: 29px; flex: 0 0 29px; border: 1px solid #ffd27d; border-radius: 50%; background: #ed941f; color: #35180f; cursor: pointer; }
  .cozy-mood-wrap { position: relative; min-width: 0; }
  .cozy-mood-button { height: 36px; padding: 0 7px; display: flex; align-items: center; justify-content: center; gap: 5px; color: #fff0d5; cursor: pointer; font-size: 10px; white-space: nowrap; }
  .cozy-mood-menu { position: absolute; z-index: 6; bottom: 42px; right: 0; width: 190px; max-height: 230px; overflow-y: auto; padding: 7px; display: grid; grid-template-columns: 1fr 1fr; gap: 5px; border: 2px solid #b96a35; border-radius: 10px; background: #3e1c12; box-shadow: 0 4px 12px #000; }
  .cozy-mood-option { padding: 6px 5px; border: 1px solid #8f4a27; border-radius: 6px; background: #63301a; color: #ffebcf; cursor: pointer; font-size: 10px; text-align: left; }
  .cozy-reaction { height: 36px; width: 36px; flex: 0 0 36px; display: grid; place-items: center; padding: 0; color: #fff0d5; cursor: pointer; font-size: 18px; }
  .cozy-build-control-dock { position: absolute; z-index: 5; left: 8px; bottom: 50px; max-width: calc(100vw - 16px); overflow-x: auto; }
  .cozy-action-button:hover,.cozy-utility:hover,.cozy-reaction:hover,.cozy-top-icon:hover { filter: brightness(1.15); }
  @media (max-width: 900px) {
    .cozy-hud-root { --cozy-left: 178px; --cozy-right: 78px; }
    .cozy-meters,.cozy-clock-segment,.cozy-weather { display: none; }
    .cozy-topbar { gap: 5px; }
    .cozy-left-rail { width: calc(var(--cozy-left) - 10px); }
    .cozy-right-rail { width: calc(var(--cozy-right) - 10px); }
    .cozy-utility { font-size: 0; padding: 0 5px; }
    .cozy-utility span { font-size: 16px; }
  }
  @media (max-width: 650px) {
    .cozy-hud-root { --cozy-left: 0px; --cozy-right: 64px; --cozy-top: 54px; --cozy-bottom: 48px; }
    .cozy-topbar { grid-template-columns: minmax(0,1fr) auto auto; }
    .cozy-topbar .cozy-meters,.cozy-topbar .cozy-clock-segment,.cozy-topbar .cozy-weather { display: none; }
    .cozy-topbar .cozy-room { display: none; }
    .cozy-topbar .cozy-presence { display: none; }
    .cozy-left-rail { display: none; }
    .cozy-right-rail { top: 56px; bottom: 50px; right: 4px; width: 58px; gap: 3px; }
    .cozy-right-rail .action-hud-button { min-height: 34px; padding: 2px; font-size: 8px; }
    .cozy-right-rail .action-hud-icon { font-size: 16px; }
    .cozy-right-rail .action-tabs { gap: 3px; }
    .cozy-direction-pad button { width: 18px; height: 18px; }
    .cozy-map-viewport { left: 6px; right: 62px; }
    .cozy-map-content { width: 100%; }
    .cozy-bottom-bar { gap: 3px; }
    .cozy-bottom-bar .cozy-utility { width: 24px; flex: 0 0 24px; }
    .cozy-bottom-bar .cozy-utility span { font-size: 16px; }
    .cozy-chat-form { min-width: 50px; }
    .cozy-mood-wrap { flex: 0 0 30px; }
    .cozy-mood-button { padding: 0 3px; font-size: 9px; }
    .cozy-mood-button strong { display: none; }
    .cozy-chat-input { font-size: 10px; }
    .cozy-reaction { height: 32px; width: 24px; flex-basis: 24px; font-size: 16px; }
  }
`;

export function CozyGameHUD({
  map, tasks, answers, questionOfTheDay, roomName, dayLabel, ajMeter, patriciaMeter, lucyMeter,
  currentMood, moodOptions, settingsControl, actions, onTaskToggle, onTaskGo, onMoodChange, onReaction,
  onChatSend, onSave, onOpenDaily, onOpenStorage, onOpenArrange, onOpenCall, onOpenTheater,
  onMove, onAnswerSubmit, showTasks, showCall, showTheater, saveStatus, buildControls, presence, journal, callLabel,
  arrangeActive, storageOpen, theaterActive,
}: CozyGameHUDProps) {
  const [answer, setAnswer] = useState('');
  const [chat, setChat] = useState('');
  const [moodOpen, setMoodOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(true);
  const [clock, setClock] = useState(getWorldTimeState);
  const groupedTasks = useMemo(() => {
    const order: CozyTask['category'][] = ['JUST YOU', 'TOGETHER', 'LUCY'];
    return order.map((category) => ({ category, items: tasks.filter((task) => task.category === category) }))
      .filter((group) => group.items.length > 0);
  }, [tasks]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(getWorldTimeState()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const sendChat = (event: FormEvent) => {
    event.preventDefault();
    const message = chat.trim();
    if (!message) return;
    onChatSend(message);
    setChat('');
  };
  const submitAnswer = (event: FormEvent) => {
    event.preventDefault();
    const value = answer.trim();
    if (!value) return;
    onAnswerSubmit(value);
    setAnswer('');
  };
  const directions = [
    { label: 'Move up', icon: '▲', dx: 0, dy: -1 },
    { label: 'Move left', icon: '◀', dx: -1, dy: 0 },
    { label: 'Move down', icon: '▼', dx: 0, dy: 1 },
    { label: 'Move right', icon: '▶', dx: 1, dy: 0 },
  ];

  return (
    <div className="cozy-hud-root">
      <style>{CSS}</style>
      <header className="cozy-topbar">
        <div className="cozy-wood cozy-top-segment" style={{ flex: '1 1 260px' }}>
          <span aria-hidden="true">🏠</span>
          <span className="cozy-welcome">Welcome to our Cozy House - AJ &amp; Patricia&apos;s</span>
          <span className="cozy-room">{roomName}</span>
        </div>
        {presence}
        <div className="cozy-wood cozy-top-segment cozy-meters">
          <span>METERS:</span><span className="cozy-meter-part">AJ <b>♥ {ajMeter}</b></span>
          <span>|</span><span className="cozy-meter-part">PATRICIA <b>♥ {patriciaMeter}</b></span>
          <span>|</span><span className="cozy-meter-part">LUCY 🐱 {lucyMeter}</span>
        </div>
        <div className="cozy-wood cozy-top-segment cozy-clock-segment">
          <span>🕒</span><span className="cozy-clock"><b>{clock.dumagueteTime}</b><small>SYD {clock.sydneyTime} · DGT {clock.dumagueteTime}</small></span>
        </div>
        <span className="cozy-wood cozy-top-icon cozy-weather" title="Sunny">☀️</span>
        <button className="cozy-wood cozy-top-icon" type="button" onClick={onOpenDaily} aria-label="Open daily tasks and journal">📅</button>
        {settingsControl}
        <button className="cozy-wood cozy-save" type="button" onClick={onSave}>▣ Save</button>
        {saveStatus && <span className="cozy-save-status" role="status">{saveStatus}</span>}
      </header>

      <main className="cozy-map-viewport" aria-label="Playable house map">
        <div className="cozy-map-content">{map}</div>
      </main>

      {showTasks && <aside className="cozy-left-rail" aria-label="Daily tasks and question">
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
                <button type="button" className="cozy-task-go" onClick={() => onTaskGo(task.id)}>Go</button>
              </div>)}
            </div>)}
          </div>}
        </section>
        <section className="cozy-qotd-card">
          <div className="cozy-qotd-title">📌 Question of the day</div>
          <div className="cozy-qotd-question">{questionOfTheDay}</div>
          <form className="cozy-answer-input" onSubmit={submitAnswer}>
            <input value={answer} maxLength={500} onChange={(event) => setAnswer(event.target.value)} placeholder="Write your answer..." aria-label="Your answer to the question of the day" />
            <button type="submit" aria-label="Save answer">↗</button>
          </form>
          <div className="cozy-pinned-answers">{answers.map((item) =>
            <article className="cozy-pinned-answer" key={item.id}>
              <strong>{item.author}:</strong> {item.answer}<time>{item.createdAt}</time>
            </article>
          )}</div>
        </section>
      </aside>}

      <aside className="cozy-right-rail" aria-label="Game actions">
        {actions}
        <div className="cozy-direction-pad" aria-label="Movement controls">
          {directions.map(({ label, icon, dx, dy }) =>
            <button
              className="cozy-wood"
              key={label}
              type="button"
              aria-label={label}
              onPointerDown={(event) => { event.preventDefault(); onMove(dx, dy, true); }}
              onPointerUp={() => onMove(dx, dy, false)}
              onPointerLeave={() => onMove(dx, dy, false)}
              onPointerCancel={() => onMove(dx, dy, false)}
              onContextMenu={(event) => event.preventDefault()}
            >{icon}</button>,
          )}
        </div>
      </aside>

      {journal}
      {buildControls && <div className="cozy-build-control-dock">{buildControls}</div>}
      <footer className="cozy-bottom-bar">
        <button className={`cozy-wood cozy-utility ${storageOpen ? 'cozy-storage-open' : ''}`} type="button" onClick={onOpenStorage} aria-pressed={storageOpen}><span>📦</span>Storage</button>
        <button className={`cozy-wood cozy-utility ${arrangeActive ? 'cozy-arrange-active' : ''}`} type="button" onClick={onOpenArrange} aria-pressed={arrangeActive}><span>🔨</span>Arrange</button>
        <form className="cozy-wood cozy-chat-form" onSubmit={sendChat}>
          <input className="cozy-chat-input" value={chat} maxLength={80} onChange={(event) => setChat(event.target.value)} placeholder="Say something cozy..." aria-label="Chat message" />
          <button className="cozy-send" type="submit" aria-label="Send chat">➤</button>
        </form>
        <div className="cozy-mood-wrap">
          <button className="cozy-wood cozy-mood-button" type="button" onClick={() => setMoodOpen((open) => !open)} aria-expanded={moodOpen}>
            <span>{currentMood.emoji}</span><strong>{currentMood.label}</strong><span>⌄</span>
          </button>
          {moodOpen && <div className="cozy-mood-menu">{moodOptions.map((mood) =>
            <button className="cozy-mood-option" key={mood.label} type="button" onClick={() => { onMoodChange(mood); setMoodOpen(false); }}>
              {mood.emoji} {mood.label}
            </button>,
          )}</div>}
        </div>
        {REACTIONS.map((emoji) =>
          <button className="cozy-wood cozy-reaction" key={emoji} type="button" onClick={() => onReaction(emoji)} aria-label={`Send ${emoji} reaction`}>{emoji}</button>,
        )}
        {showCall && <button className={`cozy-wood cozy-utility ${callLabel === 'Hang up' ? 'cozy-arrange-active' : ''}`} type="button" onClick={onOpenCall} aria-pressed={callLabel === 'Hang up'}><span>📞</span>{callLabel}</button>}
        {showTheater && <button className={`cozy-wood cozy-utility ${theaterActive ? 'cozy-arrange-active' : ''}`} type="button" onClick={onOpenTheater} aria-pressed={theaterActive}><span>🎞️</span>Theater</button>}
      </footer>
    </div>
  );
}
