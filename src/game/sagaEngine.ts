import {
  BoardCell,
  BloomEvent,
  FlowerType,
  GridCoord,
  LevelDefinition,
  LevelGoal,
  SpecialTileType,
} from '../types/game';

export interface SagaSession {
  level: LevelDefinition;
  board: BoardCell[][]; // [row][col]
  movesLeft: number;
  score: number;
  starsEarned: number;
  goals: LevelGoal[];
  activePath: GridCoord[];
  isLoop: boolean;
  enclosedCoords: GridCoord[];
  currentCombo: number;
  status: 'PLAYING' | 'VICTORY' | 'OUT_OF_MOVES';
  lastBloomEvent?: BloomEvent;
  isRefilling: boolean;
}

let nextCellId = 1;

export function getRandomFlower(available: FlowerType[]): FlowerType {
  // 3.5% chance of spontaneous Prismatic Wild
  if (Math.random() < 0.035) {
    return 'PRISMATIC';
  }
  const idx = Math.floor(Math.random() * available.length);
  return available[idx] ?? 'PEONY';
}

export function createSagaSession(level: LevelDefinition): SagaSession {
  const board: BoardCell[][] = [];

  const obstacleMap = new Map<string, { type: 'WEED' | 'POT' | 'STONE'; hp: number }>();
  if (level.initialObstacles) {
    for (const obs of level.initialObstacles) {
      const oType = (obs.type ?? obs.kind) as 'WEED' | 'POT' | 'STONE' | undefined;
      if (oType === 'WEED' || oType === 'POT' || oType === 'STONE') {
        const hp = obs.hp ?? (oType === 'POT' ? 2 : 1);
        obstacleMap.set(`${obs.col},${obs.row}`, { type: oType, hp });
      }
    }
  }

  const available = level.availableColors ?? level.availableSpecies ?? ['PEONY', 'SUNFLOWER'];

  for (let r = 0; r < level.rows; r++) {
    const row: BoardCell[] = [];
    for (let c = 0; c < level.cols; c++) {
      const obs = obstacleMap.get(`${c},${r}`);
      row.push({
        id: `cell_${nextCellId++}`,
        col: c,
        row: r,
        flowerType: obs?.type === 'STONE' ? 'PEONY' : getRandomFlower(available),
        special: 'NONE',
        obstacle: obs ? obs.type : 'NONE',
        obstacleHp: obs ? obs.hp : 0,
        scale: 1,
        offsetY: 0,
        wobble: (c + r) % 2 === 0 ? 0.05 : -0.05,
        isLoopEnclosed: false,
      });
    }
    board.push(row);
  }

  const initialGoals: LevelGoal[] = level.goals.map((g) => ({
    ...g,
    current: 0,
  }));

  return {
    level,
    board,
    movesLeft: level.moves ?? level.loopBudget ?? 18,
    score: 0,
    starsEarned: 0,
    goals: initialGoals,
    activePath: [],
    isLoop: false,
    enclosedCoords: [],
    currentCombo: 1,
    status: 'PLAYING',
    isRefilling: false,
  };
}

export function areAdjacent(a: GridCoord, b: GridCoord): boolean {
  const dc = Math.abs(a.col - b.col);
  const dr = Math.abs(a.row - b.row);
  return (dc <= 1 && dr <= 1) && !(dc === 0 && dr === 0);
}

export function getEffectivePathColor(board: BoardCell[][], path: GridCoord[]): FlowerType | null {
  for (const pt of path) {
    const flower = board[pt.row]?.[pt.col]?.flowerType;
    if (flower && flower !== 'PRISMATIC') {
      return flower;
    }
  }
  return path.length > 0 ? board[path[0].row]?.[path[0].col]?.flowerType ?? null : null;
}

