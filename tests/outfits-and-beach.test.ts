import { strict as assert } from 'node:assert';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import {
  DEFAULT_WARDROBE,
  FULL_OUTFIT_PRESETS,
  isSpriteAssetBottom,
  isSpriteAssetTop,
  outfitLayers,
  resolveOutfit,
  WARDROBE,
} from '../src/data/outfits';
import { createDaily, isQotdComplete, mark, valueOf } from '../src/utils/daily';
import { ACTIVITIES } from '../src/game/interactionMeta';

test('QOTD completion locks further answers once AJ and Patricia both submit', () => {
  let state = createDaily();
  assert.equal(isQotdComplete(state, 1), false);
  state = mark(state, 1, 'qotd', 'aj', 'Morning walk');
  assert.equal(isQotdComplete(state, 1), false);
  state = mark(state, 1, 'qotd', 'pat', 'Warm tea');
  assert.equal(isQotdComplete(state, 1), true);
  const blocked = mark(state, 1, 'qotd', 'aj', 'Attempted overwrite');
  assert.equal(valueOf(blocked, 1, 'qotd', 'aj'), 'Morning walk');
});

test('expanded wardrobe resolves full outfits cleanly and references only real PNG layers', () => {
  for (const who of ['man', 'woman'] as const) {
    assert.ok(WARDROBE[who].tops.length >= 10);
    assert.ok(WARDROBE[who].bottoms.length >= 10);
    assert.ok(WARDROBE[who].hats.includes('straw_sunhat'));
    assert.ok(WARDROBE[who].accessories.includes('sunglasses'));

    const presetId = Object.keys(FULL_OUTFIT_PRESETS[who])[0];
    const resolved = resolveOutfit(who, {
      top: '',
      bottom: '',
      fullOutfit: presetId,
    });
    assert.equal(resolved.top, FULL_OUTFIT_PRESETS[who][presetId].top);
    assert.equal(resolved.bottom, FULL_OUTFIT_PRESETS[who][presetId].bottom);

    for (const top of WARDROBE[who].tops) {
      for (const bottom of WARDROBE[who].bottoms) {
        const layers = outfitLayers(who, { top, bottom }, 'front_2_idle');
        assert.ok(layers.length >= 1);
        for (const layer of layers) {
          assert.ok(existsSync(`public${layer}`), `Missing asset public${layer}`);
        }
        if (isSpriteAssetTop(who, top)) {
          assert.ok(layers.some((l) => l.includes(`tops/${top}`)));
        }
        if (isSpriteAssetBottom(who, bottom)) {
          assert.ok(layers.some((l) => l.includes(`bottoms/${bottom}`)));
        }
      }
    }
    const def = resolveOutfit(who, DEFAULT_WARDROBE[who]);
    assert.equal(def.hat, 'none');
  }
});

test('Play Music is renamed cleanly and Drink belongs solely to fridge', () => {
  const listen = ACTIVITIES.find(([k]) => k === 'listen');
  const sip = ACTIVITIES.find(([k]) => k === 'sip');
  assert.equal(listen?.[1], 'Play Music');
  assert.deepEqual(sip, ['sip', 'Drink', ['fridge']]);
});
