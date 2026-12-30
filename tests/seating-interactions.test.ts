import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { getCustomSpriteSpec } from '../src/data/customFurnitureSprites';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { STORAGE_CATALOG } from '../src/data/storageSprites';
import { eightViewIndex } from '../src/game/avatarViews';
import { isDeckSeat, pickSpot, seatFacing, seatFacingAngle, selectionOptionsForAction, Spot, spotsFor } from '../src/game/interactions';
import { bathPlacementForFurniture, furnitureGeometry, furnitureSurfaceInferred, seatPlacementForFurniture, seatSurfacePosition } from '../src/game/spatial';
import { FurnitureItem, PlayerAction } from '../src/types/game';

const item = (id: string): FurnitureItem => {
  const found = DEFAULT_FURNITURE.find((f) => f.id === id);
  assert.ok(found);
  return found;
};

test('all furniture sitting actions follow the rendered direction at every rotation', () => {
  const cases: [string, PlayerAction[]][] = [
    ['v6_living_0_', ['sit', 'watch', 'read']],
    ['v6_living_4_', ['sit', 'read']],
    ['v6_living_16_deck_swing', ['sit']],
    ['v6_kitchen_6_', ['sit', 'eat']],
    ['v6_bathroom_1_', ['toilet']],
  ];
  for (const [id, actions] of cases) {
    const directions = id === 'v6_living_16_deck_swing' || id === 'v6_bathroom_1_'
      ? ['down', 'left', 'up', 'right'] : ['down', 'right', 'up', 'left'];
    for (const [index, rotation] of [0, 90, 180, 270].entries()) {
      const furniture = DEFAULT_FURNITURE.map((f) => f.id === id ? { ...f, rotation } : f);
      if (id === 'v6_living_0_') {
        furniture.push({ ...item(id), id: 'test-tv', item_type: 'tv', grid_y: 11 });
      }
      for (const action of actions) {
        const spots = spotsFor(action, furniture).filter((spot) => spot.item.id === id);
        assert.ok(spots.length, `${id} ${action} at ${rotation}`);
        assert.ok(spots.every((spot) => spot.face === directions[index]), `${id} ${action} at ${rotation}`);
      }
    }
  }
});

test('nearest-seat selection compares reachable paths across rooms, ignoring seat preference', () => {
  const sofa = item('v6_living_0_');
  const makeSpot = (id: string, room: FurnitureItem['room'], x: number, y: number, rank: number): Spot => ({
    id, item: { ...sofa, id, room }, x, y, face: 'down', approach: [{ x, y }], rank,
  });
  const farSameRoom = makeSpot('far', 'living', 23, 18, 0);
  const nearOtherRoom = makeSpot('near', 'library', 12, 8, 1);
  const choice = pickSpot([farSameRoom, nearOtherRoom], { x: 11, y: 8 }, 'living', [], [],
    { nearestAcrossRooms: true, ignoreRank: true });
  assert.notEqual(typeof choice, 'string');
  if (typeof choice !== 'string') assert.equal(choice.spot.id, 'near');
});

test('reading can find a free couch when the nearest couch is occupied', () => {
  const sofas = spotsFor('sit', DEFAULT_FURNITURE).filter((spot) => spot.item.item_type === 'sofa');
  const occupied = sofas.filter((spot) => spot.item.id === 'v6_living_0_').map((spot) => ({ spot: spot.id }));
  const choice = pickSpot(sofas, { x: 20, y: 17 }, 'living', DEFAULT_FURNITURE, occupied,
    { nearestAcrossRooms: true, ignoreRank: true });
  assert.notEqual(typeof choice, 'string');
  if (typeof choice !== 'string') assert.equal(choice.spot.item.id, 'v6_theater_2_back');
  assert.equal(pickSpot(sofas, { x: 20, y: 17 }, 'living', DEFAULT_FURNITURE,
    sofas.map((spot) => ({ spot: spot.id })), { nearestAcrossRooms: true }), 'taken');
});

test('seating follows artwork and horizontal flipping rather than nearby screens or tables', () => {
  const sofa = item('v6_living_0_');
  const tv: FurnitureItem = { ...sofa, id: 'tv', item_type: 'tv', grid_y: sofa.grid_y - 3 };
  assert.ok(spotsFor('watch', [sofa, tv]).every((spot) => spot.face === 'down'));
  const backSofa = { ...sofa, id: 'copy', spriteKey: 'storage_sofa_pink_back' };
  assert.equal(seatFacing(backSofa), 'up');
  assert.equal(seatFacing({ ...backSofa, rotation: 90 }), 'right');
  assert.equal(seatFacing({ ...backSofa, rotation: 90, flipX: true }), 'left');
});