export function isValidNextStep(
  board: BoardCell[][],
  path: GridCoord[],
  candidate: GridCoord,
  cols: number,
  rows: number
): { valid: boolean; isBacktrack: boolean; isClosingLoop: boolean } {
  if (candidate.col < 0 || candidate.col >= cols || candidate.row < 0 || candidate.row >= rows) {
    return { valid: false, isBacktrack: false, isClosingLoop: false };
  }

  const targetCell = board[candidate.row]?.[candidate.col];
  if (!targetCell || targetCell.obstacle === 'STONE') {
    return { valid: false, isBacktrack: false, isClosingLoop: false };
  }

  if (path.length === 0) {
    // Can start on any unblocked flower (even with weeds/pots if matching)
    return { valid: true, isBacktrack: false, isClosingLoop: false };
  }

  const lastPt = path[path.length - 1];
  if (!areAdjacent(lastPt, candidate)) {
    return { valid: false, isBacktrack: false, isClosingLoop: false };
  }

  // Check backtrack
  if (path.length >= 2) {
    const prevPt = path[path.length - 2];
    if (candidate.col === prevPt.col && candidate.row === prevPt.row) {
      return { valid: true, isBacktrack: true, isClosingLoop: false };
    }
  }

  // Check if candidate already exists in path (loop closure)
  const existingIdx = path.findIndex((p) => p.col === candidate.col && p.row === candidate.row);
  if (existingIdx !== -1) {
    // A loop is valid if path length >= 4 and candidate matches loop origin or earlier point
    if (path.length >= 4 && existingIdx === 0) {
      return { valid: true, isBacktrack: false, isClosingLoop: true };
    }
    return { valid: false, isBacktrack: false, isClosingLoop: false };
  }

  // Check color match
  const pathColor = getEffectivePathColor(board, path);
  const targetColor = targetCell.flowerType;

  if (targetColor === 'PRISMATIC' || pathColor === 'PRISMATIC' || !pathColor || targetColor === pathColor) {
    return { valid: true, isBacktrack: false, isClosingLoop: false };
  }

  return { valid: false, isBacktrack: false, isClosingLoop: false };
}

/**
 * Standard ray-casting point-in-polygon algorithm
 */
export function isPointInsidePolygon(point: { x: number; y: number }, polygon: { x: number; y: number }[]): boolean {
  let inside = false;
  const n = polygon.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect = yi > point.y !== yj > point.y && point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function findEnclosedCells(
  cols: number,
  rows: number,
  polygonPath: GridCoord[]
): GridCoord[] {
  if (polygonPath.length < 4) return [];

  // Convert grid points to polygon coordinates (using cell centers as vertices)
  const poly = polygonPath.map((p) => ({ x: p.col + 0.5, y: p.row + 0.5 }));
  const pathKeySet = new Set(polygonPath.map((p) => `${p.col},${p.row}`));
  const enclosed: GridCoord[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (pathKeySet.has(`${c},${r}`)) continue;
      const pt = { x: c + 0.5, y: r + 0.5 };
      if (isPointInsidePolygon(pt, poly)) {
        enclosed.push({ col: c, row: r });
      }
    }
  }

  return enclosed;
}

