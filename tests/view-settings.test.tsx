import React from 'react';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { useViewSettings } from '../src/components/ViewSettings';

function CurrentView() {
  const [view] = useViewSettings();
  return <output>{JSON.stringify(view)}</output>;
}

test('new players start at 110% zoom regardless of screen width', () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } });
  for (const width of [390, 1340]) {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { innerWidth: width } });
    assert.match(renderToStaticMarkup(<CurrentView />), /&quot;zoom&quot;:1\.1/);
  }
});

test("a saved view keeps the player's chosen zoom", () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => JSON.stringify({ zoom: 0.85, ui: 1.25, lighting: false }) },
  });
  assert.match(renderToStaticMarkup(<CurrentView />), /&quot;zoom&quot;:0\.85/);
});
