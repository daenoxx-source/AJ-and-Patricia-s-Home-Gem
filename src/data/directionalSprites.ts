/**
 * 4-way directional furniture sprite sets (front / back / right / left).
 * Generated from the existing game sprites so outlines, shading, and colors match identically.
 */

export type FacingDir = 'front' | 'right' | 'back' | 'left';

export interface DirectionalSpriteSet {
  key: string;
  views: Record<FacingDir, { texKey: string; src: string }>;
}

function makeSet(name: string): DirectionalSpriteSet {
  return {
    key: name,
    views: {
      front: { texKey: `dir_${name}_front`, src: `furniture/directional/${name}_front.png` },
      right: { texKey: `dir_${name}_right`, src: `furniture/directional/${name}_right.png` },
      back: { texKey: `dir_${name}_back`, src: `furniture/directional/${name}_back.png` },
      left: { texKey: `dir_${name}_left`, src: `furniture/directional/${name}_left.png` },
    },
  };
}

export const DIRECTIONAL_SETS: Record<string, DirectionalSpriteSet> = {
  sofa_red: makeSet('sofa_red'),
  sofa_pink: makeSet('sofa_pink'),
  armchair_leather: makeSet('armchair_leather'),
  chair: makeSet('chair'),
  armchair: makeSet('armchair'),
  bed: makeSet('bed'),
  wardrobe: makeSet('wardrobe'),
  telescope: makeSet('telescope'),
};

/** Flat list for Phaser preloading */
export const ALL_DIRECTIONAL_TEXTURES: { texKey: string; src: string }[] = Object.values(
  DIRECTIONAL_SETS
).flatMap((set) => Object.values(set.views));

/** Map custom/storage sprite keys to a directional 4-way set when available */
const KEY_TO_SET: Record<string, string> = {
  // Storage sprites
  storage_sofa_red: 'sofa_red',
  storage_sofa_red_back: 'sofa_red',
  storage_sofa_pink: 'sofa_pink',
  storage_sofa_pink_back: 'sofa_pink',
  storage_armchair_leather: 'armchair_leather',
  storage_chair: 'chair',
  storage_armchair: 'armchair',
  storage_bed: 'bed',
  storage_wardrobe: 'wardrobe',
  storage_telescope: 'telescope',
  // Room custom sprites
  furn_theater_sectional_sofa: 'sofa_red',
  furn_living_sofa: 'sofa_pink',
  furn_living_single_sofa: 'armchair',
  furn_library_armchair: 'armchair_leather',
  furn_kitchen_dining_chair_left: 'chair',
  furn_kitchen_dining_chair_right: 'chair',
  furn_bedroom_bed: 'bed',
  furn_bedroom_wardrobe: 'wardrobe',
};

/** Convert a rotation angle in degrees (0–360) to nearest 4-way facing */
export function rotationToFacing(rotation = 0): FacingDir {
  const norm = ((rotation % 360) + 360) % 360;
  if (norm >= 45 && norm < 135) return 'right';
  if (norm >= 135 && norm < 225) return 'back';
  if (norm >= 225 && norm < 315) return 'left';
  return 'front';
}

export const normalizeAngle = (angle: number): number => ((angle % 360) + 360) % 360;

/**
 * Returns the directional texture key to render for a furniture item when rotated
 * away from its default front view (or always for storage directional items).
 */
export function getDirectionalOverride(
  specKey: string,
  rotation = 0
): { texKey: string; facing: FacingDir } | undefined {
  const setName = KEY_TO_SET[specKey];
  if (!setName) return undefined;
  const set = DIRECTIONAL_SETS[setName];
  if (!set) return undefined;
  const norm = ((rotation % 360) + 360) % 360;
  // Keep original room sprite at 0° so default rooms look untouched until rotated!
  if (norm < 45 || norm >= 315) return undefined;
  const facing = rotationToFacing(norm);
  return { texKey: set.views[facing].texKey, facing };
}
