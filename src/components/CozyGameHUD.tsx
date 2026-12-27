import React, { useMemo, useState } from 'react';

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
  map: React.ReactNode;
  tasks: CozyTask[];
  answers: CozyAnswer[];
  questionOfTheDay: string;
  roomName: string;
  dayLabel: string;
  ajMeter: number;
  patriciaMeter: number;
  lucyMeter: number;
  currentMood: CozyMood;
  onTaskToggle: (taskId: string, done: boolean) => void;
  onMoodChange: (mood: CozyMood) => void;
  onReaction: (emoji: string) => void;
  onChatSend: (message: string) => void;
  onSave: () => void;
  onOpenSettings: () => void;
  onOpenCalendar: () => void;
  onOpenStorage: () => void;
  onOpenArrange: () => void;
  onOpenCall: () => void;
  onOpenTheater: () => void;
  onOpenMap: () => void;
  onAction: (action: 'here' | 'feelings' | 'wander' | 'look' | 'cupboard') => void;
  onMoveStart: (dx: number, dy: number) => void;
  onMoveEnd: () => void;
  onAnswerSubmit: (answer: string) => void;
  canUseCalls: boolean;
  saveStatus: string;
  sydneyTime: string;
  dumagueteTime: string;
};

const MOODS: CozyMood[] = [
  { emoji: '😊', label: 'Happy' }, { emoji: '🥰', label: 'Loving' },
  { emoji: '😌', label: 'Relaxed' }, { emoji: '🤩', label: 'Excited' },
  { emoji: '😴', label: 'Sleepy' }, { emoji: '😢', label: 'Sad' },
  { emoji: '😠', label: 'Angry' }, { emoji: '😜', label: 'Playful' },
  { emoji: '🥺', label: 'Shy' }, { emoji: '😎', label: 'Cool' },
  { emoji: '😂', label: 'Amused' }, { emoji: '🤗', label: 'Grateful' },
  { emoji: '😔', label: 'Lonely' }, { emoji: '🥳', label: 'Celebrating' },
  { emoji: '😇', label: 'Peaceful' }, { emoji: '😤', label: 'Frustrated' },
];

const REACTIONS = ['😊', '❤️', '🎁'];
const ACTIONS = [
  ['here', '🏠', "I'm Here"],
  ['feelings', '😊', 'Feelings'],
  ['wander', '🐾', 'Wander'],
  ['look', '🔭', 'Look Around'],
  ['cupboard', '🗄️', 'Cupboard'],
] as const;