export function executeBloom(
  session: SagaSession,
  path: GridCoord[]
): { session: SagaSession; bloomEvent: BloomEvent | null } {
  if (path.length < 3) {
    return { session, bloomEvent: null };
  }

  const isLoop = session.isLoop && path.length >= 4;
  const enclosed = isLoop ? findEnclosedCells(session.level.cols, session.level.rows, path) : [];
  const effectiveColor = getEffectivePathColor(session.board, path) ?? 'PEONY';

  // Build target bloomed set
  const cellsToClear = new Set<string>();
  const loopPointKeys = new Set(path.map((p) => `${p.col},${p.row}`));

  // 1. Path cells
  for (const pt of path) {
    cellsToClear.add(`${pt.col},${pt.row}`);
  }

  // 2. If LOOP: Enclosed cells bloom, PLUS all flowers of effectiveColor across the board ("Blossom Wave!")
  if (isLoop) {
    for (const enc of enclosed) {
      cellsToClear.add(`${enc.col},${enc.row}`);
    }
    for (let r = 0; r < session.level.rows; r++) {
      for (let c = 0; c < session.level.cols; c++) {
        const cell = session.board[r][c];
        if (cell.flowerType === effectiveColor && cell.obstacle !== 'STONE') {
          cellsToClear.add(`${c},${r}`);
        }
      }
    }
  }

  // Damage adjacent obstacles (weeds, pots)
  const obstacleDamageMap = new Map<string, number>();
  for (const key of cellsToClear) {
    const [cStr, rStr] = key.split(',');
    const c = parseInt(cStr, 10);
    const r = parseInt(rStr, 10);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dc === 0 && dr === 0) continue;
        const nc = c + dc;
        const nr = r + dr;
        if (nc >= 0 && nc < session.level.cols && nr >= 0 && nr < session.level.rows) {
          const adj = session.board[nr][nc];
          if (adj.obstacle === 'WEED' || adj.obstacle === 'POT') {
            const adjKey = `${nc},${nr}`;
            obstacleDamageMap.set(adjKey, (obstacleDamageMap.get(adjKey) ?? 0) + 1);
          }
        }
      }
    }
  }

  // Track goals and points
  let pointsGained = 0;
  const combo = isLoop ? session.currentCombo + 2 : session.currentCombo;
  const nextGoals = session.goals.map((g) => ({ ...g }));

  // Process cleared cells
  const bloomedCoords: GridCoord[] = [];
  const nextBoard: BoardCell[][] = session.board.map((row) =>
    row.map((cell) => ({ ...cell }))
  );

  let weedsClearedCount = 0;
  let potsBrokenCount = 0;

  for (const key of cellsToClear) {
    const [cStr, rStr] = key.split(',');
    const c = parseInt(cStr, 10);
    const r = parseInt(rStr, 10);
    const cell = nextBoard[r][c];

    bloomedCoords.push({ col: c, row: r });

    // Points
    const isEnclosed = !loopPointKeys.has(key) && isLoop;
    const cellPoints = (isEnclosed ? 250 : 120) * combo;
    pointsGained += cellPoints;

    // Goals: Flower collection
    for (const goal of nextGoals) {
      if (goal.type === 'COLLECT_FLOWER' || goal.type === 'BLOOM_SPECIES') {
        const targetSp = goal.flowerType ?? goal.species;
        if (targetSp === cell.flowerType || cell.flowerType === 'PRISMATIC' || cell.flowerType === 'PRISMATIC_LOTUS') {
          goal.current = Math.min(goal.target, goal.current + 1);
        }
      }
    }

    // Direct obstacle hit on cell
    if (cell.obstacle === 'WEED') {
      weedsClearedCount++;
      cell.obstacle = 'NONE';
      cell.obstacleHp = 0;
    } else if (cell.obstacle === 'POT') {
      cell.obstacleHp--;
      if (cell.obstacleHp <= 0) {
        potsBrokenCount++;
        cell.obstacle = 'NONE';
      }
    }

    // Trigger special if tile was a bomb or dewdrop
    if (cell.special === 'SUNBURST_BOMB') {
      pointsGained += 500 * combo;
      // Explode cross
      for (let sc = 0; sc < session.level.cols; sc++) {
        bloomedCoords.push({ col: sc, row: r });
      }
      for (let sr = 0; sr < session.level.rows; sr++) {
        bloomedCoords.push({ col: c, row: sr });
      }
    } else if (cell.special === 'DEWDROP') {
      pointsGained += 300 * combo;
    }
  }

  // Apply adjacent obstacle damage
  for (const [key, dmg] of obstacleDamageMap.entries()) {
    const [cStr, rStr] = key.split(',');
    const c = parseInt(cStr, 10);
    const r = parseInt(rStr, 10);
    const cell = nextBoard[r][c];
    if (cell.obstacle === 'WEED') {
      weedsClearedCount++;
      cell.obstacle = 'NONE';
      cell.obstacleHp = 0;
      pointsGained += 200 * combo;
    } else if (cell.obstacle === 'POT') {
      cell.obstacleHp -= dmg;
      if (cell.obstacleHp <= 0) {
        potsBrokenCount++;
        cell.obstacle = 'NONE';
        pointsGained += 300 * combo;
      }
    }
  }

  // Update goals for obstacles
  for (const goal of nextGoals) {
    if (goal.type === 'CLEAR_WEEDS') {
      goal.current = Math.min(goal.target, goal.current + weedsClearedCount);
    } else if (goal.type === 'BREAK_POTS') {
      goal.current = Math.min(goal.target, goal.current + potsBrokenCount);
    }
  }

  // Special tile spawn for long chains or loops
  let spawnSpecialCoord: GridCoord | null = null;
  let spawnedSpecialType: SpecialTileType = 'NONE';
  if (path.length >= 7 || isLoop) {
    spawnSpecialCoord = path[path.length - 1];
    spawnedSpecialType = isLoop ? 'SUNBURST_BOMB' : 'BEE';
  } else if (path.length >= 5) {
    spawnSpecialCoord = path[path.length - 1];
    spawnedSpecialType = 'DEWDROP';
  }

  // --- GRAVITY CASCADE & REFILL ---
  // In each column, shift unbloomed cells downward and drop fresh flowers into top slots
  const clearedSet = new Set(bloomedCoords.map((p) => `${p.col},${p.row}`));

  for (let c = 0; c < session.level.cols; c++) {
    // Collect living cells from bottom to top
    const remainingCells: BoardCell[] = [];
    for (let r = session.level.rows - 1; r >= 0; r--) {
      const cell = nextBoard[r][c];
      const isCleared = clearedSet.has(`${c},${r}`);
      if (cell.obstacle === 'STONE') {
        // Stone stays put
        remainingCells.push(cell);
      } else if (!isCleared) {
        remainingCells.push(cell);
      }
    }

    // Reconstruct column from bottom to top
    let remIdx = 0;
    for (let r = session.level.rows - 1; r >= 0; r--) {
      const existingAtPos = nextBoard[r][c];
      if (existingAtPos.obstacle === 'STONE') {
        // Stone position fixed
        continue;
      }

      if (remIdx < remainingCells.length) {
        const movedCell = remainingCells[remIdx++];
        const fallDistance = r - movedCell.row;
        nextBoard[r][c] = {
          ...movedCell,
          row: r,
          offsetY: fallDistance > 0 ? -fallDistance * 54 : 0,
        };
      } else {
        // Generate fresh falling flower
        const isSpecialTarget =
          spawnSpecialCoord && spawnSpecialCoord.col === c && spawnSpecialCoord.row === r;
        const available = session.level.availableColors ?? session.level.availableSpecies ?? ['PEONY', 'SUNFLOWER'];
        const freshFlower = getRandomFlower(available);
        nextBoard[r][c] = {
          id: `cell_${nextCellId++}`,
          col: c,
          row: r,
          flowerType: isSpecialTarget && spawnedSpecialType === 'SUNBURST_BOMB' ? 'PRISMATIC' : freshFlower,
          special: isSpecialTarget ? spawnedSpecialType : 'NONE',
          obstacle: 'NONE',
          obstacleHp: 0,
          scale: 0.2,
          offsetY: -(r + 1) * 60,
          wobble: (c + r) % 2 === 0 ? 0.05 : -0.05,
          isLoopEnclosed: false,
        };
      }
    }
  }

  const nextMoves = session.movesLeft - 1;
  const nextScore = session.score + pointsGained;

  // Goals: Score target
  for (const goal of nextGoals) {
    if (goal.type === 'REACH_SCORE') {
      goal.current = Math.min(goal.target, nextScore);
    }
  }

  // Check victory condition
  const allGoalsMet = nextGoals.every((g) => g.current >= g.target);
  let nextStatus: SagaSession['status'] = 'PLAYING';
  let stars = 0;

  if (allGoalsMet) {
    nextStatus = 'VICTORY';
    const s = session.level.starScores;
    if (nextScore >= s[2]) stars = 3;
    else if (nextScore >= s[1]) stars = 2;
    else stars = 1;
  } else if (nextMoves <= 0) {
    nextStatus = 'OUT_OF_MOVES';
  }

  const bloomEvent: BloomEvent = {
    coords: bloomedCoords,
    color: effectiveColor,
    isLoop,
    enclosedCoords: enclosed,
    comboMultiplier: combo,
    pointsEarned: pointsGained,
  };

  const nextSession: SagaSession = {
    ...session,
    board: nextBoard,
    movesLeft: nextMoves,
    score: nextScore,
    starsEarned: stars,
    goals: nextGoals,
    activePath: [],
    isLoop: false,
    enclosedCoords: [],
    currentCombo: Math.min(5, session.currentCombo + 1),
    status: nextStatus,
    lastBloomEvent: bloomEvent,
  };

  return { session: nextSession, bloomEvent };
}

