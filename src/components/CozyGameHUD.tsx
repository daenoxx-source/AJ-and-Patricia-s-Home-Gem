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
  musicBar?: ReactNode;
};

const REACTIONS = ['😊', '❤️', '🎁'];

const CSS = `
  .cozy-hud-root {
    --cozy-left: clamp(190px, 18vw, 250px);
    --cozy-top: 60px;
    --cozy-bottom: 60px;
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
    position: relative;
    border: 2px solid #2d160b; border-radius: 6px;
    background: #5a2e1a;
    box-shadow: inset 0 0 0 2px #9c6234, 0 3px 0 #241108;
  }
  .cozy-top-segment {
    min-width: 0; height: 40px; display: flex; align-items: center; gap: 8px;
    padding: 0 11px; white-space: nowrap;
  }
  .cozy-welcome { font-size: 12px; font-weight: 700; text-shadow: 0 1px 0 #260f06; }
  .cozy-room { flex: 0 0 auto; border: 2px solid #25422d; border-radius: 4px; background: #2d6a49; padding: 3px 8px; font-size: 10px; font-weight: 700; color: #f4ebd4; }
  .cozy-meters { height: 54px; justify-content: center; gap: 14px; font-size: 10px; padding: 0 14px; }
  .cozy-meter-part { display: flex; flex-direction: column; justify-content: center; gap: 4px; white-space: nowrap; }
  .cozy-meter-label { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; line-height: 1; text-shadow: 0 1px 0 #260f06; }
  .cozy-bump { display: inline-block; animation: cozy-bump .7s ease-out; color: #f7deb0; }
  @keyframes cozy-bump { 40% { transform: scale(1.45); color: #ffd166; } }
  @media (prefers-reduced-motion: reduce) { .cozy-bump { animation: none; } }
  .cozy-meter-track { width: 74px; height: 9px; background: #29130b; border: 1.5px solid #a8713e; border-radius: 2px; overflow: hidden; box-sizing: border-box; }
  .cozy-meter-fill { height: 100%; background: #d9954c; transition: width .2s ease; }
  .cozy-meter-fill-love { background: #d97a7a; }
  .cozy-meter-fill-lucy { background: #8bb06a; }
  .cozy-clock { margin-left: auto; line-height: 1.1; font-size: 11px; text-shadow: 0 1px 0 #260f06; }
  .cozy-clock small { display: block; color: #f0cfa4; font-size: 9px; }
  .cozy-presence { font-size: 9px; }
  .cozy-settings-slot { display: flex; align-items: center; }
  .cozy-top-icon,.cozy-save { height: 40px; min-width: 40px; display: grid; place-items: center; color: #f6e7cb; cursor: pointer; }
  .cozy-save { min-width: 68px; display: flex; gap: 5px; padding: 0 10px; border-color: #1f3c2c; background: #2a6a4d; box-shadow: inset 0 0 0 2px #589c79, 0 3px 0 #1b3024; font-size: 11px; font-weight: 700; }
  .cozy-save-status { max-width: 120px; color: #d3f2df; font-size: 9px; line-height: 1.1; text-shadow: 0 1px 0 #1a0d07; }
  .cozy-map-viewport {
    position: fixed; z-index: 1;
    top: var(--cozy-top); bottom: var(--cozy-bottom);
    left: var(--cozy-left); right: 0;
    display: block; overflow: hidden; pointer-events: auto;
    background: #1b222c;
  }
  .cozy-map-content {
    position: relative; width: 100%; height: 100%;
    pointer-events: auto;
  }
  .cozy-map-content > * { width: 100%; height: 100%; }
  .cozy-map-content canvas { display: block; width: 100% !important; height: 100% !important; }
  .cozy-left-rail,.cozy-right-rail {
    position: absolute; z-index: 3; top: calc(var(--cozy-top) + 4px); bottom: calc(var(--cozy-bottom) + 6px);
    display: flex; flex-direction: column; gap: 7px; min-height: 0; pointer-events: none;
  }
  .cozy-left-rail > *, .cozy-right-rail > * { pointer-events: auto; }
  .cozy-left-rail { left: 8px; width: min(244px, calc(var(--cozy-left) - 12px)); }
  .cozy-right-rail {
    top: calc(var(--cozy-top) + 8px);
    right: 8px;
    bottom: calc(var(--cozy-bottom) + 8px); width: 118px; align-items: center;
  }
  .cozy-hud-root > .daily-panel { z-index: 4; }
  .cozy-tasks-card,.cozy-qotd-card {
    position: relative;
    border: 2.5px solid #2d160b; border-radius: 7px; overflow: hidden;
    background: #4b2515;
    box-shadow: inset 0 0 0 2px #9c6234, 0 4px 0 #241108;
  }
  .cozy-tasks-card::before,.cozy-qotd-card::before {
    content: ""; position: absolute; left: 6px; top: 6px; width: 4px; height: 4px;
    background: #c9954c; border: 1px solid #2d160b; z-index: 2; pointer-events: none;
  }
  .cozy-tasks-card::after,.cozy-qotd-card::after {
    content: ""; position: absolute; right: 6px; top: 6px; width: 4px; height: 4px;
    background: #c9954c; border: 1px solid #2d160b; z-index: 2; pointer-events: none;
  }
  .cozy-tasks-card { flex: 0 1 auto; min-height: 0; max-height: 43%; display: flex; flex-direction: column; }
  .cozy-card-heading { min-height: 31px; padding: 0 12px; display: flex; align-items: center; justify-content: space-between; background: #6b381f; border-bottom: 2px solid #2d160b; font-size: 12.5px; font-weight: 700; text-shadow: 0 1px 0 #260f06; }
  .cozy-card-heading button { border: 0; background: transparent; color: #f6e1bc; cursor: pointer; font-size: 16px; }
  .cozy-task-list { padding: 5px 9px 7px; overflow-y: auto; min-height: 0; }
  .cozy-task-intro { padding: 0 1px 5px; margin-bottom: 3px; border-bottom: 1px solid #a8713e88; color: #eed2a8; font-size: 10.5px; }
  .cozy-task-row { display: grid; grid-template-columns: 18px minmax(0,1fr) auto; gap: 6px; padding: 5px 0; border-bottom: 1px solid #a8713e55; align-items: start; }
  .cozy-task-row:last-child { border-bottom: 0; }
  .cozy-task-row input { appearance: none; -webkit-appearance: none; width: 16px; height: 16px; margin: 2px 0 0; border: 2px solid #c99a5e; border-radius: 3px; background-color: #2e160d; cursor: pointer; box-sizing: border-box; flex-shrink: 0; }
  .cozy-task-row input:checked { background-color: #6b965d; border-color: #b7d49e; box-shadow: inset 0 0 0 2px #2d4c28; }
  .cozy-task-copy { min-width: 0; }
  .cozy-task-category { display: block; color: #e2b87e; font-size: 9.5px; letter-spacing: .5px; font-weight: 700; }
  .cozy-task-title { display: block; font-size: 12px; line-height: 1.25; overflow-wrap: anywhere; }
  .cozy-task-note { display: block; margin-top: 1px; color: #d6b692; font-size: 10.5px; line-height: 1.2; }
  .cozy-task-done .cozy-task-title { text-decoration: line-through; opacity: .65; }
  .cozy-task-loss { align-self: center; border: 1px solid #a8713e; border-radius: 4px; background: #63301a; color: #f6e1bc; padding: 3px 6px; cursor: pointer; font-size: 10.5px; }
  .cozy-task-buttons { display: flex; flex-direction: column; gap: 3px; }
  .cozy-journal-extras { padding: 4px 9px 8px; color: #ebd0a3; font-size: 10.5px; display: flex; flex-direction: column; gap: 4px; }
  .cozy-journal-extras label { display: flex; flex-direction: column; gap: 3px; }
  .cozy-journal-extras input[type="date"] { max-width: 100%; min-height: 26px; background: #2d160c; color: #f6e7cb; border: 1.5px solid #a86c36; border-radius: 4px; padding: 3px 8px; font-size: 11px; line-height: 1.4; color-scheme: dark; box-sizing: border-box; }
  .cozy-journal-extras details { margin-top: 2px; }
  .cozy-journal-extras summary { cursor: pointer; color: #f0cfa4; font-weight: 600; }
  .cozy-journal-history { max-height: 96px; overflow-y: auto; overflow-wrap: anywhere; margin-top: 2px; padding-left: 2px; }
  .cozy-qotd-card { flex: 0 1 auto; min-height: 175px; max-height: 58%; display: flex; flex-direction: column; overflow-y: auto; }
  .cozy-qotd-title { padding: 6px 12px 5px; color: #3b1e0f; background: #e8cfa0; border-bottom: 2px solid #7d4e27; font-size: 12.5px; font-weight: 700; }
  .cozy-music-below-qotd { flex: 0 0 auto; }
  .cozy-qotd-question { padding: 7px 9px 4px; color: #f5dfb8; font-size: 12.5px; line-height: 1.3; }
  .cozy-answer-input { display: flex; gap: 4px; padding: 0 8px 6px; }
  .cozy-answer-input input,.cozy-chat-input { min-width: 0; border: 1px solid #a86c36; border-radius: 4px; background: #2f170e; color: #f6e7cb; outline: none; }
  .cozy-answer-input input { width: 100%; padding: 5px 6px; font-size: 12px; }
  .cozy-answer-input button { border: 2px solid #3c1e0c; border-radius: 4px; background: #d49035; color: #2b1507; padding: 0 8px; cursor: pointer; font-weight: 700; }
  .cozy-pinned-answers { min-height: 0; overflow-y: auto; padding: 0 8px 7px; display: flex; flex-direction: column; gap: 4px; }
  .cozy-pinned-answer { padding: 5px 6px; border: 1px solid #9c623488; border-radius: 4px; background: #2b140b; font-size: 12px; line-height: 1.25; overflow-wrap: anywhere; }
  .cozy-pinned-answer strong { color: #e8be7a; }
  .cozy-pinned-answer time { display: block; margin-top: 2px; color: #be9772; font-size: 11px; }
  .cozy-right-rail > .action-panel { position: static; width: 100%; min-height: 0; flex: 0 1 auto; overflow-y: auto; }
  .cozy-right-rail .action-tabs { gap: 4px; align-items: center; }
  .cozy-right-rail .action-hud-button { width: 92px; height: 44px; min-height: 44px; padding: 4px 10px; font-size: 12px; white-space: nowrap; transition: transform .1s ease; }
  .cozy-right-rail .action-hud-button:hover:not(:disabled) { transform: translateY(-1px); background: #703b21; }
  .cozy-right-rail .action-hud-button.action-hud-disabled { opacity: .45; filter: grayscale(.65); cursor: not-allowed; box-shadow: inset 0 0 0 2px #7a4c2a; }
  .cozy-direction-pad { position: relative; z-index: 12; flex: 0 0 auto; margin-top: auto; align-self: center; width: fit-content; box-sizing: border-box; display: grid; grid-template-columns: repeat(3,36px); gap: 3px; justify-items: center; padding: 5px; border-radius: 6px; background: #361b10dd; border: 2px solid #2d160b; box-shadow: 0 3px 0 #241108; touch-action: none; }
  .cozy-direction-pad button { width: 36px; height: 36px; padding: 0; color: #f6e1bc; cursor: pointer; font-size: 14px; touch-action: none; user-select: none; }
  .cozy-direction-pad button:active { transform: translateY(1px); }
  .cozy-direction-pad button:nth-child(1) { grid-column: 2; }
  .cozy-direction-pad button:nth-child(2) { grid-column: 1; }
  .cozy-direction-pad button:nth-child(3) { grid-column: 2; }
  .cozy-direction-pad button:nth-child(4) { grid-column: 3; }
  .cozy-bottom-bar {
    position: absolute; z-index: 6; left: 50%; transform: translateX(-50%);
    top: auto; bottom: 6px;
    width: min(980px, calc(100vw - 16px)); height: 50px;
    display: flex; justify-content: safe center; gap: 6px; align-items: center; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin;
  }
  .cozy-utility { height: 48px; flex: 0 0 auto; padding: 0 12px; display: flex; align-items: center; justify-content: center; gap: 5px; color: #f6e7cb; cursor: pointer; font-size: 13px; white-space: nowrap; }
  .cozy-storage-open { background: #1e5f4b; }
  .cozy-arrange-active { background: #8e5022; }
  .cozy-chat-form { height: 48px; min-width: 180px; max-width: 290px; flex: 1 0 200px; display: flex; align-items: center; padding: 0 4px 0 10px; gap: 4px; }
  .cozy-chat-input { flex: 1; width: 100%; height: 34px; border: 0; background: transparent; font-size: 13px; }
  .cozy-chat-input::placeholder { color: #b99578; }
  .cozy-send { width: 29px; height: 29px; flex: 0 0 29px; border: 1px solid #ffd27d; border-radius: 50%; background: #ed941f; color: #35180f; cursor: pointer; }
  .cozy-mood-wrap { position: relative; min-width: 0; }
  .cozy-mood-button { height: 48px; padding: 0 12px; display: flex; align-items: center; justify-content: center; gap: 5px; color: #fff0d5; cursor: pointer; font-size: 13px; white-space: nowrap; }
  .cozy-mood-menu { position: fixed; z-index: 100; width: 190px; max-height: 230px; overflow-y: auto; padding: 7px; display: grid; grid-template-columns: 1fr 1fr; gap: 5px; border: 2px solid #b96a35; border-radius: 10px; background: #3e1c12; box-shadow: 0 4px 12px #000; }
  .cozy-mood-option { padding: 6px 5px; border: 1px solid #8f4a27; border-radius: 6px; background: #63301a; color: #ffebcf; cursor: pointer; font-size: 10px; text-align: left; }
  .cozy-reaction { height: 48px; width: 48px; flex: 0 0 48px; display: grid; place-items: center; padding: 0; color: #fff0d5; cursor: pointer; font-size: 22px; }
  .cozy-build-control-dock { position: absolute; z-index: 5; left: 8px; bottom: calc(var(--cozy-bottom) + 6px); max-width: calc(100vw - 16px); overflow-x: auto; }
  .cozy-tasks-toggle { display: none; }
  .cozy-action-button:hover,.cozy-utility:hover,.cozy-reaction:hover,.cozy-top-icon:hover { filter: brightness(1.15); }
  @media (max-width: 1150px) {
    .cozy-top-right .cozy-settings-slot { order: -3; }
    .cozy-top-right .cozy-save { order: -2; }
    .cozy-top-right .cozy-clock-segment { order: -1; }
  }
  /* Tablet landscape (651px..1024px) */
  @media (max-width: 1024px) and (min-height: 501px) {
    .cozy-hud-root { --cozy-left: 190px; --cozy-top: 56px; --cozy-bottom: 58px; }
    .cozy-topbar { gap: 5px; height: 50px; }
    .cozy-meters { gap: 8px; padding: 0 9px; }
    .cozy-meter-track { width: 54px; }
    .cozy-right-rail { width: 106px; right: 6px; }
    .cozy-right-rail .action-hud-button { width: 88px; height: 40px; min-height: 40px; font-size: 11px; padding: 3px 6px; }
    .cozy-direction-pad { grid-template-columns: repeat(3, 30px); padding: 4px; }
    .cozy-direction-pad button { width: 30px; height: 30px; font-size: 12px; }
    .cozy-bottom-bar { height: 48px; gap: 4px; width: calc(100vw - 12px); }
    .cozy-utility, .cozy-mood-button, .cozy-chat-form { height: 44px; }
    .cozy-reaction { height: 44px; width: 44px; flex: 0 0 44px; font-size: 19px; }
  }
  /* Tablet & mobile portrait: zero overlap on map; actions + D-pad dock neatly below the bottom room edge */
  @media (orientation: portrait) and (max-width: 900px) {
    .cozy-hud-root { --cozy-left: 0px; --cozy-top: 56px; --cozy-bottom: 150px; }
    .cozy-topbar { gap: 4px; height: 50px; }
    .cozy-topbar .cozy-tasks-toggle { order: -1; height: 38px; padding: 0 9px; font-size: 11px; }
    .cozy-left-rail { display: none; }
    .cozy-left-rail.cozy-mobile-open {
      display: flex; top: var(--cozy-top); left: 8px; right: auto; bottom: var(--cozy-bottom);
      width: min(260px, calc(100vw - 16px)); z-index: 20;
    }
    .cozy-tasks-toggle { display: flex; }
    .cozy-right-rail {
      top: auto; bottom: 58px; left: 8px; right: 8px; width: auto;
      height: 84px; flex-direction: row; align-items: center; justify-content: space-between; gap: 8px;
      pointer-events: auto;
    }
    .cozy-right-rail > .action-panel { flex: 1 1 0; min-width: 0; overflow-x: auto; overflow-y: hidden; }
    .cozy-right-rail .action-tabs { display: flex; flex-direction: row; align-items: center; gap: 4px; flex-wrap: nowrap; width: max-content; min-width: 100%; }
    .cozy-right-rail .action-hud-button { width: auto; flex: 1 0 58px; height: 54px; min-height: 54px; padding: 4px 6px; font-size: 10px; gap: 2px; }
    .cozy-right-rail .action-hud-icon { font-size: 16px; }
    .cozy-direction-pad { margin-top: 0; flex: 0 0 auto; grid-template-columns: repeat(3, 28px); gap: 2px; padding: 4px; }
    .cozy-direction-pad button { width: 28px; height: 28px; font-size: 11px; }
    .cozy-bottom-bar { top: auto; bottom: 6px; left: 8px; right: 8px; transform: none; width: auto; height: 48px; gap: 4px; justify-content: safe flex-start; }
    .cozy-chat-form { min-width: 160px; flex: 0 0 170px; height: 44px; }
    .cozy-utility, .cozy-mood-button { height: 44px; padding: 0 10px; font-size: 12px; }
    .cozy-reaction { height: 44px; width: 44px; flex: 0 0 44px; font-size: 19px; }
  }
  /* Narrow phone adjustments */
  @media (max-width: 650px) {
    .cozy-hud-root { --cozy-left: 0px; --cozy-top: 52px; }
    .cozy-topbar, .cozy-top-left, .cozy-top-right { gap: 3px; }
    .cozy-topbar { height: 46px; top: 2px; left: 6px; right: 6px; }
    .cozy-topbar .cozy-tasks-toggle { height: 34px; padding: 0 7px; font-size: 10px; }
    .cozy-topbar .cozy-save { min-width: 48px; height: 34px; padding: 0 6px; font-size: 10px; }
    .cozy-top-segment { height: 34px; padding: 0 7px; gap: 5px; }
    .cozy-top-icon { height: 34px; min-width: 34px; }
    .cozy-welcome { font-size: 10.5px; }
    .cozy-topbar > .cozy-meters { height: 42px; gap: 4px; padding: 0 5px; font-size: 8.5px; }
    .cozy-meter-label { gap: 3px; }
    .cozy-meter-track { width: 100%; min-width: 24px; height: 7px; }
    .cozy-left-rail { display: none; }
    .cozy-left-rail.cozy-mobile-open {
      display: flex; top: var(--cozy-top); left: 6px; right: auto; bottom: var(--cozy-bottom);
      width: min(250px, calc(100vw - 12px)); z-index: 20;
    }
    .cozy-tasks-toggle { display: flex; }
  }
  /* Phone landscape (compact height <= 500px): right buttons compact over beach edge only */
  @media (max-height: 500px) {
    .cozy-hud-root { --cozy-left: 0px; --cozy-top: 46px; --cozy-bottom: 48px; }
    .cozy-topbar { height: 42px; top: 2px; left: 6px; right: 6px; gap: 4px; }
    .cozy-top-segment { height: 34px; padding: 0 7px; }
    .cozy-meters { height: 40px; gap: 6px; padding: 0 8px; }
    .cozy-meter-track { width: 40px; height: 7px; }
    .cozy-left-rail { display: none; }
    .cozy-left-rail.cozy-mobile-open {
      display: flex; top: var(--cozy-top); left: 6px; right: auto; bottom: var(--cozy-bottom);
      width: min(240px, calc(100vw - 12px)); z-index: 20;
    }
    .cozy-tasks-toggle { display: flex; height: 34px; padding: 0 8px; font-size: 10px; order: -1; }
    .cozy-right-rail { top: calc(var(--cozy-top) + 4px); bottom: calc(var(--cozy-bottom) + 4px); right: 4px; width: 112px; }
    .cozy-right-rail .action-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px; }
    .cozy-right-rail .action-hud-button { width: 100%; height: 36px; min-height: 36px; padding: 2px; flex-direction: column; gap: 0; font-size: 9px; }
    .cozy-right-rail .action-hud-icon { font-size: 13px; }
    .cozy-direction-pad { grid-template-columns: repeat(3, 28px); gap: 2px; padding: 3px; }
    .cozy-direction-pad button { width: 28px; height: 28px; font-size: 11px; }
    .cozy-bottom-bar { top: auto; bottom: 4px; left: 6px; right: 6px; transform: none; width: auto; height: 40px; gap: 4px; justify-content: safe flex-start; }
    .cozy-utility, .cozy-mood-button, .cozy-chat-form { height: 38px; font-size: 11px; }
    .cozy-reaction { height: 38px; width: 38px; flex: 0 0 38px; font-size: 17px; }
  }
`;

