import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { DailyPanel } from '../src/components/DailyPanel';
import { createDaily, dayNumber, mark, todayKey } from '../src/utils/daily';

test('the journal retains task marking without a Go option', () => {
  const html = renderToStaticMarkup(
    <DailyPanel daily={createDaily()} who="aj" onMark={() => {}} onStart={() => {}} onClose={() => {}} />,
  );
  assert.match(html, />Mark done</);
  assert.doesNotMatch(html, />Go there</);
});

test('the journal shows both answers even before the current player answers', () => {
  const daily = createDaily();
  const day = dayNumber(daily.start, todayKey());
  const withPartnerAnswer = mark(daily, day, 'qotd', 'pat', 'A kind heart');
  const html = renderToStaticMarkup(
    <DailyPanel daily={withPartnerAnswer} who="aj" onMark={() => {}} onStart={() => {}} onClose={() => {}} />,
  );
  assert.match(html, /Daily meters/);
  assert.ok(html.indexOf('Daily meters') < html.indexOf('Today&#x27;s tasks'));
  assert.match(html, /Not answered yet/);
  assert.match(html, /A kind heart/);
  assert.match(html, /Your answer/);
  assert.doesNotMatch(html, />Go there</);
});

test('the journal lists completed tasks and allows editing a saved answer', () => {
  const daily = createDaily();
  const day = dayNumber(daily.start, todayKey());
  const completed = mark(mark(daily, day, 'solo', 'aj', 'done'), day, 'qotd', 'aj', 'My answer');
  const html = renderToStaticMarkup(
    <DailyPanel daily={completed} who="aj" onMark={() => {}} onStart={() => {}} onClose={() => {}} />,
  );
  assert.equal((html.match(/<li\b/g) ?? []).length, 4);
  assert.match(html, /Undo/);
  assert.match(html, /My answer/);
  assert.match(html, /Edit my answer/);
});
