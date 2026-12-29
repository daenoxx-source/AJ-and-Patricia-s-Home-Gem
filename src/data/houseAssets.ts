import { CUSTOM_FURNITURE_SPRITES, HOUSE_BG } from './customFurnitureSprites';
import { ALL_DIRECTIONAL_TEXTURES } from './directionalSprites';
import { STORAGE_FURNITURE_SPRITES } from './storageSprites';
import { webp } from '../utils/webp';

export { webp };

/** Core textures required before entering the house (small, fast initial load). */
export const coreHouseAssetUrls = () => [
  ...new Set([
    HOUSE_BG.src,
    'avatars/lucy-sprites.png',
    ...['aj', 'patricia'].flatMap((who) => ['standing', 'seated', 'walking'].map((pose) => `avatars/${who}-${pose}.png`)),
    'sprites.png',
  ].map(webp)),
];

/** Ordered list of house images so critical scene textures warm up before optional catalog sprites. */
export const houseAssetUrls = () => [
  ...new Set([
    ...coreHouseAssetUrls(),
    ...[...Object.values(CUSTOM_FURNITURE_SPRITES), ...ALL_DIRECTIONAL_TEXTURES, ...Object.values(STORAGE_FURNITURE_SPRITES)]
      .map((spec) => webp(spec.src)),
  ]),
];
