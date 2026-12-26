/** Layered clothes in public/avatars/outfits/<man|woman>/<tops|bottoms>/<id>/ */
export type Wearer = 'man' | 'woman';
export interface Outfit { top: string; bottom: string }

export const PAJAMAS: Outfit = { top: 'couple_pajamas', bottom: 'couple_pajamas' };

export const WARDROBE: Record<Wearer, { tops: string[]; bottoms: string[] }> = {
  man: {
    tops: ['white_tee', 'navy_polo', 'olive_jacket', 'red_sweater', 'striped_shirt', 'couple_pajamas'],
    bottoms: ['blue_jeans', 'black_jeans', 'beige_chinos', 'grey_joggers', 'khaki_shorts', 'couple_pajamas'],
  },
  woman: {
    tops: ['white_tee', 'pink_blouse', 'rust_sweater', 'mustard_sweater', 'striped_top', 'couple_pajamas'],
    bottoms: ['blue_jeans', 'navy_pants', 'denim_shorts', 'black_skirt', 'plum_skirt', 'couple_pajamas'],
  },
};

/** Base body first, then bottoms, then top. */
export const outfitLayers = (who: Wearer, outfit: Outfit, frame: string) =>
  ['base', `bottoms/${outfit.bottom}`, `tops/${outfit.top}`].map((part) => `/avatars/outfits/${who}/${part}/${frame}.png`);

export const outfitLabel = (id: string) => id.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