// Booster Actions
export function applyShears(session: SagaSession, target: GridCoord): SagaSession {
  const nextBoard = session.board.map((row) => row.map((cell) => ({ ...cell })));
  const cell = nextBoard[target.row]?.[target.col];
  if (!cell || cell.obstacle === 'STONE') return session;

  if (cell.obstacle !== 'NONE') {
    cell.obstacle = 'NONE';
    cell.obstacleHp = 0;
  } else {
    cell.flowerType = 'PRISMATIC';
    cell.special = 'SUNBURST_BOMB';
  }

  return {
    ...session,
    board: nextBoard,
    score: session.score + 250,
  };
}

export function applyBeeSwarm(session: SagaSession): SagaSession {
  const nextBoard = session.board.map((row) => row.map((cell) => ({ ...cell })));
  let beesLeft = 5;

  // First priority: obstacles
  for (let r = 0; r < session.level.rows && beesLeft > 0; r++) {
    for (let c = 0; c < session.level.cols && beesLeft > 0; c++) {
      const cell = nextBoard[r][c];
      if (cell.obstacle === 'WEED' || cell.obstacle === 'POT') {
        cell.obstacle = 'NONE';
        cell.obstacleHp = 0;
        beesLeft--;
      }
    }
  }

  // Second priority: flowers
  for (let r = 0; r < session.level.rows && beesLeft > 0; r++) {
    for (let c = 0; c < session.level.cols && beesLeft > 0; c++) {
      const cell = nextBoard[r][c];
      if (cell.obstacle === 'NONE' && cell.special === 'NONE') {
        cell.special = 'DEWDROP';
        beesLeft--;
      }
    }
  }

  return {
    ...session,
    board: nextBoard,
    score: session.score + 600,
  };
}