test('eight-view sprites select the closest direction, including wraparound', () => {
  for (let index = 0; index < 8; index++) {
    assert.equal(eightViewIndex(index * 45), index);
    assert.equal(eightViewIndex(index * 45 + 360), index);
    assert.equal(eightViewIndex(index * 45 - 360), index);
  }
  assert.equal(eightViewIndex(22.49), 0);
  assert.equal(eightViewIndex(22.5), 1);
  assert.equal(eightViewIndex(359), 0);
  assert.equal(eightViewIndex(-45), 7);
});

test('seated views follow the existing directional artwork and its flip', () => {
  const sofa = item('v6_living_0_');
  assert.equal(seatFacingAngle({ ...sofa, rotation: 45 }), 90);
  assert.equal(seatFacingAngle({ ...sofa, rotation: 45, flipX: true }), 270);
  assert.equal(seatFacingAngle({ ...sofa, rotation: 135 }), 180);
  assert.equal(seatFacingAngle({ ...sofa, rotation: 225 }), 270);
  assert.equal(seatFacingAngle({ ...sofa, rotation: 22.5 }), 337.5);
  const swing = item('v6_living_16_deck_swing');
  assert.equal(seatFacingAngle({ ...swing, rotation: 45 }), 315);
});

test('rotated swing keeps two separate seats and rotated toilet approaches from the front', () => {
  const swing = { ...item('v6_living_16_deck_swing'), rotation: 90 };
  const spots = spotsFor('sit', [swing]);
  assert.equal(spots.length, 2);
  assert.equal(new Set(spots.map((spot) => spot.y)).size, 2);
  assert.equal(new Set(spots.map((spot) => spot.id)).size, 2);
  const toilet = { ...item('v6_bathroom_1_'), rotation: 90 };
  const [spot] = spotsFor('toilet', [toilet]);
  assert.equal(spot.x, toilet.grid_x - 0.35);
  assert.equal(spot.y, toilet.grid_y);
  assert.ok(spot.approach.every((p) => p.x < toilet.grid_x));
});

test('swing seats are close together on its cushion and remain individually reservable', () => {
  const swing = item('v6_living_16_deck_swing');
  const spots = spotsFor('sit', DEFAULT_FURNITURE).filter((spot) => spot.item.id === swing.id);
  assert.equal(spots.length, 2);
  assert.ok(spots.every((spot) => spot.approach.some((p) => p.y === 16 && p.x >= 29 && p.x <= 31)));
  const art = { x: 200, y: 100, width: 106, height: 86, angle: 0, flipX: false, directional: false };
  const left = seatSurfacePosition(swing, art, 0, 2, 'down');
  const right = seatSurfacePosition(swing, art, 1, 2, 'down');
  assert.ok(right.x > left.x && right.x - left.x < 25);
  assert.equal(left.y, right.y);
  const choice = pickSpot(spots, { x: 30, y: 16 }, 'living', DEFAULT_FURNITURE, [{ spot: spots[0].id }]);
  assert.notEqual(typeof choice, 'string');
  if (typeof choice !== 'string') assert.equal(choice.spot.id, spots[1].id);
});

test('sit chooses a nearby available deck seat instead of a distant sofa', () => {
  const spots = spotsFor('sit', DEFAULT_FURNITURE);
  const swing = item('v6_living_16_deck_swing');
  const swingSpots = spots.filter((spot) => spot.item.id === swing.id);
  const choose = (occupied: { spot: string }[]) => pickSpot(
    spots, { x: 30, y: 16 }, 'living', DEFAULT_FURNITURE, occupied, selectionOptionsForAction('sit'),
  );
  const first = choose([]);
  assert.notEqual(typeof first, 'string');
  if (typeof first === 'string') return;
  assert.equal(first.spot.item.id, swing.id);
  const second = choose([{ spot: first.spot.id }]);
  assert.notEqual(typeof second, 'string');
  if (typeof second !== 'string') assert.equal(second.spot.id, swingSpots.find((spot) => spot.id !== first.spot.id)?.id);
  const fallback = choose(swingSpots.map((spot) => ({ spot: spot.id })));
  assert.notEqual(typeof fallback, 'string');
  if (typeof fallback !== 'string') assert.notEqual(fallback.spot.item.id, swing.id);
});

