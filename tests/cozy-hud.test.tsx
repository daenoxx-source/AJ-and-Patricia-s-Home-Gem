import React from 'react';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ActionBubble, ActionPanel } from '../src/components/ActionPanel';
import { CozyGameHUD } from '../src/components/CozyGameHUD';

test('HUD renders actual daily meters and a single task panel', () => {
  const html = renderToStaticMarkup(<CozyGameHUD
    map={<div />}
    tasks={[{ id: 'solo', title: 'Make the bed', category: 'JUST YOU', done: true }]}
    answers={[]}
    questionOfTheDay="What made you smile?"
    roomName="Living Room"
    dayLabel="Day 1"
    meters={{ earned: { aj: 15, pat: 0, love: 0, lucy: 0 }, possible: { aj: 20, pat: 20, love: 85, lucy: 20 } }}
    currentMood={{ emoji: '😊', label: 'Happy' }}
    moodOptions={[]}
    settingsControl={null}
    actions={null}
    buildControls={null}
    presence={null}
    journalExtras={null}
    onTaskToggle={() => {}}
    onTaskLoss={() => {}}
    onMoodChange={() => {}}
    onReaction={() => {}}
    onChatSend={() => {}}
    onSave={() => {}}
    onOpenStorage={() => {}}
    onOpenArrange={() => {}}
    onOpenCall={() => {}}
    onOpenTheater={() => {}}
    onMove={() => {}}
    onAnswerSubmit={() => {}}
    showCall
    showTheater
    saveStatus=""
    callLabel="Call"
    arrangeActive={false}
    storageOpen={false}
    theaterActive={false}
  />);
  assert.match(html, /role="progressbar"[^>]*aria-label="AJ daily points"[^>]*aria-valuemin="0"[^>]*aria-valuemax="20"[^>]*aria-valuenow="15"/);
  assert.match(html, /15\/20/);
  assert.equal((html.match(/aria-label="Daily tasks and question"/g) ?? []).length, 1);
  assert.doesNotMatch(html, />Go</);
  assert.doesNotMatch(html, /Open daily tasks and journal/);
  assert.match(html, /class="cozy-top-left"[\s\S]*?Tasks[\s\S]*?class="cozy-wood cozy-top-segment cozy-meters"[\s\S]*?class="cozy-top-right"/);
});