const CSS = `
  .cozy-hud { position: fixed; inset: 0; z-index: 1; isolation: isolate; overflow: hidden; color: #fff0d5; font-family: Georgia, "Trebuchet MS", sans-serif; background: #171311; pointer-events: none; }
  .cozy-topbar { position: absolute; z-index: 50; top: 7px; left: 8px; right: 8px; display: grid; grid-template-columns: minmax(220px,1.15fr) minmax(230px,1fr) minmax(180px,.72fr) repeat(4,auto); gap: 7px; align-items: center; pointer-events: auto; }
  .cozy-wood { border: 2px solid #b96a35; border-radius: 11px; background: linear-gradient(#71351e,#492115 55%,#3b1b12); box-shadow: inset 0 2px 0 #ffda9761,inset 0 -2px 0 #180804b3,0 2px 3px #090605; }
  .cozy-segment { min-width: 0; height: 39px; display: flex; align-items: center; gap: 8px; padding: 0 10px; white-space: nowrap; overflow: hidden; font-size: 11px; }
  .cozy-welcome { overflow: hidden; text-overflow: ellipsis; font-weight: 700; }
  .cozy-room { flex: 0 0 auto; padding: 4px 7px; border-radius: 6px; background: #176849; font-size: 10px; }
  .cozy-meters { justify-content: center; }
  .cozy-meters b { color: #ff8278; }
  .cozy-clock { display: flex; flex-direction: column; line-height: 1.1; font-size: 12px; }
  .cozy-clock small { color: #e9c9a1; font-size: 9px; }
  .cozy-icon,.cozy-save { height: 39px; min-width: 39px; display: grid; place-items: center; color: #fff0d5; cursor: pointer; font-size: 17px; }
  .cozy-save { display: flex; gap: 5px; padding: 0 10px; border-color: #55a98a; background: linear-gradient(#08765c,#07523f); font-size: 12px; font-weight: 700; }
  .cozy-save-status { position: absolute; top: 44px; right: 0; color: #b8d9c8; font-size: 9px; white-space: nowrap; }
  .cozy-map-viewport { position: absolute; z-index: 1; top: 62px; bottom: 54px; left: calc(clamp(210px,18vw,250px) + 28px); right: calc(clamp(88px,8vw,112px) + 28px); display: flex; align-items: center; justify-content: center; overflow: hidden; pointer-events: none; }
  .cozy-map-content { position: relative; width: min(100%,calc((100dvh - 116px)*1.848958)); aspect-ratio: 1420/768; max-height: 100%; flex: 0 1 auto; pointer-events: auto; }
  .cozy-map-content > * { width: 100%; height: 100%; }
  .cozy-map-content canvas { display: block; width: 100% !important; height: 100% !important; object-fit: contain; }
  .cozy-left-rail { position: absolute; z-index: 20; top: 62px; bottom: 61px; left: 8px; width: calc(clamp(210px,18vw,250px) - 12px); display: flex; flex-direction: column; gap: 7px; min-height: 0; pointer-events: auto; }
  .cozy-card { overflow: hidden; border: 2px solid #b96a35; border-radius: 11px; background: linear-gradient(#592918,#35180f); box-shadow: inset 0 2px 0 #ffd8a033,0 2px 4px #080504; }
  .cozy-tasks { max-height: 58%; display: flex; flex-direction: column; }
  .cozy-heading { min-height: 32px; padding: 0 10px; display: flex; align-items: center; justify-content: space-between; background: linear-gradient(#8a4826,#623019); border-bottom: 2px solid #c17a3c; font-size: 12px; font-weight: 700; }
  .cozy-heading button { border: 0; background: transparent; color: #ffe7c2; cursor: pointer; font-size: 16px; }
  .cozy-task-list { min-height: 0; padding: 6px 8px 8px; overflow-y: auto; }
  .cozy-intro { padding: 0 1px 6px; margin-bottom: 3px; border-bottom: 1px solid #e1a66959; color: #f4d7b3; font-size: 10px; line-height: 1.35; }
  .cozy-task-row { display: grid; grid-template-columns: 13px minmax(0,1fr); gap: 6px; padding: 5px 0; border-bottom: 1px solid #e1a66940; align-items: start; }
  .cozy-task-row input { appearance: none; width: 12px; height: 12px; margin: 2px 0 0; border: 1px solid #f4d9b4; background: #32170e; cursor: pointer; }
  .cozy-task-row input:checked { background: #79a96d; border-color: #c8e2a8; box-shadow: inset 0 0 0 2px #31532c; }
  .cozy-task-copy { min-width: 0; }
  .cozy-task-category { display: block; color: #eec38d; font-size: 8px; letter-spacing: .5px; }
  .cozy-task-title { display: block; font-size: 12px; line-height: 1.2; overflow-wrap: anywhere; }
  .cozy-task-note { display: block; margin-top: 2px; color: #d5b18d; font-size: 9px; line-height: 1.2; }
  .cozy-task-done .cozy-task-title { text-decoration: line-through; opacity: .65; }
  .cozy-question { flex: 1 1 42%; min-height: 105px; display: flex; flex-direction: column; }
  .cozy-question-title { padding: 7px 9px 5px; color: #4a2415; background: linear-gradient(#ffe5b4,#efc58a); border-bottom: 2px solid #b96a35; font-size: 12px; font-weight: 700; }
  .cozy-question-text { padding: 8px 9px 5px; color: #ffe6c1; font-size: 12px; line-height: 1.3; }
  .cozy-answer-form { display: flex; gap: 4px; padding: 0 7px 7px; }
  .cozy-answer-form input,.cozy-chat-input { min-width: 0; border: 1px solid #c17a3c; border-radius: 8px; background: #32190f; color: #fff0d5; outline: none; }
  .cozy-answer-form input { width: 100%; padding: 6px 7px; font-size: 10px; }
  .cozy-answer-form button { border: 1px solid #e3a34c; border-radius: 7px; background: #e58a22; color: #35180f; cursor: pointer; }
  .cozy-answers { min-height: 0; padding: 0 8px 7px; display: flex; flex-direction: column; gap: 4px; overflow-y: auto; }
  .cozy-answer { padding: 5px 6px; border: 1px solid #dd9f6059; border-radius: 6px; background: #230f098c; font-size: 9px; line-height: 1.25; overflow-wrap: anywhere; }
  .cozy-answer strong { color: #ffd08e; }
  .cozy-answer time { display: block; margin-top: 2px; color: #c7a17b; font-size: 8px; }
  .cozy-right-rail { position: absolute; z-index: 20; top: 62px; right: 8px; bottom: 130px; width: calc(clamp(88px,8vw,112px) - 12px); display: flex; flex-direction: column; gap: 5px; pointer-events: auto; }
  .cozy-action { width: 100%; min-height: 43px; padding: 4px 2px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; color: #fff0d5; cursor: pointer; font-size: 10px; line-height: 1.05; text-align: center; }
  .cozy-action span:first-child { font-size: 18px; }
  .cozy-action:hover,.cozy-utility:hover,.cozy-reaction:hover,.cozy-icon:hover { filter: brightness(1.18); transform: translateY(-1px); }
  .cozy-dpad { margin-top: auto; display: grid; grid-template-columns: repeat(3,1fr); gap: 3px; justify-items: center; }
  .cozy-dpad button { width: 23px; height: 23px; color: #ffe5c0; cursor: pointer; font-size: 12px; touch-action: none; }
  .cozy-dpad button:nth-child(1) { grid-column: 2; }
  .cozy-dpad button:nth-child(2) { grid-column: 1; }
  .cozy-dpad button:nth-child(3) { grid-column: 2; }
  .cozy-dpad button:nth-child(4) { grid-column: 3; }
  .cozy-mobile-dpad { display: none; }
  .cozy-bottom { position: absolute; z-index: 50; left: 8px; right: 8px; bottom: 7px; min-height: 38px; display: grid; grid-template-columns: 88px 88px minmax(170px,1fr) 94px 38px 38px 38px 78px 78px; gap: 6px; align-items: center; pointer-events: auto; }
  .cozy-utility { min-width: 0; height: 36px; padding: 0 8px; display: flex; align-items: center; justify-content: center; gap: 5px; color: #fff0d5; cursor: pointer; font-size: 11px; white-space: nowrap; }
  .cozy-chat-form { min-width: 0; height: 36px; padding: 0 3px 0 10px; display: flex; align-items: center; gap: 4px; }
  .cozy-chat-input { flex: 1; width: 100%; height: 27px; border: 0; background: transparent; font-size: 12px; }
  .cozy-chat-input::placeholder { color: #b99578; }
  .cozy-send { width: 29px; height: 29px; flex: 0 0 29px; border: 1px solid #ffd27d; border-radius: 50%; background: #ed941f; color: #35180f; cursor: pointer; font-size: 15px; }
  .cozy-mood-wrap { position: relative; min-width: 0; }
  .cozy-mood-button { width: 100%; height: 36px; padding: 0 7px; display: flex; align-items: center; justify-content: center; gap: 5px; color: #fff0d5; cursor: pointer; font-size: 11px; white-space: nowrap; }
  .cozy-mood-menu { position: absolute; right: 0; bottom: 42px; width: 190px; max-height: 230px; padding: 7px; display: grid; grid-template-columns: 1fr 1fr; gap: 5px; overflow-y: auto; border: 2px solid #b96a35; border-radius: 10px; background: #3e1c12; box-shadow: 0 4px 12px #000; }
  .cozy-mood-option { padding: 6px 5px; border: 1px solid #8f4a27; border-radius: 6px; background: #63301a; color: #ffebcf; cursor: pointer; font-size: 10px; text-align: left; }
  .cozy-reaction { width: 36px; height: 36px; padding: 0; display: grid; place-items: center; color: #fff0d5; cursor: pointer; font-size: 19px; }
  .cozy-mobile-extras { display: none; }
  @media (max-width: 900px) {
    .cozy-topbar { grid-template-columns: minmax(150px,1fr) minmax(180px,.9fr) auto auto auto auto; }
    .cozy-clock-segment { display: none; }
    .cozy-bottom { grid-template-columns: 68px 68px minmax(110px,1fr) 82px 34px 34px 34px; }
    .cozy-bottom-extra { display: none; }
    .cozy-mobile-extras { position: absolute; z-index: 40; left: 8px; bottom: 52px; display: flex; gap: 5px; pointer-events: auto; }
    .cozy-mobile-extras button { width: 36px; height: 36px; color: #fff0d5; cursor: pointer; }
  }
  @media (max-width: 650px) {
    .cozy-topbar { grid-template-columns: minmax(0,1fr) auto auto auto; }
    .cozy-topbar .cozy-meters,.cozy-topbar .cozy-clock-segment,.cozy-topbar .cozy-weather { display: none; }
    .cozy-left-rail { display: none; }
    .cozy-right-rail { display: flex; top: 55px; bottom: 132px; right: 4px; width: 66px; gap: 3px; overflow-y: auto; }
    .cozy-right-rail .cozy-action { min-height: 32px; font-size: 8px; }
    .cozy-right-rail .cozy-action span:first-child { font-size: 15px; }
    .cozy-right-rail .cozy-dpad { display: none; }
    .cozy-map-viewport { left: 6px; right: 6px; }
    .cozy-bottom { grid-template-columns: 38px 38px minmax(80px,1fr) 75px 31px 31px 31px; gap: 3px; }
    .cozy-utility { padding: 0; font-size: 0; }
    .cozy-utility span { font-size: 17px; }
    .cozy-mood-button { padding: 0 3px; font-size: 10px; }
    .cozy-chat-input { font-size: 10px; }
    .cozy-mobile-dpad { position: absolute; z-index: 40; right: 8px; bottom: 52px; width: 80px; height: 80px; display: grid; grid-template-columns: repeat(3,1fr); gap: 3px; justify-items: center; pointer-events: auto; }
    .cozy-mobile-dpad button { width: 25px; height: 25px; color: #ffe5c0; cursor: pointer; font-size: 12px; touch-action: none; }
    .cozy-mobile-dpad button:nth-child(1) { grid-column: 2; }
    .cozy-mobile-dpad button:nth-child(2) { grid-column: 1; }
    .cozy-mobile-dpad button:nth-child(3) { grid-column: 2; }
    .cozy-mobile-dpad button:nth-child(4) { grid-column: 3; }
  }
`;

