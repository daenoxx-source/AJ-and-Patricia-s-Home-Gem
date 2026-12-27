import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ActionBubble } from '../src/components/ActionPanel';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { pickSpot, spotsFor } from '../src/game/interactions';

test('nearby change clothes remains visible alongside other actions', () => {
  const html = renderToStaticMarkup(createElement(ActionBubble, {
    context: { near: ['sit', 'read', 'dress'], room: [], busy: false, partner: false },
    onAction: () => {},
  }));
  assert.match(html, /Change clothes/);
  assert.match(html, /Sit/);
  const busy = renderToStaticMarkup(createElement(ActionBubble, {
    context: { near: ['dress'], room: [], busy: true, partner: false },
    onAction: () => {},
  }));
  assert.match(busy, /Get up/);
  assert.match(busy, /Change clothes/);
});

test('the bedroom wardrobe exposes a reachable change-clothes interaction', () => {
  const wardrobe = DEFAULT_FURNITURE.find((item) => item.item_type === 'wardrobe')!;
  const spots = spotsFor('dress', DEFAULT_FURNITURE).filter((spot) => spot.item.id === wardrobe.id);
  assert.ok(spots.length);
  assert.equal(typeof pickSpot(spots, { x: 22, y: 20 }, 'living', DEFAULT_FURNITURE, []), 'object');
});
