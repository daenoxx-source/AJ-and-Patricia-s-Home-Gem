import type Phaser from 'phaser';
import { Outfit, outfitLayers, Wearer } from '../data/outfits';
import { drawGlasses } from './glasses';

/** The clothes art has front and back views only, so sideways uses the front. */
export const outfitFrame = (up: boolean, walking: boolean, step: number) =>
  `${up ? 'back' : 'front'}_${!walking ? '2_idle' : step === 2 ? '3_step_right' : '1_step_left'}`;

const images = new Map<string, Promise<HTMLImageElement>>();
const load = (src: string) => {
  let image = images.get(src);
  if (!image) {
    image = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { images.delete(src); reject(new Error(`Missing ${src}`)); };
      img.src = src;
    });
    images.set(src, image);
  }
  return image;
};

const keyFor = (who: Wearer, outfit: Outfit, frame: string, seated: boolean, glasses: boolean) =>
  `outfit_${who}_${outfit.top}_${outfit.bottom}_${frame}${seated ? '_seated' : ''}${glasses ? '_glasses' : ''}`;

/** Returns the texture key if ready. Otherwise starts loading it and calls onReady later. */
export function outfitTexture(
  scene: Phaser.Scene, who: Wearer, outfit: Outfit, frame: string, seated: boolean, glasses: boolean, onReady: () => void,
): string | undefined {
  const key = keyFor(who, outfit, frame, seated, glasses);
  if (scene.textures.exists(key)) return key;
  Promise.all(outfitLayers(who, outfit, frame).map(load)).then((layers) => {
    if (!scene.sys?.textures || scene.textures.exists(key)) return onReady();
    // 93x151 matches the size of the original character frames.
    // Seated poses drop the lower legs.
    const height = seated ? 122 : 151;
    const texture = scene.textures.createCanvas(key, 93, height);
    if (!texture) return;
    for (const layer of layers) texture.getContext().drawImage(layer, 0, 0, 93, 151);
    if (glasses) drawGlasses(texture.getContext(), frame.startsWith('back') ? 'back' : 'front', 46.5, who === 'man' ? 45 : 38);
    texture.refresh();
    onReady();
  }).catch((error) => console.warn('Outfit could not be loaded', error));
  return undefined;
}
