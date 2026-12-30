import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { assertNoFurnitureOverlaps, DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { getCustomSpriteSpec } from '../src/data/customFurnitureSprites';
import measurements from '../src/data/furnitureMeasurements.json';
import { SPRITE_BOTTOMS, SPRITE_TOPS } from '../src/data/outfits';
import { HOUSE_CANVAS_H, HOUSE_CANVAS_W } from '../src/game/houseMapRenderer';
import { ALL_OUTFIT_FRAMES } from '../src/game/outfitRenderer';
import { AVATAR_BASE_SCALE, bedAnchors, SEATED_POSE_HEIGHT } from '../src/game/spatial';
import { verifyTaskEvent } from '../src/utils/taskVerification';

const LEGACY_REQUIRED_TYPES = [
  'clock',
  'coat_rack',
  'shoe_rack',
  'stool',
  'ottoman',
  'cat_tree',
  'cat_bed',
  'rack',
] as const;

test('DEFAULT_FURNITURE has zero tile overlaps and includes all 8 legacy storage items', () => {
  assert.doesNotThrow(() => assertNoFurnitureOverlaps(DEFAULT_FURNITURE));
  const types = new Set(DEFAULT_FURNITURE.map((f) => f.item_type));
  for (const required of LEGACY_REQUIRED_TYPES) {
    assert.ok(types.has(required), `Missing legacy furniture item in DEFAULT_FURNITURE: ${required}`);
  }
});

test('every placed furniture item has a custom sprite spec and valid measured dimensions', () => {
  const table = measurements as Record<string, { sourceWidth: number; sourceHeight: number }>;
  for (const item of DEFAULT_FURNITURE) {
    const spec = getCustomSpriteSpec(item);
    assert.ok(spec, `Missing sprite spec for ${item.id} (${item.item_type})`);
    const entry = table[item.id] ?? (item.spriteKey ? table[item.spriteKey] : undefined);
    assert.ok(entry, `Missing furnitureMeasurements.json entry for ${item.id}`);
    assert.ok(entry.sourceWidth > 0 && entry.sourceHeight > 0, `Invalid dimensions for ${item.id}`);
  }
});

test('depth sorting stays monotonic: floor rugs < wall decor < grounded furniture', () => {
  for (const item of DEFAULT_FURNITURE) {
    const spec = getCustomSpriteSpec(item);
    assert.ok(spec);
    const depth = spec.depth ?? 10 + item.grid_y + (item.h ?? 1);
    if (item.item_type === 'rug') {
      assert.ok(depth <= 3, `Rug ${item.id} should stay on floor layer (depth <= 3), got ${depth}`);
    } else if (item.item_type === 'painting' || item.item_type === 'clock') {
      assert.ok(depth > 3 && depth < 5, `Wall decor ${item.id} should sit above rugs and below grounded furniture, got ${depth}`);
    } else if (item.item_type === 'yoga_mat') {
      assert.ok(depth >= 3 && depth <= 5, `Yoga mat ${item.id} should sit low on floor layer, got ${depth}`);
    } else {
      assert.ok(depth >= 10, `Grounded item ${item.id} should sort at depth >= 10, got ${depth}`);
    }
  }
});

test('rotated and flipped directional bed alignment preserves anchor ordering and bounds', () => {
  const bed = DEFAULT_FURNITURE.find((f) => f.item_type === 'bed')!;
  assert.ok(bed);
  const [a0, b0] = bedAnchors(bed);
  assert.ok(a0.x < b0.x, 'Unflipped bed left anchor must sit left of right anchor');

  const [af, bf] = bedAnchors({ ...bed, flipX: true });
  assert.ok(af.x > bf.x, 'Flipped bed anchors must mirror horizontally');

  const [ar, br] = bedAnchors({ ...bed, rotation: 90 });
  assert.ok(ar.y < br.y, '90° rotated bed anchors must orient vertically');
});

test('avatar scale and seated pose height preserve upright foot-ground contact', () => {
  assert.ok(AVATAR_BASE_SCALE >= 0.54, `Expected larger avatar base scale, got ${AVATAR_BASE_SCALE}`);
  assert.equal(SEATED_POSE_HEIGHT, 140, 'Seated pose canvas must stay tall enough for grounded feet');
});

test('all true side-profile outfit PNG layers exist on disk for both wearers', () => {
  const sideFrames = ALL_OUTFIT_FRAMES.filter((f) => f.startsWith('left_') || f.startsWith('right_'));
  assert.equal(sideFrames.length, 8);
  for (const who of ['man', 'woman'] as const) {
    for (const frame of sideFrames) {
      const basePath = path.join('public/avatars/outfits', who, 'base', `${frame}.png`);
      assert.ok(fs.existsSync(basePath), `Missing ${basePath}`);
      for (const top of SPRITE_TOPS[who]) {
        const p = path.join('public/avatars/outfits', who, 'tops', top, `${frame}.png`);
        assert.ok(fs.existsSync(p), `Missing ${p}`);
      }
      for (const bot of SPRITE_BOTTOMS[who]) {
        const p = path.join('public/avatars/outfits', who, 'bottoms', bot, `${frame}.png`);
        assert.ok(fs.existsSync(p), `Missing ${p}`);
      }
    }
  }
});

test('procedural house map matches exact 989x545 grid dimensions', () => {
  assert.equal(HOUSE_CANVAS_W, 989);
  assert.equal(HOUSE_CANVAS_H, 545);
});

test('SC04 journal task verifies strictly on saved journal entry', () => {
  assert.equal(verifyTaskEvent('SC04', { type: 'action', action: 'write', itemType: 'desk', room: 'bedroom' }), null);
  assert.equal(verifyTaskEvent('SC04', { type: 'journal_saved' }), 'done');
});
