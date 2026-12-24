import { GRID_COLS, GRID_ROWS } from '../data/defaultHouse';

export interface GridPoint {
  x: number;
  y: number;
}

export function findPathAStar(
  start: GridPoint,
  goal: GridPoint,
  blocked: Set<string>
): GridPoint[] {
  const sx = Math.max(0, Math.min(GRID_COLS - 1, Math.round(start.x)));
  const sy = Math.max(0, Math.min(GRID_ROWS - 1, Math.round(start.y)));
  const gx = Math.max(0, Math.min(GRID_COLS - 1, Math.round(goal.x)));
  const gy = Math.max(0, Math.min(GRID_ROWS - 1, Math.round(goal.y)));

  const key = (x: number, y: number) => `${x},${y}`;
  if (sx === gx && sy === gy) return [];

  const open: { x: number; y: number; g: number; f: number; parent?: GridPoint & { parent?: unknown } }[] = [
    { x: sx, y: sy, g: 0, f: Math.abs(gx - sx) + Math.abs(gy - sy) },
  ];
  const closed = new Set<string>();
  const bestG = new Map<string, number>();
  bestG.set(key(sx, sy), 0);

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift()!;
    const ck = key(current.x, current.y);
    if (closed.has(ck)) continue;
    closed.add(ck);

    if (current.x === gx && current.y === gy) {
      const path: GridPoint[] = [];
      let node: typeof current | undefined = current;
      while (node && !(node.x === sx && node.y === sy)) {
        path.unshift({ x: node.x, y: node.y });
        node = node.parent as typeof current | undefined;
      }
      return path;
    }

    for (const [dx, dy] of dirs) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || ny < 0 || nx >= GRID_COLS || ny >= GRID_ROWS) continue;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      if (blocked.has(nk) && !(nx === gx && ny === gy)) continue;

      const ng = current.g + 1;
      if (ng < (bestG.get(nk) ?? Infinity)) {
        bestG.set(nk, ng);
        open.push({
          x: nx,
          y: ny,
          g: ng,
          f: ng + Math.abs(gx - nx) + Math.abs(gy - ny),
          parent: current,
        });
      }
    }
  }

  return [{ x: gx, y: gy }];
}
