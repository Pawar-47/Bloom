import { CellCoord, GridPoint } from '../types/game';

/**
 * Pure geometric utilities for orthogonal grid loops and cell-center enclosure.
 */
export function pointEquals(a: GridPoint, b: GridPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

export function isOrthogonallyAdjacent(a: GridPoint, b: GridPoint): boolean {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return dx + dy === 1;
}

export function edgeKey(a: GridPoint, b: GridPoint): string {
  if (a.x < b.x || (a.x === b.x && a.y < b.y)) {
    return `${a.x},${a.y}-${b.x},${b.y}`;
  }
  return `${b.x},${b.y}-${a.x},${a.y}`;
}

export function isPointInPolygon(px: number, py: number, polygon: GridPoint[]): boolean {
  if (polygon.length < 4) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

export function getEnclosedCells(
  closedLoopPoints: GridPoint[],
  cols: number,
  rows: number
): CellCoord[] {
  if (closedLoopPoints.length < 5) return [];
  const polygon = closedLoopPoints.slice(0, -1);
  const enclosed: CellCoord[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cx = col + 0.5;
      const cy = row + 0.5;
      if (isPointInPolygon(cx, cy, polygon)) {
        enclosed.push({ col, row });
      }
    }
  }
  return enclosed;
}
