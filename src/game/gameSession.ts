import {
  CellCoord,
  CompletedVineLoop,
  DewdropEntity,
  FlowerEntity,
  FlowerVariety,
  GridPoint,
  LevelData,
  LoopValidationResult,
  ObstacleEntity,
} from '../types/game';
import { cellKey, FlowerCellBinding, validateClosedLoop } from '../drawing/loopValidator';

const FLOWER_PALETTE: Array<{ variety: FlowerVariety; petal: string; center: string }> = [
  { variety: 'anemone', petal: '#E8738E', center: '#3A2838' },
  { variety: 'buttercup', petal: '#F2B93B', center: '#A86214' },
  { variety: 'lavender', petal: '#9C7CD8', center: '#F6E27F' },
  { variety: 'tulip', petal: '#EC6E5B', center: '#FBE178' },
  { variety: 'daisy', petal: '#5C9BE6', center: '#F5C443' },
];

const GIANT_PALETTE: Array<{ variety: FlowerVariety; petal: string; center: string }> = [
  { variety: 'peony', petal: '#E56D8D', center: '#F4C94E' },
  { variety: 'sunflower', petal: '#F0AE30', center: '#5A3B22' },
  { variety: 'lotus', petal: '#9D73DA', center: '#F8DF6C' },
];

export interface MoveUndoSnapshot {
  completedLoops: CompletedVineLoop[];
  bloomedKeys: string[];
  collectedDewdropKeys: string[];
  remainingLoops: number;
  remainingVine: number;
}

export interface GameSession {
  level: LevelData;
  flowers: FlowerEntity[];
  dewdrops: DewdropEntity[];
  obstacles: ObstacleEntity[];
  completedLoops: CompletedVineLoop[];
  remainingLoops: number;
  remainingVine: number;
  undoStack: MoveUndoSnapshot[];
  status: 'PLAYING' | 'VICTORY' | 'FAILURE';
  starsEarned: number;
}

export function createSession(level: LevelData): GameSession {
  const flowers: FlowerEntity[] = level.flowers.map((spec, idx) => {
    const spanCols = spec.spanCols ?? 1;
    const spanRows = spec.spanRows ?? 1;
    const isGiant = spanCols > 1 || spanRows > 1;
    const style = isGiant
      ? GIANT_PALETTE[(level.id + idx) % GIANT_PALETTE.length]
      : FLOWER_PALETTE[(level.id * 3 + idx) % FLOWER_PALETTE.length];

    return {
      col: spec.col,
      row: spec.row,
      spanCols,
      spanRows,
      variety: style.variety,
      petalColor: style.petal,
      centerColor: style.center,
      requiredGroupSize: spec.requiredGroupSize ?? null,
      state: 'BUD',
      bloomProgress: 0,
    };
  });

  const dewdrops: DewdropEntity[] = level.dewdrops.map((d) => ({
    col: d.col,
    row: d.row,
    vineBonus: d.vineBonus,
    collected: false,
  }));

  const obstacles: ObstacleEntity[] = level.obstacles.map((coord, idx) => ({
    col: coord.col,
    row: coord.row,
    kind: 'ROCK',
    variant: (level.id + idx) % 3,
  }));

  return {
    level,
    flowers,
    dewdrops,
    obstacles,
    completedLoops: [],
    remainingLoops: level.maxLoops,
    remainingVine: level.vineBudget,
    undoStack: [],
    status: 'PLAYING',
    starsEarned: 0,
  };
}

export function countBloomed(session: GameSession): number {
  return session.flowers.filter((f) => f.state !== 'BUD').length;
}

export function getMeadowCoverage(session: GameSession): {
  coveredCells: number;
  totalNonRockCells: number;
} {
  const covered = new Set<string>();
  for (const loop of session.completedLoops) {
    for (const c of loop.enclosedCells) {
      covered.add(cellKey(c.col, c.row));
    }
  }
  const totalNonRockCells = session.level.cols * session.level.rows - session.obstacles.length;
  return {
    coveredCells: covered.size,
    totalNonRockCells,
  };
}

