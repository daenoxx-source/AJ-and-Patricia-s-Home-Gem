type Bounds = { x: number; y: number; width: number; height: number };

export function drawFireplaceEffect(
  g: { fillStyle(color: number): { fillRect(x: number, y: number, width: number, height: number): unknown } },
  hearth: Bounds,
  time: number,
) {
  const columns = 9;
  const columnWidth = hearth.width / columns;
  const bottom = hearth.y + hearth.height * 0.9;
  const t = Math.floor(time / 90);
  for (const [layer, color] of [0xc2381f, 0xf0822a, 0xffd84a].entries()) {
    const maxHeight = hearth.height * [0.7, 0.52, 0.32][layer];
    for (let i = layer * 2; i < columns - layer * 2; i++) {
      const taper = 1 - Math.abs(i - (columns - 1) / 2) / (columns - 1);
      const height = maxHeight * (0.45 + 0.55 * Math.abs(Math.sin(i * 2.3 + t * (0.7 + layer * 0.3)))) * taper;
      g.fillStyle(color).fillRect(hearth.x + i * columnWidth, bottom - height, columnWidth, height);
    }
  }
}