export function applyPrismaticNectar(session: SagaSession, target: GridCoord): SagaSession {
  const nextBoard = session.board.map((row) => row.map((cell) => ({ ...cell })));
  const cell = nextBoard[target.row]?.[target.col];
  if (!cell || cell.obstacle === 'STONE') return session;

  cell.flowerType = 'PRISMATIC';
  cell.obstacle = 'NONE';
  cell.special = 'SUNBURST_BOMB';

  return {
    ...session,
    board: nextBoard,
    score: session.score + 350,
  };
}

export function applyDewSplash(session: SagaSession, center: GridCoord): SagaSession {
  const nextBoard = session.board.map((row) => row.map((cell) => ({ ...cell })));
  let points = 0;

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = center.row + dr;
      const c = center.col + dc;
      if (r >= 0 && r < session.level.rows && c >= 0 && c < session.level.cols) {
        const cell = nextBoard[r][c];
        if (cell.obstacle !== 'STONE') {
          cell.obstacle = 'NONE';
          const available = session.level.availableColors ?? session.level.availableSpecies ?? ['PEONY', 'SUNFLOWER'];
          cell.flowerType = getRandomFlower(available);
          points += 150;
        }
      }
    }
  }

  return {
    ...session,
    board: nextBoard,
    score: session.score + points,
  };
}
