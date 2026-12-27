type GlassesContext = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect'>;

export function drawGlasses(
  ctx: GlassesContext, view: 'front' | 'left' | 'right' | 'back', centerX: number, top: number,
) {
  if (view === 'back') return;
  const y = Math.round(top);
  ctx.fillStyle = '#241812';
  const lens = (x: number) => {
    ctx.fillRect(x, y, 13, 2);
    ctx.fillRect(x, y + 9, 13, 2);
    ctx.fillRect(x, y, 2, 11);
    ctx.fillRect(x + 11, y, 2, 11);
  };
  if (view === 'front') {
    const x = Math.round(centerX - 15.5);
    lens(x);
    ctx.fillRect(x + 13, y + 3, 5, 2);
    lens(x + 18);
  } else {
    const x = Math.round(centerX - 6.5);
    lens(x);
    ctx.fillRect(view === 'right' ? x - 5 : x + 13, y + 2, 5, 2);
  }
}