export function CozyGameHUD({
  map, tasks, answers, questionOfTheDay, roomName, dayLabel, meters,
  currentMood, moodOptions, settingsControl, actions, nearbyActions, onTaskToggle, onTaskLoss, onMoodChange, onReaction,
  onChatSend, onSave, onOpenStorage, onOpenArrange, onOpenCall, onOpenTheater,
  onMove, onAnswerSubmit, showCall, showTheater, saveStatus, buildControls, presence, journalExtras, callLabel,
  callActive, arrangeActive, storageOpen, theaterActive, qotdClosed, musicBar,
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
          {([['aj', 'AJ', ''], ['pat', 'Patricia', ''], ['love', 'Love', 'cozy-meter-fill-love'], ['lucy', 'Lucy', 'cozy-meter-fill-lucy']] as const).map(([key, label, fillCls]) => {
            const earned = meters.earned[key];
            const possible = Math.max(1, meters.possible[key]);
            const pct = Math.max(0, Math.min(100, (earned / possible) * 100));
            return (
              <div className="cozy-meter-part" key={key}>
                <span className="cozy-meter-label"><span>{label}</span><b key={earned} className="cozy-bump">{earned}/{meters.possible[key]}</b></span>
                <div className="cozy-meter-track" role="progressbar" aria-label={`${label} daily points`} aria-valuemin={0} aria-valuemax={meters.possible[key]} aria-valuenow={earned}>
                  <div className={`cozy-meter-fill ${fillCls}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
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
        {musicBar && <div className="cozy-music-below-qotd">{musicBar}</div>}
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
