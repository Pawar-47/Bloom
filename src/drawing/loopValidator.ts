import { CellCoord, DewdropEntity, GridPoint, LoopValidationResult } from '../types/game';
import {
  edgeKey,
  getEnclosedCells,
  isOrthogonallyAdjacent,
  pointEquals,
} from './polygonGeometry';

export interface FlowerCellBinding {
  anchorKey: string;
  anchor: CellCoord;
  footprintCount: number;
  requiredGroupSize: number | null;
  unbloomed: boolean;
}

export interface BoardSnapshotForValidation {
  cols: number;
  rows: number;
  unbloomedFlowerKeys: Set<string>;
  allFlowerGroupSizes: Map<string, number | null>;
  /** Optional map from every occupied cell (including 2x2 giant buds) to its flower entity metadata */
  flowerCellBindings?: Map<string, FlowerCellBinding>;
  dewdropsByKey: Map<string, DewdropEntity>;
  obstacleKeys: Set<string>;
  remainingLoops: number;
  remainingVine: number;
  unlimitedResources?: boolean;
}

export function cellKey(col: number, row: number): string {
  return `${col},${row}`;
}

export function canAppendPoint(
  currentPoints: GridPoint[],
  nextPoint: GridPoint,
  cols: number,
  rows: number
): {
  allowed: boolean;
  closesLoop: boolean;
  reason?:
    | 'OUT_OF_BOUNDS'
    | 'NON_ADJACENT'
    | 'REPEATED_EDGE'
    | 'SELF_INTERSECTING'
    | 'TOO_SHORT_TO_CLOSE';
} {
  if (nextPoint.x < 0 || nextPoint.x > cols || nextPoint.y < 0 || nextPoint.y > rows) {
    return { allowed: false, closesLoop: false, reason: 'OUT_OF_BOUNDS' };
  }

  if (currentPoints.length === 0) {
    return { allowed: true, closesLoop: false };
  }

  const last = currentPoints[currentPoints.length - 1];
  if (pointEquals(last, nextPoint)) {
    return { allowed: false, closesLoop: false };
  }

  if (!isOrthogonallyAdjacent(last, nextPoint)) {
    return { allowed: false, closesLoop: false, reason: 'NON_ADJACENT' };
  }

  const candidateEdge = edgeKey(last, nextPoint);
  for (let i = 0; i < currentPoints.length - 1; i++) {
    if (edgeKey(currentPoints[i], currentPoints[i + 1]) === candidateEdge) {
      return { allowed: false, closesLoop: false, reason: 'REPEATED_EDGE' };
    }
  }

  if (pointEquals(nextPoint, currentPoints[0])) {
    if (currentPoints.length >= 4) {
      return { allowed: true, closesLoop: true };
    }
    return { allowed: false, closesLoop: false, reason: 'TOO_SHORT_TO_CLOSE' };
  }

  for (let i = 1; i < currentPoints.length; i++) {
    if (pointEquals(currentPoints[i], nextPoint)) {
      return { allowed: false, closesLoop: false, reason: 'SELF_INTERSECTING' };
    }
  }

  return { allowed: true, closesLoop: false };
}