export default function CozyGameHUD({
  map, tasks, answers, questionOfTheDay, roomName, dayLabel,
  ajMeter, patriciaMeter, lucyMeter, currentMood, onTaskToggle,
  onMoodChange, onReaction, onChatSend, onSave, onOpenSettings,
  onOpenCalendar, onOpenStorage, onOpenArrange, onOpenCall,
  onOpenTheater, onOpenMap, onAction, onMoveStart, onMoveEnd,
  onAnswerSubmit, canUseCalls, saveStatus, sydneyTime, dumagueteTime,
}: CozyGameHUDProps) {
  const [chat, setChat] = useState('');
  const [answer, setAnswer] = useState('');
  const [moodOpen, setMoodOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(true);
  const groups = useMemo(() => {
    const order: CozyTask['category'][] = ['JUST YOU', 'TOGETHER', 'LUCY'];
    return order.map((category) => ({
      category,
      items: tasks.filter((task) => task.category === category),
    })).filter((group) => group.items.length > 0);
  }, [tasks]);

  const submitChat = (event: React.FormEvent) => {
    event.preventDefault();
    const message = chat.trim();
    if (!message) return;
    onChatSend(message);
    setChat('');
  };
  const submitAnswer = (event: React.FormEvent) => {
    event.preventDefault();
    const value = answer.trim();
    if (!value) return;
    onAnswerSubmit(value);
    setAnswer('');
  };

  return (
    <div className="cozy-hud">
      <style>{CSS}</style>
      <header className="cozy-topbar">
        <div className="cozy-wood cozy-segment">
          <span aria-hidden="true">🏠</span>
          <span className="cozy-welcome">Welcome to our Cozy House - AJ &amp; Patricia&apos;s</span>
          <span className="cozy-room">{roomName}⌄</span>
        </div>
        <div className="cozy-wood cozy-segment cozy-meters">
          <span>METERS:</span><span>AJ <b>♥ {ajMeter}</b></span><span>|</span>
          <span>PATRICIA <b>♥ {patriciaMeter}</b></span><span>|</span><span>LUCY 🐱 {lucyMeter}</span>
        </div>
        <div className="cozy-wood cozy-segment cozy-clock-segment">
          <span>🕒</span><span className="cozy-clock"><b>{dumagueteTime}</b><small>SYD {sydneyTime} · DGT {dumagueteTime}</small></span>
        </div>
        <span className="cozy-wood cozy-icon cozy-weather" title="Sunny">☀️</span>
        <button className="cozy-wood cozy-icon" type="button" onClick={onOpenCalendar} aria-label="Open daily journal">📅</button>
        <button className="cozy-wood cozy-icon" type="button" onClick={onOpenSettings} aria-label="Settings">⚙️</button>
        <button className="cozy-wood cozy-save" type="button" onClick={onSave}>▣ Save</button>
        <span className="cozy-save-status" role="status">{saveStatus}</span>
      </header>

      <main className="cozy-map-viewport" aria-label="Playable house and beach map">
        <div className="cozy-map-content">{map}</div>
      </main>

      <aside className="cozy-left-rail">
        <section className="cozy-card cozy-tasks">
          <div className="cozy-heading">
            <span>Daily Tasks · {dayLabel}</span>
            <button type="button" onClick={() => setTasksOpen((open) => !open)} aria-label={tasksOpen ? 'Collapse daily tasks' : 'Expand daily tasks'}>{tasksOpen ? '−' : '+'}</button>
          </div>
          {tasksOpen && <div className="cozy-task-list">
            <div className="cozy-intro">Today&apos;s tasks · Your little plans for today</div>
            {groups.map((group) => <div key={group.category}>
              {group.items.map((task) => <label className={`cozy-task-row ${task.done ? 'cozy-task-done' : ''}`} key={task.id}>
                <input type="checkbox" checked={task.done} onChange={(event) => onTaskToggle(task.id, event.target.checked)} />
                <span className="cozy-task-copy">
                  <span className="cozy-task-category">{task.category}</span>
                  <span className="cozy-task-title">{task.title}</span>
                  {task.note && <span className="cozy-task-note">{task.note}</span>}
                </span>
              </label>)}
            </div>)}
          </div>}
        </section>
        <section className="cozy-card cozy-question">
          <div className="cozy-question-title">📌 Question of the day</div>
          <div className="cozy-question-text">{questionOfTheDay}</div>
          <form className="cozy-answer-form" onSubmit={submitAnswer}>
            <input value={answer} onChange={(event) => setAnswer(event.target.value)} maxLength={500} placeholder="Write your answer..." aria-label="Your answer to the question of the day" />
            <button type="submit" aria-label="Pin answer">↗</button>
          </form>
          <div className="cozy-answers">{answers.map((item) => <article className="cozy-answer" key={item.id}>
            <strong>{item.author}:</strong> {item.answer}<time>{item.createdAt}</time>
          </article>)}</div>
        </section>
      </aside>

      <aside className="cozy-right-rail" aria-label="Game actions">
        {ACTIONS.map(([action, icon, label]) => <button className="cozy-wood cozy-action" key={action} type="button" onClick={() => onAction(action)}>
          <span>{icon}</span>{label}
        </button>)}
        <button className="cozy-wood cozy-action" type="button" onClick={onOpenMap}><span>🗺️</span>Map</button>
        <div className="cozy-dpad" aria-label="Movement controls">
          {([['▲', 0, -1, 'up'], ['◀', -1, 0, 'left'], ['▼', 0, 1, 'down'], ['▶', 1, 0, 'right']] as const).map(([icon, dx, dy, direction]) => <button
            className="cozy-wood" key={direction} type="button" aria-label={`Move ${direction}`}
            onPointerDown={() => onMoveStart(dx, dy)} onPointerUp={onMoveEnd}
            onPointerLeave={onMoveEnd} onPointerCancel={onMoveEnd}
            onContextMenu={(event) => event.preventDefault()}
          >{icon}</button>)}
        </div>
      </aside>
      <div className="cozy-mobile-dpad" aria-label="Movement controls">
        {([['▲', 0, -1, 'up'], ['◀', -1, 0, 'left'], ['▼', 0, 1, 'down'], ['▶', 1, 0, 'right']] as const).map(([icon, dx, dy, direction]) => <button
          className="cozy-wood" key={direction} type="button" aria-label={`Move ${direction}`}
          onPointerDown={() => onMoveStart(dx, dy)} onPointerUp={onMoveEnd}
          onPointerLeave={onMoveEnd} onPointerCancel={onMoveEnd}
          onContextMenu={(event) => event.preventDefault()}
        >{icon}</button>)}
      </div>
      {canUseCalls && <div className="cozy-mobile-extras">
        <button className="cozy-wood" type="button" onClick={onOpenCall} aria-label="Call">📞</button>
        <button className="cozy-wood" type="button" onClick={onOpenTheater} aria-label="Theater">🎞️</button>
      </div>}

      <footer className="cozy-bottom">
        <button className="cozy-wood cozy-utility" type="button" onClick={onOpenStorage}><span>📦</span>Storage</button>
        <button className="cozy-wood cozy-utility" type="button" onClick={onOpenArrange}><span>🔨</span>Arrange</button>
        <form className="cozy-wood cozy-chat-form" onSubmit={submitChat}>
          <input className="cozy-chat-input" value={chat} onChange={(event) => setChat(event.target.value)} maxLength={80} placeholder="Say something cozy..." aria-label="Chat message" />
          <button className="cozy-send" type="submit" aria-label="Send chat">➤</button>
        </form>
        <div className="cozy-mood-wrap">
          <button className="cozy-wood cozy-mood-button" type="button" onClick={() => setMoodOpen((open) => !open)}>
            <span>{currentMood.emoji}</span><strong>{currentMood.label}</strong><span>⌄</span>
          </button>
          {moodOpen && <div className="cozy-mood-menu">{MOODS.map((mood) => <button className="cozy-mood-option" key={mood.label} type="button" onClick={() => { onMoodChange(mood); setMoodOpen(false); }}>
            {mood.emoji} {mood.label}
          </button>)}</div>}
        </div>
        {REACTIONS.map((emoji) => <button className="cozy-wood cozy-reaction" key={emoji} type="button" onClick={() => onReaction(emoji)} aria-label={`Send ${emoji} reaction`}>{emoji}</button>)}
        {canUseCalls && <>
          <button className="cozy-wood cozy-utility cozy-bottom-extra" type="button" onClick={onOpenCall}><span>📞</span>Call</button>
          <button className="cozy-wood cozy-utility cozy-bottom-extra" type="button" onClick={onOpenTheater}><span>🎞️</span>Theater</button>
        </>}
      </footer>
    </div>
  );
}
