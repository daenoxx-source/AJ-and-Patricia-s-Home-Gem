import { CUSTOM_FURNITURE_SPRITES, HOUSE_BG } from './customFurnitureSprites';
import { ALL_DIRECTIONAL_TEXTURES } from './directionalSprites';
import { STORAGE_FURNITURE_SPRITES } from './storageSprites';

/** The house loads lossless WebP copies of its PNGs. If you change a PNG, remake its .webp. */
export const webp = (src: string) => src.replace(/\.png$/, '.webp');

/** Every image the house needs, so the lobby can download them ahead of time. */
export const houseAssetUrls = () => [
  ...new Set([
    'sprites.png',
    'avatars/lucy-sprites.png',
    ...['aj', 'patricia'].flatMap((who) => ['standing', 'seated', 'walking'].map((pose) => `avatars/${who}-${pose}.png`)),
    HOUSE_BG.src,
    ...[...Object.values(CUSTOM_FURNITURE_SPRITES), ...Object.values(STORAGE_FURNITURE_SPRITES), ...ALL_DIRECTIONAL_TEXTURES]
      .map((spec) => spec.src),
  ].map(webp)),
];