export function computeStars(
  level: LevelData,
  loopsRemaining: number,
  vineRemaining: number
): number {
  if (level.isZen) return 3;
  if (
    loopsRemaining >= level.threeStarMinLoopsRemaining &&
    vineRemaining >= level.threeStarMinVineRemaining
  ) {
    return 3;
  }
  if (vineRemaining >= 1 || loopsRemaining >= 1) {
    return 2;
  }
  return 1;
}

export function buildFlowerBindings(flowers: FlowerEntity[]): Map<string, FlowerCellBinding> {
  const bindings = new Map<string, FlowerCellBinding>();
  for (const f of flowers) {
    const anchorKey = cellKey(f.col, f.row);
    const footprintCount = f.spanCols * f.spanRows;
    const unbloomed = f.state === 'BUD';
    for (let dc = 0; dc < f.spanCols; dc++) {
      for (let dr = 0; dr < f.spanRows; dr++) {
        bindings.set(cellKey(f.col + dc, f.row + dr), {
          anchorKey,
          anchor: { col: f.col, row: f.row },
          footprintCount,
          requiredGroupSize: f.requiredGroupSize,
          unbloomed,
        });
      }
    }
  }
  return bindings;
}

export function submitLoop(
  session: GameSession,
  points: GridPoint[]
): {
  session: GameSession;
  validation: LoopValidationResult;
  newlyBloomed: CellCoord[];
  vineBonusGained: number;
} {
  const unbloomedFlowerKeys = new Set(
    session.flowers
      .filter((f) => f.state === 'BUD')
      .map((f) => cellKey(f.col, f.row))
  );
  const allFlowerGroupSizes = new Map<string, number | null>(
    session.flowers.map((f) => [cellKey(f.col, f.row), f.requiredGroupSize])
  );
  const flowerCellBindings = buildFlowerBindings(session.flowers);
  const dewdropsByKey = new Map<string, DewdropEntity>(
    session.dewdrops.map((d) => [cellKey(d.col, d.row), d])
  );
  const obstacleKeys = new Set(
    session.obstacles.map((o) => cellKey(o.col, o.row))
  );

  const validation = validateClosedLoop(points, {
    cols: session.level.cols,
    rows: session.level.rows,
    unbloomedFlowerKeys,
    allFlowerGroupSizes,
    flowerCellBindings,
    dewdropsByKey,
    obstacleKeys,
    remainingLoops: session.remainingLoops,
    remainingVine: session.remainingVine,
    unlimitedResources: session.level.isZen,
  });

  if (!validation.valid) {
    return { session, validation, newlyBloomed: [], vineBonusGained: 0 };
  }

  const prevSnapshot: MoveUndoSnapshot = {
    completedLoops: session.completedLoops.map((l) => ({
      ...l,
      points: [...l.points],
      enclosedCells: [...l.enclosedCells],
      bloomedFlowerCoords: [...l.bloomedFlowerCoords],
      collectedDewdropCoords: [...l.collectedDewdropCoords],
    })),
    bloomedKeys: session.flowers
      .filter((f) => f.state !== 'BUD')
      .map((f) => cellKey(f.col, f.row)),
    collectedDewdropKeys: session.dewdrops
      .filter((d) => d.collected)
      .map((d) => cellKey(d.col, d.row)),
    remainingLoops: session.remainingLoops,
    remainingVine: session.remainingVine,
  };

  const newlyBloomedSet = new Set(
    validation.enclosedUnbloomedFlowers.map((c) => cellKey(c.col, c.row))
  );
  const collectedDewSet = new Set(
    validation.enclosedDewdrops.map((d) => cellKey(d.col, d.row))
  );

  const nextFlowers: FlowerEntity[] = session.flowers.map((f) => {
    if (newlyBloomedSet.has(cellKey(f.col, f.row))) {
      return {
        ...f,
        state: 'BLOOMING',
        bloomProgress: 0,
      };
    }
    return f;
  });

  const nextDewdrops: DewdropEntity[] = session.dewdrops.map((d) => {
    if (collectedDewSet.has(cellKey(d.col, d.row))) {
      return { ...d, collected: true };
    }
    return d;
  });

  const nextLoopsRemaining = session.level.isZen
    ? session.remainingLoops
    : session.remainingLoops - 1;
  const nextVineRemaining = session.level.isZen
    ? session.remainingVine
    : session.remainingVine - validation.edgeCount + validation.vineBonusGained;

  const newLoop: CompletedVineLoop = {
    points: [...points],
    edgeCount: validation.edgeCount,
    enclosedCells: validation.enclosedCells,
    bloomedFlowerCoords: validation.enclosedUnbloomedFlowers,
    collectedDewdropCoords: validation.enclosedDewdrops.map((d) => ({
      col: d.col,
      row: d.row,
    })),
    vineBonusGained: validation.vineBonusGained,
  };

  const nextCompletedLoops = [...session.completedLoops, newLoop];
  const bloomedCount = nextFlowers.filter((f) => f.state !== 'BUD').length;
  const allBloomed = bloomedCount >= session.level.requiredFlowerCount;

  let meadowCovered = true;
  if (session.level.mode === 'FULL_MEADOW') {
    const coveredSet = new Set<string>();
    for (const l of nextCompletedLoops) {
      for (const c of l.enclosedCells) {
        coveredSet.add(cellKey(c.col, c.row));
      }
    }
    const targetCells = session.level.cols * session.level.rows - session.obstacles.length;
    meadowCovered = coveredSet.size >= targetCells;
  }

  const outOfResources =
    !session.level.isZen && (nextLoopsRemaining <= 0 || nextVineRemaining < 4);

  let nextStatus: GameSession['status'] = 'PLAYING';
  let starsEarned = 0;

  if (allBloomed && meadowCovered) {
    nextStatus = 'VICTORY';
    starsEarned = computeStars(session.level, nextLoopsRemaining, nextVineRemaining);
  } else if (outOfResources) {
    nextStatus = 'FAILURE';
  }

  const nextSession: GameSession = {
    ...session,
    flowers: nextFlowers,
    dewdrops: nextDewdrops,
    completedLoops: nextCompletedLoops,
    remainingLoops: nextLoopsRemaining,
    remainingVine: nextVineRemaining,
    undoStack: [...session.undoStack, prevSnapshot],
    status: nextStatus,
    starsEarned,
  };

  return {
    session: nextSession,
    validation,
    newlyBloomed: validation.enclosedUnbloomedFlowers,
    vineBonusGained: validation.vineBonusGained,
  };
}

export function undoLastMove(session: GameSession): GameSession {
  if (session.undoStack.length === 0) return session;
  const prev = session.undoStack[session.undoStack.length - 1];
  const prevBloomedSet = new Set(prev.bloomedKeys);
  const prevDewSet = new Set(prev.collectedDewdropKeys);

  return {
    ...session,
    flowers: session.flowers.map((f) => {
      const wasBloomed = prevBloomedSet.has(cellKey(f.col, f.row));
      return {
        ...f,
        state: wasBloomed ? 'BLOOMED' : 'BUD',
        bloomProgress: wasBloomed ? 1 : 0,
      };
    }),
    dewdrops: session.dewdrops.map((d) => ({
      ...d,
      collected: prevDewSet.has(cellKey(d.col, d.row)),
    })),
    completedLoops: prev.completedLoops,
    remainingLoops: prev.remainingLoops,
    remainingVine: prev.remainingVine,
    undoStack: session.undoStack.slice(0, -1),
    status: 'PLAYING',
    starsEarned: 0,
  };
}