export function validateClosedLoop(
  points: GridPoint[],
  snapshot: BoardSnapshotForValidation
): LoopValidationResult {
  const edgeCount = Math.max(0, points.length - 1);

  if (points.length < 5) {
    return {
      valid: false,
      reason: 'TOO_SHORT',
      message: 'A loop needs at least 4 vine segments.',
      edgeCount,
      enclosedCells: [],
      enclosedUnbloomedFlowers: [],
      enclosedAllFlowersCount: 0,
      enclosedObstacles: [],
      enclosedDewdrops: [],
      vineBonusGained: 0,
    };
  }

  if (!pointEquals(points[0], points[points.length - 1])) {
    return {
      valid: false,
      reason: 'NOT_CLOSED',
      message: 'Return to the starting dot to close the loop.',
      edgeCount,
      enclosedCells: [],
      enclosedUnbloomedFlowers: [],
      enclosedAllFlowersCount: 0,
      enclosedObstacles: [],
      enclosedDewdrops: [],
      vineBonusGained: 0,
    };
  }

  const usedEdges = new Set<string>();
  const visitedVertices = new Set<string>();
  visitedVertices.add(`${points[0].x},${points[0].y}`);

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (!isOrthogonallyAdjacent(a, b)) {
      return {
        valid: false,
        reason: 'NON_ADJACENT_STEP',
        message: 'Vines can only follow straight grid edges.',
        edgeCount,
        enclosedCells: [],
        enclosedUnbloomedFlowers: [],
        enclosedAllFlowersCount: 0,
        enclosedObstacles: [],
        enclosedDewdrops: [],
        vineBonusGained: 0,
      };
    }

    const ek = edgeKey(a, b);
    if (usedEdges.has(ek)) {
      return {
        valid: false,
        reason: 'REPEATED_EDGE',
        message: 'Vines cannot trace over the same edge twice.',
        edgeCount,
        enclosedCells: [],
        enclosedUnbloomedFlowers: [],
        enclosedAllFlowersCount: 0,
        enclosedObstacles: [],
        enclosedDewdrops: [],
        vineBonusGained: 0,
      };
    }
    usedEdges.add(ek);

    const isFinalReturn = i === points.length - 2;
    const bKey = `${b.x},${b.y}`;
    if (!isFinalReturn) {
      if (visitedVertices.has(bKey)) {
        return {
          valid: false,
          reason: 'SELF_INTERSECTING',
          message: 'Vine loops cannot cross themselves.',
          edgeCount,
          enclosedCells: [],
          enclosedUnbloomedFlowers: [],
          enclosedAllFlowersCount: 0,
          enclosedObstacles: [],
          enclosedDewdrops: [],
          vineBonusGained: 0,
        };
      }
      visitedVertices.add(bKey);
    }
  }

  if (!snapshot.unlimitedResources && snapshot.remainingLoops < 1) {
    return {
      valid: false,
      reason: 'NO_LOOPS_REMAINING',
      message: 'No loops remaining.',
      edgeCount,
      enclosedCells: [],
      enclosedUnbloomedFlowers: [],
      enclosedAllFlowersCount: 0,
      enclosedObstacles: [],
      enclosedDewdrops: [],
      vineBonusGained: 0,
    };
  }

  if (!snapshot.unlimitedResources && edgeCount > snapshot.remainingVine) {
    return {
      valid: false,
      reason: 'EXCEEDS_VINE_BUDGET',
      message: `Needs ${edgeCount} vine, but only ${snapshot.remainingVine} left.`,
      edgeCount,
      enclosedCells: [],
      enclosedUnbloomedFlowers: [],
      enclosedAllFlowersCount: 0,
      enclosedObstacles: [],
      enclosedDewdrops: [],
      vineBonusGained: 0,
    };
  }

  const enclosedCells = getEnclosedCells(points, snapshot.cols, snapshot.rows);
  const enclosedObstacles: CellCoord[] = [];
  const enclosedDewdrops: DewdropEntity[] = [];

  // Track unique flower entities touched by this loop (handles 2x2 giant buds cleanly)
  const touchedFlowers = new Map<
    string,
    { binding: FlowerCellBinding; enclosedCount: number }
  >();

  for (const cell of enclosedCells) {
    const k = cellKey(cell.col, cell.row);
    if (snapshot.obstacleKeys.has(k)) {
      enclosedObstacles.push(cell);
    }

    const binding = snapshot.flowerCellBindings?.get(k);
    if (binding) {
      const prev = touchedFlowers.get(binding.anchorKey);
      if (prev) {
        prev.enclosedCount += 1;
      } else {
        touchedFlowers.set(binding.anchorKey, { binding, enclosedCount: 1 });
      }
    } else if (snapshot.allFlowerGroupSizes.has(k)) {
      const req = snapshot.allFlowerGroupSizes.get(k) ?? null;
      touchedFlowers.set(k, {
        binding: {
          anchorKey: k,
          anchor: cell,
          footprintCount: 1,
          requiredGroupSize: req,
          unbloomed: snapshot.unbloomedFlowerKeys.has(k),
        },
        enclosedCount: 1,
      });
    }

    const dew = snapshot.dewdropsByKey.get(k);
    if (dew && !dew.collected) {
      enclosedDewdrops.push(dew);
    }
  }

  // Verify no multi-cell Giant Flower is cut in half
  let partialGiantDetected = false;
  const fullFlowerEntries: FlowerCellBinding[] = [];
  for (const { binding, enclosedCount } of touchedFlowers.values()) {
    if (enclosedCount < binding.footprintCount) {
      partialGiantDetected = true;
    } else {
      fullFlowerEntries.push(binding);
    }
  }

  const enclosedUnbloomedFlowers = fullFlowerEntries
    .filter((b) => b.unbloomed)
    .map((b) => b.anchor);
  const totalFlowersInLoop = fullFlowerEntries.length;

  if (enclosedObstacles.length > 0) {
    return {
      valid: false,
      reason: 'ENCLOSES_OBSTACLE',
      message: 'Rocks cannot be enclosed inside a vine loop.',
      edgeCount,
      enclosedCells,
      enclosedUnbloomedFlowers,
      enclosedAllFlowersCount: totalFlowersInLoop,
      enclosedObstacles,
      enclosedDewdrops,
      vineBonusGained: 0,
    };
  }

  if (partialGiantDetected) {
    return {
      valid: false,
      reason: 'PARTIAL_LARGE_FLOWER',
      message: 'Enclose the entire 2×2 giant bud inside one vine loop.',
      edgeCount,
      enclosedCells,
      enclosedUnbloomedFlowers,
      enclosedAllFlowersCount: totalFlowersInLoop,
      enclosedObstacles,
      enclosedDewdrops,
      vineBonusGained: 0,
    };
  }

  if (enclosedUnbloomedFlowers.length === 0) {
    return {
      valid: false,
      reason: 'NO_NEW_FLOWERS',
      message: 'Enclose at least one unopened flower bud.',
      edgeCount,
      enclosedCells,
      enclosedUnbloomedFlowers,
      enclosedAllFlowersCount: totalFlowersInLoop,
      enclosedObstacles,
      enclosedDewdrops,
      vineBonusGained: 0,
    };
  }

  // Enforce Harmony Bud rule across unique enclosed flowers (giant flower = 1 flower)
  for (const entry of fullFlowerEntries) {
    if (!entry.unbloomed) continue;
    const req = entry.requiredGroupSize;
    if (req !== null && totalFlowersInLoop !== req) {
      return {
        valid: false,
        reason: 'HARMONY_MISMATCH',
        message:
          req === 1
            ? `Solitary bud (1) must be looped alone (found ${totalFlowersInLoop} flowers).`
            : `Harmony bud (${req}) needs ${req} flowers in its loop (found ${totalFlowersInLoop}).`,
        edgeCount,
        enclosedCells,
        enclosedUnbloomedFlowers,
        enclosedAllFlowersCount: totalFlowersInLoop,
        enclosedObstacles,
        enclosedDewdrops,
        vineBonusGained: 0,
      };
    }
  }

  const vineBonusGained = enclosedDewdrops.reduce((sum, d) => sum + d.vineBonus, 0);

  return {
    valid: true,
    edgeCount,
    enclosedCells,
    enclosedUnbloomedFlowers,
    enclosedAllFlowersCount: totalFlowersInLoop,
    enclosedObstacles,
    enclosedDewdrops,
    vineBonusGained,
  };
}
