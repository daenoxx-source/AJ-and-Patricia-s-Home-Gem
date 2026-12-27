import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ActionPanel } from '../src/components/ActionPanel';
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
    onTaskGo={() => {}}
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
  assert.match(html, /<meter[^>]*max="20"[^>]*value="15"[^>]*aria-label="AJ daily points"/);
  assert.match(html, /15\/20/);
  assert.equal((html.match(/aria-label="Daily tasks and question"/g) ?? []).length, 1);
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