test('deck seats and their duplicates support click-to-sit without capturing other furniture', () => {
  for (const id of ['v6_living_16_deck_swing', 'v6_living_13_deck']) {
    const original = item(id);
    const copy = { ...original, id: `${id}_copy`, spriteKey: id };
    assert.ok(isDeckSeat(original));
    assert.ok(isDeckSeat(copy));
    assert.ok(!isDeckSeat({ ...original, spriteKey: 'v6_living_0_' }));
    for (const seat of [original, copy]) {
      const furniture = DEFAULT_FURNITURE.map((f) => f.id === id ? seat : f);
      const spots = spotsFor('sit', furniture).filter((spot) => spot.item.id === seat.id);
      assert.equal(spots.length, 2);
      const choice = pickSpot(spots, { x: 22, y: 18 }, 'living', furniture, [{ spot: spots[0].id }]);
      assert.notEqual(typeof choice, 'string');
      if (typeof choice !== 'string') assert.equal(choice.spot.id, spots[1].id);
      assert.equal(pickSpot(spots, { x: 22, y: 18 }, 'living', furniture,
        spots.map((spot) => ({ spot: spot.id }))), 'taken');
    }
  }
  assert.ok(!isDeckSeat(item('v6_living_0_')));
});

test('a swing placed or swapped from storage has the original two-seat geometry', () => {
  const entry = STORAGE_CATALOG.find((e) => e.id === 'storage_deck_swing');
  assert.ok(entry);
  const original = item('v6_living_16_deck_swing');
  const stored: FurnitureItem = {
    ...original, id: 'placed-swing', spriteKey: entry.id, item_type: entry.item_type, w: entry.w, h: entry.h,
  };
  const originalSpec = getCustomSpriteSpec(original);
  const storedSpec = getCustomSpriteSpec(stored);
  assert.ok(originalSpec && storedSpec);
  assert.deepEqual(
    [storedSpec.key, storedSpec.src, storedSpec.drawW, storedSpec.drawH, storedSpec.offsetX, storedSpec.offsetY],
    [originalSpec.key, originalSpec.src, originalSpec.drawW, originalSpec.drawH, originalSpec.offsetX, originalSpec.offsetY],
  );
  assert.deepEqual(furnitureGeometry(stored).footprint, furnitureGeometry(original).footprint);
  assert.ok(isDeckSeat(stored));

  const art = { x: 200, y: 100, width: 98.6, height: 86, angle: 0, flipX: false, directional: false };
  for (const rotation of [0, 90, 180, 270]) {
    const swing = { ...stored, rotation };
    const spots = spotsFor('sit', [swing]);
    assert.equal(spots.length, 2);
    assert.notEqual(spots[0].id, spots[1].id);
    const choice = pickSpot(spots, { x: 30, y: 17 }, 'living', [swing], [{ spot: spots[0].id }]);
    assert.notEqual(typeof choice, 'string');
    if (typeof choice !== 'string') assert.equal(choice.spot.id, spots[1].id);
    assert.equal(pickSpot(spots, { x: 30, y: 17 }, 'living', [swing],
      spots.map((spot) => ({ spot: spot.id }))), 'taken');
    for (const slot of [0, 1]) {
      assert.deepEqual(
        seatSurfacePosition(swing, { ...art, angle: rotation }, slot, 2, spots[slot].face),
        seatSurfacePosition({ ...original, rotation }, { ...art, angle: rotation }, slot, 2, spots[slot].face),
      );
    }
  }
});

test('visual seats lie on the theater cushions and follow artwork transforms', () => {
  const sofa = item('v6_theater_2_back');
  const art = { x: 200, y: 100, width: 200, height: 100, angle: 0, flipX: false, directional: false };
  const left = seatSurfacePosition(sofa, art, 0, 3, 'down');
  const right = seatSurfacePosition(sofa, art, 2, 3, 'down');
  assert.ok(left.x > 150 && right.x < 292 && left.x < right.x);
  assert.ok(left.y > 75 && left.y < 114 && right.y === left.y);
  const mirrored = seatSurfacePosition(sofa, { ...art, flipX: true }, 0, 3, 'down');
  assert.equal(mirrored.x, 2 * art.x - left.x);
  assert.equal(mirrored.y, left.y);
  const rotated = seatSurfacePosition(sofa, { ...art, angle: 90 }, 0, 3, 'left');
  assert.ok(Math.abs(rotated.x - (art.x - (left.y - art.y))) < 1e-9);
  assert.ok(Math.abs(rotated.y - (art.y + (left.x - art.x))) < 1e-9);
});

