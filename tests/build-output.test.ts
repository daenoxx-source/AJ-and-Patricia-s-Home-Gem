import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

test('the initial page excludes the game engine and keeps its scripts under the chunk limit', () => {
  const buildDir = process.env.BUILD_DIR ?? 'dist';
  const html = readFileSync(join(buildDir, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="(\/assets\/[^"]+\.js)"/g)]
    .map((match) => match[1]);

  assert.ok(scripts.length > 0, 'expected a built entry script');
  assert.ok(readdirSync(join(buildDir, 'assets')).some((name) => /^phaser-.*\.js$/.test(name)));
  assert.ok(scripts.every((path) => !/\/(?:phaser|HouseScene)-/.test(path)));
  for (const path of scripts) {
    assert.ok(statSync(join(buildDir, path.slice(1))).size < 500_000, `${path} exceeds 500 kB`);
  }
});
