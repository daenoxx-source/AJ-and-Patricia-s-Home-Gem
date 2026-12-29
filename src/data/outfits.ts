/** Layered modular wardrobe definitions + sprite-backed assets in public/avatars/outfits/<man|woman>/ */
import type { AvatarWardrobe } from '../types/game';

export type Wearer = 'man' | 'woman';
export type Outfit = AvatarWardrobe;

export const SPRITE_TOPS: Record<Wearer, readonly string[]> = {
  man: ['white_tee', 'navy_polo', 'olive_jacket', 'red_sweater', 'striped_shirt', 'couple_pajamas'],
  woman: ['white_tee', 'pink_blouse', 'rust_sweater', 'mustard_sweater', 'striped_top', 'couple_pajamas'],
};

export const SPRITE_BOTTOMS: Record<Wearer, readonly string[]> = {
  man: ['blue_jeans', 'black_jeans', 'beige_chinos', 'grey_joggers', 'khaki_shorts', 'couple_pajamas'],
  woman: ['blue_jeans', 'navy_pants', 'denim_shorts', 'black_skirt', 'plum_skirt', 'couple_pajamas'],
};

export const PAJAMAS: Outfit = { top: 'couple_pajamas', bottom: 'couple_pajamas', fullOutfit: 'couple_pajamas' };

export const DEFAULT_WARDROBE: Record<Wearer, Outfit> = {
  man: { top: 'white_tee', bottom: 'blue_jeans', hat: 'none', accessory: 'none' },
  woman: { top: 'pink_blouse', bottom: 'blue_jeans', hat: 'none', accessory: 'none' },
};

export const FULL_OUTFIT_PRESETS: Record<Wearer, Record<string, { top: string; bottom: string; hat?: string; accessory?: string }>> = {
  man: {
    sunday_casual: { top: 'oversized_tee', bottom: 'breeze_shorts', hat: 'baseball_cap', accessory: 'sunglasses' },
    cozy_homewear: { top: 'cozy_hoodie', bottom: 'grey_joggers', hat: 'none', accessory: 'round_glasses' },
    date_night: { top: 'knit_cardigan', bottom: 'tailored_trousers', hat: 'beret', accessory: 'none' },
    autumn_layers: { top: 'denim_jacket', bottom: 'cargo_pants', hat: 'knit_beanie', accessory: 'none' },
    couple_pajamas: { top: 'couple_pajamas', bottom: 'couple_pajamas', hat: 'none', accessory: 'none' },
  },
  woman: {
    sunday_casual: { top: 'sunset_linen', bottom: 'breeze_shorts', hat: 'straw_sunhat', accessory: 'sunglasses' },
    cozy_homewear: { top: 'cozy_hoodie', bottom: 'pleated_skirt', hat: 'none', accessory: 'blush_bow' },
    date_night: { top: 'knit_cardigan', bottom: 'tailored_trousers', hat: 'beret', accessory: 'round_glasses' },
    autumn_layers: { top: 'denim_jacket', bottom: 'cargo_pants', hat: 'knit_beanie', accessory: 'none' },
    couple_pajamas: { top: 'couple_pajamas', bottom: 'couple_pajamas', hat: 'none', accessory: 'none' },
  },
};

export const WARDROBE: Record<
  Wearer,
  {
    tops: string[];
    bottoms: string[];
    fullOutfits: string[];
    hats: string[];
    accessories: string[];
  }
> = {
  man: {
    tops: [
      'white_tee',
      'navy_polo',
      'olive_jacket',
      'red_sweater',
      'striped_shirt',
      'oversized_tee',
      'cozy_hoodie',
      'knit_cardigan',
      'denim_jacket',
      'sunset_linen',
      'couple_pajamas',
    ],
    bottoms: [
      'blue_jeans',
      'black_jeans',
      'beige_chinos',
      'grey_joggers',
      'khaki_shorts',
      'breeze_shorts',
      'tailored_trousers',
      'cargo_pants',
      'pleated_skirt',
      'couple_pajamas',
    ],
    fullOutfits: ['sunday_casual', 'cozy_homewear', 'date_night', 'autumn_layers', 'couple_pajamas'],
    hats: ['none', 'straw_sunhat', 'baseball_cap', 'knit_beanie', 'beret'],
    accessories: ['none', 'round_glasses', 'sunglasses', 'blush_bow'],
  },
  woman: {
    tops: [
      'white_tee',
      'pink_blouse',
      'rust_sweater',
      'mustard_sweater',
      'striped_top',
      'oversized_tee',
      'cozy_hoodie',
      'knit_cardigan',
      'denim_jacket',
      'sunset_linen',
      'couple_pajamas',
    ],
    bottoms: [
      'blue_jeans',
      'navy_pants',
      'denim_shorts',
      'black_skirt',
      'plum_skirt',
      'pleated_skirt',
      'breeze_shorts',
      'tailored_trousers',
      'cargo_pants',
      'couple_pajamas',
    ],
    fullOutfits: ['sunday_casual', 'cozy_homewear', 'date_night', 'autumn_layers', 'couple_pajamas'],
    hats: ['none', 'straw_sunhat', 'baseball_cap', 'knit_beanie', 'beret'],
    accessories: ['none', 'round_glasses', 'sunglasses', 'blush_bow'],
  },
};

export const isSpriteAssetTop = (who: Wearer, id: string) => SPRITE_TOPS[who].includes(id);
export const isSpriteAssetBottom = (who: Wearer, id: string) => SPRITE_BOTTOMS[who].includes(id);

export function resolveOutfit(who: Wearer, outfit?: Outfit): Required<Outfit> {
  const base = DEFAULT_WARDROBE[who];
  if (!outfit) {
    return {
      top: base.top,
      bottom: base.bottom,
      fullOutfit: '',
      hat: base.hat ?? 'none',
      accessory: base.accessory ?? 'none',
    };
  }
  const preset = outfit.fullOutfit ? FULL_OUTFIT_PRESETS[who][outfit.fullOutfit] : undefined;
  return {
    top: outfit.top || preset?.top || base.top,
    bottom: outfit.bottom || preset?.bottom || base.bottom,
    fullOutfit: outfit.fullOutfit ?? '',
    hat: outfit.hat ?? preset?.hat ?? 'none',
    accessory: outfit.accessory ?? preset?.accessory ?? 'none',
  };
}

/** Returns PNG sprite paths for the parts that have raster artwork in public/avatars/outfits/. */
export const outfitLayers = (who: Wearer, outfit: Outfit, frame: string): string[] => {
  const resolved = resolveOutfit(who, outfit);
  const parts = ['base'];
  if (isSpriteAssetBottom(who, resolved.bottom)) parts.push(`bottoms/${resolved.bottom}`);
  if (isSpriteAssetTop(who, resolved.top)) parts.push(`tops/${resolved.top}`);
  return parts.map((part) => `/avatars/outfits/${who}/${part}/${frame}.png`);
};

export const outfitLabel = (id: string) =>
  id === 'none' ? 'None' : id.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
