/** The house loads lossless WebP copies of its PNGs. If you change a PNG, remake its .webp. */
export const webp = (src: string) => src.replace(/\.png$/, '.webp');