test('action rail omits duplicate look and storage buttons', () => {
  const html = renderToStaticMarkup(<ActionPanel
    context={{ near: [], room: [], busy: false, partner: false }}
    gait="walk"
    onAction={() => {}}
    onReactions={() => {}}
  />);
  assert.match(html, /I&#x27;m Here/);
  assert.match(html, />Map</);
  assert.doesNotMatch(html, /Look Around|Cupboard/);
});

test('action buttons remain available when an action menu is open', () => {
  const html = renderToStaticMarkup(<ActionPanel
    context={{ near: [], room: [], busy: false, partner: false }}
    gait="walk"
    activeTab="move"
    onActiveTabChange={() => {}}
    onAction={() => {}}
    onReactions={() => {}}
  />);
  assert.match(html, /I&#x27;m Here/);
  assert.match(html, /Feelings/);
  assert.match(html, /aria-expanded="true"[^>]*>.*Wander/);
  assert.match(html, />Map</);
});

test('nearby action bubble shows at most two useful actions without duplicates', () => {
  const html = renderToStaticMarkup(<ActionBubble
    context={{ near: ['sit', 'read', 'dress', 'sit'], room: ['cook'], busy: false, partner: false }}
    onAction={() => {}}
  />);
  assert.match(html, /aria-label="Nearby actions"/);
  assert.match(html, />Sit</);
  assert.doesNotMatch(html, />Read a book</);
  assert.match(html, />Change clothes</);
  assert.doesNotMatch(html, />Cook</);
  assert.equal((html.match(/>Sit</g) ?? []).length, 1);
});

test('feeding and essential exit actions take priority over cleaning', () => {
  const context = { near: ['sweep', 'tidy', 'sit', 'feed'], room: [], busy: false, partner: false };
  const render = (busy: boolean) => renderToStaticMarkup(<ActionBubble
    context={{ ...context, busy }}
    onAction={() => {}}
  />);
  const idle = render(false);
  assert.match(idle, />Feed Lucy</);
  assert.match(idle, />Sit</);
  assert.doesNotMatch(idle, />Sweep|>Tidy/);
  assert.equal((idle.match(/<button/g) ?? []).length, 2);
  const busy = render(true);
  assert.match(busy, />Get up</);
  assert.match(busy, />Feed Lucy</);
  assert.equal((busy.match(/<button/g) ?? []).length, 2);
});

test('nearby action bubble is absent when there are no actions', () => {
  assert.equal(renderToStaticMarkup(<ActionBubble
    context={{ near: [], room: ['sit'], busy: false, partner: false }}
    onAction={() => {}}
  />), '');
});

test('an open fridge offers its close action', () => {
  const html = renderToStaticMarkup(<ActionBubble
    context={{ near: [], room: [], busy: true, fridge: true, partner: false }}
    onAction={() => {}}
  />);
  assert.match(html, />Close fridge</);
  assert.doesNotMatch(html, />Get up</);
});

test('Together button disables when partner is away and enables when partner is present', () => {
  const away = renderToStaticMarkup(<ActionPanel
    context={{ near: [], room: [], busy: false, partner: false }}
    gait="walk"
    onAction={() => {}}
    onReactions={() => {}}
  />);
  assert.match(away, /disabled=""[^>]*>.*Together/);
  assert.match(away, /action-hud-disabled/);
  assert.match(away, />Room</);

  const present = renderToStaticMarkup(<ActionPanel
    context={{ near: [], room: [], busy: false, partner: true }}
    gait="walk"
    onAction={() => {}}
    onReactions={() => {}}
  />);
  assert.match(present, />Together</);
  assert.doesNotMatch(present, /action-hud-disabled/);
});

test('QOTD hides answer input once both partners answer or qotdClosed is set', () => {
  const baseProps = {
    map: <div />,
    tasks: [],
    questionOfTheDay: 'What made you smile?',
    roomName: 'Living Room',
    dayLabel: 'Day 1',
    meters: { earned: { aj: 0, pat: 0, love: 0, lucy: 0 }, possible: { aj: 20, pat: 20, love: 85, lucy: 20 } },
    currentMood: { emoji: '😊', label: 'Happy' },
    moodOptions: [],
    settingsControl: null,
    actions: null,
    buildControls: null,
    presence: null,
    journalExtras: null,
    onTaskToggle: () => {},
    onTaskLoss: () => {},
    onMoodChange: () => {},
    onReaction: () => {},
    onChatSend: () => {},
    onSave: () => {},
    onOpenStorage: () => {},
    onOpenArrange: () => {},
    onOpenCall: () => {},
    onOpenTheater: () => {},
    onMove: () => {},
    onAnswerSubmit: () => {},
    showCall: false,
    showTheater: false,
    saveStatus: '',
    callLabel: 'Call',
    arrangeActive: false,
    storageOpen: false,
    theaterActive: false,
  };
  const openHtml = renderToStaticMarkup(<CozyGameHUD
    {...baseProps}
    answers={[{ id: '1', author: 'AJ', answer: 'Coffee together', createdAt: '08:00' }]}
  />);
  assert.match(openHtml, /Write your answer/);

  const bothHtml = renderToStaticMarkup(<CozyGameHUD
    {...baseProps}
    answers={[
      { id: '1', author: 'AJ', answer: 'Coffee together', createdAt: '08:00' },
      { id: '2', author: 'PATRICIA', answer: 'Morning hug', createdAt: '08:01' },
    ]}
  />);
  assert.doesNotMatch(bothHtml, /Write your answer/);
  assert.match(bothHtml, /Coffee together/);
  assert.match(bothHtml, /Morning hug/);

  const closedHtml = renderToStaticMarkup(<CozyGameHUD
    {...baseProps}
    answers={[]}
    qotdClosed
  />);
  assert.doesNotMatch(closedHtml, /Write your answer/);
});

