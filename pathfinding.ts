export interface GridPoint {
  x: number;
  y: number;
}

interface Node extends GridPoint {
  g: number;
  h: number;
  f: number;
  parent: Node | null;
}

const DIRS: GridPoint[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

function key(p: GridPoint) {
  return `${p.x},${p.y}`;
}

function heuristic(a: GridPoint, b: GridPoint) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/**
 * A* on a 4-connected grid.
 * `isWalkable(x,y)` must return false for walls / furniture.
 */
export function findPathAStar(
  start: GridPoint,
  goal: GridPoint,
  isWalkable: (x: number, y: number) => boolean,
  maxNodes = 800
): GridPoint[] {
  if (start.x === goal.x && start.y === goal.y) return [];
  if (!isWalkable(goal.x, goal.y)) return [];

  const open: Node[] = [];
  const openMap = new Map<string, Node>();
  const closed = new Set<string>();

  const startNode: Node = {
    ...start,
    g: 0,
    h: heuristic(start, goal),
    f: 0,
    parent: null,
  };
  startNode.f = startNode.g + startNode.h;
  open.push(startNode);
  openMap.set(key(start), startNode);

  let expanded = 0;

  while (open.length > 0 && expanded < maxNodes) {
    expanded++;
    open.sort((a, b) => a.f - b.f);
    const current = open.shift()!;
    openMap.delete(key(current));
    const ck = key(current);
    if (closed.has(ck)) continue;
    closed.add(ck);

    if (current.x === goal.x && current.y === goal.y) {
      const path: GridPoint[] = [];
      let n: Node | null = current;
      while (n && !(n.x === start.x && n.y === start.y)) {
        path.push({ x: n.x, y: n.y });
        n = n.parent;
      }
      return path.reverse();
    }

    for (const d of DIRS) {
      const nx = current.x + d.x;
      const ny = current.y + d.y;
      if (!isWalkable(nx, ny)) continue;
      const nk = `${nx},${ny}`;
      if (closed.has(nk)) continue;
      const g = current.g + 1;
      const existing = openMap.get(nk);
      if (existing && g >= existing.g) continue;
      const h = heuristic({ x: nx, y: ny }, goal);
      const node: Node = { x: nx, y: ny, g, h, f: g + h, parent: current };
      open.push(node);
      openMap.set(nk, node);
    }
  }

  return [];
}