test('single seats and side-view sofas use their artwork rather than grid coordinates', () => {
  const art = { x: 300, y: 400, width: 120, height: 80, angle: 0, flipX: false, directional: false };
  const toilet = item('v6_bathroom_1_');
  const bowl = seatSurfacePosition(toilet, art, 0, 1, 'down');
  assert.equal(bowl.x, 300);
  assert.ok(bowl.y > 400 && bowl.y < 415);
  const sofa = { ...item('v6_living_0_'), rotation: 90 };
  const sideArt = { ...art, directional: true };
  const first = seatSurfacePosition(sofa, sideArt, 0, 3, 'right');
  const last = seatSurfacePosition(sofa, sideArt, 2, 3, 'right');
  assert.equal(first.x, last.x);
  assert.ok(first.y < last.y);
});

test('rear sofa slots use the inferred cushion and mirror with the artwork', () => {
  const sofa = { ...item('v6_living_0_'), rotation: 180 };
  const art = { x: 200, y: 100, width: 120, height: 80, angle: 0, flipX: false, directional: true };
  assert.equal(furnitureSurfaceInferred(sofa, ['cushion']), true);
  const first = seatSurfacePosition(sofa, art, 0, 3, 'up');
  const last = seatSurfacePosition(sofa, art, 2, 3, 'up');
  assert.ok(first.x < last.x && first.y === last.y);
  const mirrored = seatSurfacePosition(sofa, { ...art, flipX: true }, 0, 3, 'up');
  assert.ok(Math.abs(mirrored.x - (2 * art.x - first.x)) < 1e-8);
  assert.equal(mirrored.y, first.y);
});

test('storage rear sofas also use an inferred cushion', () => {
  for (const spriteKey of ['storage_sofa_pink_back', 'storage_sofa_red_back']) {
    const sofa = { ...item('v6_living_0_'), spriteKey };
    const art = { x: 200, y: 100, width: 120, height: 80, angle: 0, flipX: false, directional: false };
    assert.equal(furnitureSurfaceInferred(sofa, ['cushion']), true);
    const first = seatSurfacePosition(sofa, art, 0, 3, 'up');
    const last = seatSurfacePosition(sofa, art, 2, 3, 'up');
    assert.ok(first.x < last.x && first.y === last.y);
  }
});

test('dimension-aware seat and bath placement scales with furniture size and tucks toward backrests', () => {
  const sofa = item('v6_living_0_');
  const normalArt = { x: 200, y: 100, width: 120, height: 67, angle: 0, flipX: false, directional: false };
  const shrunkenArt = { x: 200, y: 100, width: 60, height: 34, angle: 0, flipX: false, directional: false };
  const normalPlace = seatPlacementForFurniture(sofa, normalArt, 0, 3, 'down');
  const shrunkenPlace = seatPlacementForFurniture({ ...sofa, scale: 0.5 }, shrunkenArt, 0, 3, 'down');
  assert.ok(shrunkenPlace.scale < normalPlace.scale);
  assert.ok(shrunkenPlace.bodyOffsetY < normalPlace.bodyOffsetY);

  const sideSofa = { ...sofa, rotation: 90 };
  const sideArt = { x: 200, y: 100, width: 68, height: 90, angle: 0, flipX: false, directional: true };
  const rawRight = seatSurfacePosition(sideSofa, sideArt, 0, 2, 'right');
  const rightSeat = seatPlacementForFurniture(sideSofa, sideArt, 0, 2, 'right');
  const rawLeft = seatSurfacePosition({ ...sideSofa, rotation: 270 }, sideArt, 0, 2, 'left');
  const leftSeat = seatPlacementForFurniture({ ...sideSofa, rotation: 270 }, sideArt, 0, 2, 'left');
  assert.ok(rightSeat.x < rawRight.x && leftSeat.x > rawLeft.x);

  const tub = item('v6_bathroom_0_');
  const tubArt = { x: 300, y: 200, width: 104, height: 73, angle: 0, flipX: false, directional: false };
  const bathePlace = bathPlacementForFurniture(tub, tubArt, 'bathe');
  const showerPlace = bathPlacementForFurniture(tub, tubArt, 'shower');
  assert.ok(bathePlace.bodyOffsetY > showerPlace.bodyOffsetY);
  assert.ok(showerPlace.y > bathePlace.y);
});
