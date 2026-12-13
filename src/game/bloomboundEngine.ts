import {
  BloomboundEvent,
  CellCoord,
  FlowerSpecies,
  GardenCell,
  GridIntersection,
  JubilationWord,
  LevelDefinition,
  LevelGoal,
  LoopSynergyEvent,
} from '../types/game';

export interface BloomboundSession {
  level: LevelDefinition;
  board: GardenCell[][]; // [row][col]
  loopsRemaining: number;
  vineRemaining: number;
  maxVineBudget: number;
  maxLoopSpan: number;
  bonusReachNextLoop: number;
  score: number;
  starsEarned: number;
  goals: LevelGoal[];
  activePath: GridIntersection[];
  isClosedLoop: boolean;
  enclosedCells: CellCoord[];
  status: 'PLAYING' | 'VICTORY' | 'OUT_OF_RESOURCES';
  lastEvent?: BloomboundEvent;
}

let nextId = 1;

export function getRandomSpecies(available: FlowerSpecies[]): FlowerSpecies {
  if (available.length === 0) return 'PEONY';
  if (Math.random() < 0.04) return 'PRISMATIC_LOTUS';
  const idx = Math.floor(Math.random() * available.length);
  return available[idx];
}

export function getDefaultMaxLoopSpan(cols: number, rows: number, override?: number): number {
  const perimeter = cols * 2 + rows * 2;
  const base = override ?? (cols <= 5 ? 8 : 10);
  // Strictly guarantee a single loop can never encircle the whole garden perimeter
  return Math.max(4, Math.min(base, perimeter - 6));
}

export function getEffectiveMaxLoopSpan(session: BloomboundSession): number {
  const perimeter = session.level.cols * 2 + session.level.rows * 2;
  return Math.min(
    session.vineRemaining,
    Math.min(session.maxLoopSpan + session.bonusReachNextLoop, perimeter - 4)
  );
}

export function createBloomboundSession(level: LevelDefinition): BloomboundSession {
  const board: GardenCell[][] = [];

  const obstacleMap = new Map<
    string,
    { kind: 'BRAMBLE' | 'ROCK' | 'FLOWER'; hp: number; armor: number }
  >();
  if (level.initialObstacles) {
    for (const obs of level.initialObstacles) {
      const rawKind = obs.kind ?? obs.type;
      if (rawKind === 'BRAMBLE' || rawKind === 'WEED' || rawKind === 'POT') {
        obstacleMap.set(`${obs.col},${obs.row}`, {
          kind: 'BRAMBLE',
          hp: obs.hp ?? (rawKind === 'POT' ? 2 : 1),
          armor: 0,
        });
      } else if (rawKind === 'ROCK' || rawKind === 'STONE') {
        obstacleMap.set(`${obs.col},${obs.row}`, {
          kind: 'ROCK',
          hp: 99,
          armor: 0,
        });
      } else if (obs.armor && obs.armor > 0) {
        obstacleMap.set(`${obs.col},${obs.row}`, {
          kind: 'FLOWER',
          hp: 0,
          armor: obs.armor,
        });
      }
    }
  }

  // Separate plain open coordinates from obstacle/armored coordinates
  const openCoords: CellCoord[] = [];
  const armoredCoords: CellCoord[] = [];
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      const obs = obstacleMap.get(`${c},${r}`);
      if (!obs) {
        openCoords.push({ col: c, row: r });
      } else if (obs.kind === 'FLOWER') {
        armoredCoords.push({ col: c, row: r });
      }
    }
  }

  for (let i = openCoords.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [openCoords[i], openCoords[j]] = [openCoords[j], openCoords[i]];
  }

  // Reserve special Dewdrop & Pollinator coordinates FIRST so they never overwrite seeded goal flowers
  const specialKindMap = new Map<string, 'DEWDROP' | 'POLLINATOR'>();
  const needsPollinatorGoal = level.goals.some((g) => g.type === 'FREE_POLLINATOR');
  const maxSpecials = Math.max(0, Math.floor(openCoords.length * 0.14));
  let cursor = 0;

  // Bumblebees unlock at Chapter 2 (Level 6+), unless explicitly required by a goal
  const allowPollinators = needsPollinatorGoal || level.id >= 6;
  if (allowPollinators) {
    if (needsPollinatorGoal) {
      const beeCount = Math.min(2, openCoords.length - cursor);
      for (let i = 0; i < beeCount; i++) {
        const pt = openCoords[cursor++];
        specialKindMap.set(`${pt.col},${pt.row}`, 'POLLINATOR');
      }
    } else if (cursor < openCoords.length && Math.random() < 0.72) {
      const pt = openCoords[cursor++];
      specialKindMap.set(`${pt.col},${pt.row}`, 'POLLINATOR');
    }
  }

  // Spring Dewdrops unlock at Level 3+ so Levels 1-2 stay crisp & focused
  const allowDewdrops = level.id >= 3;
  if (allowDewdrops) {
    const dewTarget = level.cols <= 5 ? 2 : 3;
    const targetSpecialTotal = dewTarget + (needsPollinatorGoal ? 2 : allowPollinators ? 1 : 0);
    while (cursor < Math.min(openCoords.length, Math.max(2, maxSpecials)) && specialKindMap.size < targetSpecialTotal) {
      const pt = openCoords[cursor++];
      specialKindMap.set(`${pt.col},${pt.row}`, 'DEWDROP');
    }
  }

  // Remaining open coords + armored flower coords are strictly FLOWER cells
  const flowerCoords: CellCoord[] = [...openCoords.slice(cursor), ...armoredCoords];
  for (let i = flowerCoords.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [flowerCoords[i], flowerCoords[j]] = [flowerCoords[j], flowerCoords[i]];
  }

  // Build guaranteed goal pool + non-goal diversity pool so every board is rich and solvable
  const requiredSpeciesPool: FlowerSpecies[] = [];
  const goalSpeciesSet = new Set<FlowerSpecies>();
  for (const g of level.goals) {
    const sp = g.species ?? g.flowerType;
    if ((g.type === 'BLOOM_SPECIES' || g.type === 'COLLECT_FLOWER') && sp) {
      goalSpeciesSet.add(sp);
      for (let i = 0; i < g.target; i++) {
        requiredSpeciesPool.push(sp);
      }
    }
  }

  // Reserve space for at least 1 of every non-goal species on the board
  const nonGoalSpecies = level.availableSpecies.filter((sp) => !goalSpeciesSet.has(sp));
  const maxGoalSeed = Math.max(0, flowerCoords.length - nonGoalSpecies.length);
  if (requiredSpeciesPool.length > maxGoalSeed) {
    requiredSpeciesPool.length = maxGoalSeed;
  }

  const finalFlowerPool: FlowerSpecies[] = [...requiredSpeciesPool, ...nonGoalSpecies];
  for (let i = finalFlowerPool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [finalFlowerPool[i], finalFlowerPool[j]] = [finalFlowerPool[j], finalFlowerPool[i]];
  }

  const seededSpeciesMap = new Map<string, FlowerSpecies>();
  for (let i = 0; i < Math.min(flowerCoords.length, finalFlowerPool.length); i++) {
    const coord = flowerCoords[i];
    seededSpeciesMap.set(`${coord.col},${coord.row}`, finalFlowerPool[i]);
  }

  for (let r = 0; r < level.rows; r++) {
    const row: GardenCell[] = [];
    for (let c = 0; c < level.cols; c++) {
      const key = `${c},${r}`;
      const obs = obstacleMap.get(key);
      const special = specialKindMap.get(key);

      let kind: GardenCell['kind'] = 'FLOWER';
      let armor = 0;
      if (obs) {
        kind = obs.kind;
        armor = obs.armor;
      } else if (special) {
        kind = special;
      }

      // World 3+ natural armored heirloom buds (~18% of flower beds if not already set)
      if (kind === 'FLOWER' && armor === 0 && level.world >= 3 && Math.random() < 0.18) {
        armor = 1;
      }

      const species =
        seededSpeciesMap.get(key) ?? getRandomSpecies(level.availableSpecies);

      row.push({
        id: `cell_${nextId++}`,
        col: c,
        row: r,
        kind,
        species,
        isBloomed: false,
        bloomProgress: 0,
        hp: obs ? obs.hp : 0,
        armor,
        wobble: (c + r) % 2 === 0 ? 0.04 : -0.04,
        isEnclosed: false,
      });
    }
    board.push(row);
  }

  const initialGoals: LevelGoal[] = level.goals.map((g) => ({
    ...g,
    current: 0,
  }));

  const maxLoopSpan = getDefaultMaxLoopSpan(level.cols, level.rows, level.maxLoopSpan);

  return {
    level,
    board,
    loopsRemaining: level.loopBudget,
    vineRemaining: level.vineBudget,
    maxVineBudget: level.vineBudget,
    maxLoopSpan,
    bonusReachNextLoop: 0,
    score: 0,
    starsEarned: 0,
    goals: initialGoals,
    activePath: [],
    isClosedLoop: false,
    enclosedCells: [],
    status: 'PLAYING',
  };
}

export function areAdjacentIntersections(a: GridIntersection, b: GridIntersection): boolean {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return (dx === 1 && dy === 0) || (dx === 0 && dy === 1);
}

export function isIntersectionEqual(a: GridIntersection, b: GridIntersection): boolean {
  return a.x === b.x && a.y === b.y;
}

export interface PathStepResult {
  valid: boolean;
  isBacktrack: boolean;
  isClosingLoop: boolean;
  reason?: string;
}

export function isValidNextIntersection(
  path: GridIntersection[],
  candidate: GridIntersection,
  cols: number,
  rows: number,
  remainingSpanEdges: number
): PathStepResult {
  if (candidate.x < 0 || candidate.x > cols || candidate.y < 0 || candidate.y > rows) {
    return { valid: false, isBacktrack: false, isClosingLoop: false, reason: 'Out of trellis bounds' };
  }

  if (path.length === 0) {
    return { valid: true, isBacktrack: false, isClosingLoop: false };
  }

  const last = path[path.length - 1];
  if (!areAdjacentIntersections(last, candidate)) {
    return { valid: false, isBacktrack: false, isClosingLoop: false, reason: 'Must follow adjacent trellis' };
  }

  // Check Backtrack (finger sliding backwards)
  if (path.length >= 2) {
    const prev = path[path.length - 2];
    if (isIntersectionEqual(candidate, prev)) {
      return { valid: true, isBacktrack: true, isClosingLoop: false };
    }
  }

  // Check per-loop span & total vine budget
  if (remainingSpanEdges <= 0) {
    return { valid: false, isBacktrack: false, isClosingLoop: false, reason: 'Max vine reach reached' };
  }

  // Check loop closure
  const existingIdx = path.findIndex((p) => isIntersectionEqual(p, candidate));
  if (existingIdx !== -1) {
    if (path.length >= 4 && existingIdx === 0) {
      return { valid: true, isBacktrack: false, isClosingLoop: true };
    }
    return { valid: false, isBacktrack: false, isClosingLoop: false, reason: 'Self-intersection' };
  }

  return { valid: true, isBacktrack: false, isClosingLoop: false };
}

/**
 * Geometric Point-In-Polygon:
 * Cell center (col + 0.5, row + 0.5) tested against polygon intersections
 */
export function isPointInsidePolygon(
  px: number,
  py: number,
  polygon: GridIntersection[]
): boolean {
  let inside = false;
  const n = polygon.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function findEnclosedCells(
  cols: number,
  rows: number,
  polygon: GridIntersection[]
): CellCoord[] {
  if (polygon.length < 4) return [];

  const enclosed: CellCoord[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = c + 0.5;
      const cy = r + 0.5;
      if (isPointInsidePolygon(cx, cy, polygon)) {
        enclosed.push({ col: c, row: r });
      }
    }
  }
  return enclosed;
}

export interface LoopExecutionResult {
  session: BloomboundSession;
  event: BloomboundEvent | null;
  error?: string;
}

export function executeVineLoop(
  session: BloomboundSession,
  path: GridIntersection[]
): LoopExecutionResult {
  if (session.status !== 'PLAYING') {
    return { session, event: null, error: 'Garden level already finished.' };
  }

  if (path.length < 4) {
    return { session, event: null, error: 'Loop must have at least 4 edges.' };
  }

  const edgeCount = path.length - 1;
  const maxSpan = getEffectiveMaxLoopSpan(session);
  if (edgeCount > maxSpan) {
    return {
      session,
      event: null,
      error: `Vine can stretch at most ${maxSpan} trellis edges per loop.`,
    };
  }

  if (session.vineRemaining < edgeCount) {
    return { session, event: null, error: 'Not enough vine hydration left to close loop.' };
  }

  if (session.loopsRemaining <= 0) {
    return { session, event: null, error: 'No loops remaining.' };
  }

  const enclosedCoords = findEnclosedCells(session.level.cols, session.level.rows, path);
  if (enclosedCoords.length === 0) {
    return { session, event: null, error: 'Loop must enclose at least one soil plot.' };
  }
  const enclosedCoordSet = new Set(enclosedCoords.map((pt) => `${pt.col},${pt.row}`));

  // Check rocks and bramble purification rules
  let containsRock = false;
  let brambleCount = 0;
  let sunflowerCount = 0;
  let cloverCount = 0;
  let unbloomedOrActiveTargets = 0;

  for (const coord of enclosedCoords) {
    const cell = session.board[coord.row][coord.col];
    if (cell.kind === 'ROCK') containsRock = true;
    if (cell.kind === 'BRAMBLE') {
      brambleCount++;
      unbloomedOrActiveTargets++;
    } else if (cell.kind === 'DEWDROP' || cell.kind === 'POLLINATOR') {
      unbloomedOrActiveTargets++;
    } else if (cell.kind === 'FLOWER') {
      if (!cell.isBloomed) unbloomedOrActiveTargets++;
      if (cell.species === 'SUNFLOWER') sunflowerCount++;
      if (cell.species === 'CLOVER') cloverCount++;
    }
  }

  if (containsRock) {
    return { session, event: null, error: 'Living vines cannot enclose garden boulders.' };
  }

  if (brambleCount > 0 && sunflowerCount + cloverCount < brambleCount * 2) {
    return {
      session,
      event: null,
      error: 'Brambles require 2+ Sunflowers or Clovers in the loop to cleanse.',
    };
  }

  if (unbloomedOrActiveTargets === 0) {
    return {
      session,
      event: null,
      error: 'Include at least one sleeping bud, dewdrop, or pollinator inside the loop.',
    };
  }

  const nextBoard: GardenCell[][] = session.board.map((row) =>
    row.map((cell) => ({ ...cell }))
  );

  const newlyBloomedCoords: CellCoord[] = [];
  const synergies: LoopSynergyEvent[] = [];
  let pointsGained = 0;
  let vineBonusGained = 0;
  let reachBonusGained = 0;

  const speciesEnclosedCounts = new Map<FlowerSpecies, number>();
  const cascadeBloomedCoords: CellCoord[] = [];
  const beeFlightPaths: Array<{ from: CellCoord; to: CellCoord }> = [];
  const waterSplashes: CellCoord[] = [];
  const resproutedCoords: CellCoord[] = [];

  // 1. Process Enclosed Cells & Trigger Cascades
  for (const coord of enclosedCoords) {
    const cell = nextBoard[coord.row][coord.col];

    if (cell.kind === 'FLOWER') {
      speciesEnclosedCounts.set(cell.species, (speciesEnclosedCounts.get(cell.species) ?? 0) + 1);

      if (!cell.isBloomed) {
        if ((cell.armor ?? 0) > 0) {
          // Sealed calyx cracks open first; takes a 2nd awakening or Solar Surge to bloom
          cell.armor = (cell.armor ?? 1) - 1;
          pointsGained += 90;
          resproutedCoords.push(coord);
        } else {
          cell.isBloomed = true;
          cell.bloomProgress = 1.0;
          newlyBloomedCoords.push(coord);
          pointsGained += 160;
        }
      } else {
        // Already-bloomed flowers stay open as Grafted Conduits feeding species resonance!
        pointsGained += 75;
        resproutedCoords.push(coord);
      }
    } else if (cell.kind === 'DEWDROP') {
      vineBonusGained += 6;
      reachBonusGained += 2;
      pointsGained += 350;
      cell.kind = 'FLOWER';
      cell.species = getRandomSpecies(session.level.availableSpecies);
      cell.isBloomed = true;
      cell.bloomProgress = 1.0;
      newlyBloomedCoords.push(coord);

      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = coord.row + dr;
        const nc = coord.col + dc;
        if (nr >= 0 && nr < session.level.rows && nc >= 0 && nc < session.level.cols) {
          waterSplashes.push({ col: nc, row: nr });
          const adj = nextBoard[nr][nc];
          if (adj.kind === 'BRAMBLE') {
            adj.hp = Math.max(0, adj.hp - 1);
            if (adj.hp === 0) {
              adj.kind = 'FLOWER';
              adj.species = 'CLOVER';
              adj.isBloomed = true;
              adj.bloomProgress = 1.0;
              cascadeBloomedCoords.push({ col: nc, row: nr });
              pointsGained += 300;
              synergies.push({
                type: 'BRAMBLE_PURIFIED',
                title: 'Splash Cleansed Briar!',
                bonusPoints: 300,
                affectedCoords: [{ col: nc, row: nr }],
              });
            }
          } else if (adj.kind === 'FLOWER' && !adj.isBloomed && (adj.armor ?? 0) > 0) {
            adj.armor = 0;
          }
        }
      }

      synergies.push({
        type: 'DEWDROP_COLLECTED',
        title: 'Spring Dew (+6 Vine · +2 Next Reach)',
        bonusPoints: 350,
        affectedCoords: [coord, ...waterSplashes],
      });
    } else if (cell.kind === 'POLLINATOR') {
      pointsGained += 550;
      cell.kind = 'FLOWER';
      cell.species = 'PRISMATIC_LOTUS';
      cell.isBloomed = true;
      cell.bloomProgress = 1.0;
      newlyBloomedCoords.push(coord);

      const outsideUnbloomed: CellCoord[] = [];
      const fallbackUnbloomed: CellCoord[] = [];
      for (let r = 0; r < session.level.rows; r++) {
        for (let c = 0; c < session.level.cols; c++) {
          if (!nextBoard[r][c].isBloomed && nextBoard[r][c].kind === 'FLOWER') {
            const pt = { col: c, row: r };
            if (!enclosedCoordSet.has(`${c},${r}`)) {
              outsideUnbloomed.push(pt);
            } else {
              fallbackUnbloomed.push(pt);
            }
          }
        }
      }
      const unbloomed = outsideUnbloomed.length > 0 ? outsideUnbloomed : fallbackUnbloomed;

      const pollinatedCoords: CellCoord[] = [];
      const numToPollinate = Math.min(3, unbloomed.length);
      for (let i = 0; i < numToPollinate; i++) {
        const pIdx = Math.floor(Math.random() * unbloomed.length);
        const target = unbloomed.splice(pIdx, 1)[0];
        const tCell = nextBoard[target.row][target.col];
        tCell.armor = 0;
        tCell.isBloomed = true;
        tCell.bloomProgress = 1.0;
        cascadeBloomedCoords.push(target);
        pollinatedCoords.push(target);
        beeFlightPaths.push({ from: coord, to: target });
        pointsGained += 200;
      }

      synergies.push({
        type: 'POLLINATOR_FREED',
        title: 'Bumblebee Cross-Pollination!',
        bonusPoints: 550,
        affectedCoords: pollinatedCoords.length > 0 ? pollinatedCoords : [coord],
      });
    } else if (cell.kind === 'BRAMBLE') {
      cell.hp = Math.max(0, cell.hp - 1);
      if (cell.hp === 0) {
        cell.kind = 'FLOWER';
        cell.species = 'CLOVER';
        cell.isBloomed = true;
        cell.bloomProgress = 1.0;
        newlyBloomedCoords.push(coord);
        pointsGained += 450;
        synergies.push({
          type: 'BRAMBLE_PURIFIED',
          title: 'Thorny Briar Cleansed!',
          bonusPoints: 450,
          affectedCoords: [coord],
        });
      } else {
        pointsGained += 200;
        resproutedCoords.push(coord);
      }
    }
  }

  // 2. Evaluate Synergies & Solar Surges (3+ matching species awakens adjacent sleeping buds!)
  for (const [species, count] of speciesEnclosedCounts.entries()) {
    if (count >= 3 && species !== 'PRISMATIC_LOTUS') {
      const surgeCoords: CellCoord[] = [];
      for (const enc of enclosedCoords) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = enc.row + dr;
            const nc = enc.col + dc;
            if (nr >= 0 && nr < session.level.rows && nc >= 0 && nc < session.level.cols) {
              const adjCell = nextBoard[nr][nc];
              if (adjCell.kind === 'FLOWER' && adjCell.species === species && !adjCell.isBloomed) {
                adjCell.armor = 0;
                adjCell.isBloomed = true;
                adjCell.bloomProgress = 1.0;
                cascadeBloomedCoords.push({ col: nc, row: nr });
                surgeCoords.push({ col: nc, row: nr });
                pointsGained += 220;
              }
            }
          }
        }
      }

      synergies.push({
        type: 'MONOCULTURE',
        title: `${species.charAt(0) + species.slice(1).toLowerCase()} Solar Surge!`,
        bonusPoints: 750,
        affectedCoords: surgeCoords.length > 0 ? surgeCoords : [...enclosedCoords],
      });
      pointsGained += 750;
    }
  }

  // Harmonic Triad: 3+ distinct species enclosed
  if (speciesEnclosedCounts.size >= 3) {
    synergies.push({
      type: 'HARMONIC_TRIAD',
      title: 'Sacred Floral Harmony!',
      bonusPoints: 900,
      affectedCoords: [...enclosedCoords],
    });
    pointsGained += 900;
  }

  // 2.5 Full Row / Full Column Botanical Sweep Check!
  const bloomedRowsSet = new Set<number>(
    [...newlyBloomedCoords, ...cascadeBloomedCoords].map((pt) => pt.row)
  );
  const bloomedColsSet = new Set<number>(
    [...newlyBloomedCoords, ...cascadeBloomedCoords].map((pt) => pt.col)
  );
  let hasLineSweep = false;

  for (const r of bloomedRowsSet) {
    let rowComplete = true;
    let nonRockCount = 0;
    const rowCoords: CellCoord[] = [];
    for (let c = 0; c < session.level.cols; c++) {
      const cell = nextBoard[r][c];
      if (cell.kind === 'ROCK') continue;
      nonRockCount++;
      rowCoords.push({ col: c, row: r });
      if (cell.kind !== 'FLOWER' || !cell.isBloomed) {
        rowComplete = false;
        break;
      }
    }
    if (rowComplete && nonRockCount >= 3) {
      hasLineSweep = true;
      pointsGained += 450;
      synergies.push({
        type: 'ROW_SWEEP',
        title: 'Sunlit Row Sweep!',
        bonusPoints: 450,
        affectedCoords: rowCoords,
      });
    }
  }

  for (const c of bloomedColsSet) {
    let colComplete = true;
    let nonRockCount = 0;
    const colCoords: CellCoord[] = [];
    for (let r = 0; r < session.level.rows; r++) {
      const cell = nextBoard[r][c];
      if (cell.kind === 'ROCK') continue;
      nonRockCount++;
      colCoords.push({ col: c, row: r });
      if (cell.kind !== 'FLOWER' || !cell.isBloomed) {
        colComplete = false;
        break;
      }
    }
    if (colComplete && nonRockCount >= 3) {
      hasLineSweep = true;
      pointsGained += 450;
      synergies.push({
        type: 'COLUMN_SWEEP',
        title: 'Verdant Column Sweep!',
        bonusPoints: 450,
        affectedCoords: colCoords,
      });
    }
  }

  // 3. Dynamic Combo Multipliers & Jubilation Voice Callout
  const totalBloomed = newlyBloomedCoords.length + cascadeBloomedCoords.length;
  let comboMultiplier = 1;
  if (totalBloomed >= 6 || synergies.length >= 2 || hasLineSweep) {
    comboMultiplier = 3;
  } else if (totalBloomed >= 3 || synergies.length >= 1) {
    comboMultiplier = 2;
  }
  pointsGained = pointsGained * comboMultiplier;

  let jubilationWord: JubilationWord | undefined;
  if (totalBloomed >= 8 || synergies.length >= 3) {
    jubilationWord = 'Magnificent!';
  } else if (totalBloomed >= 6 || hasLineSweep || synergies.length >= 2) {
    jubilationWord = 'Radiant!';
  } else if (totalBloomed >= 4 || synergies.length >= 1) {
    jubilationWord = 'Lovely!';
  } else if (totalBloomed >= 3) {
    jubilationWord = 'Nice!';
  }

  // 4. Update Level Goals
  const nextGoals = session.goals.map((g) => ({ ...g }));
  const allNewlyBloomed = [...newlyBloomedCoords, ...cascadeBloomedCoords];
  for (const coord of allNewlyBloomed) {
    const bloomedCell = nextBoard[coord.row][coord.col];
    for (const goal of nextGoals) {
      if (goal.type === 'BLOOM_SPECIES' || goal.type === 'COLLECT_FLOWER') {
        const targetSp = goal.species ?? goal.flowerType;
        if (targetSp === bloomedCell.species || bloomedCell.species === 'PRISMATIC_LOTUS') {
          goal.current = Math.min(goal.target, goal.current + 1);
        }
      }
    }
  }

  for (const syn of synergies) {
    if (syn.type === 'BRAMBLE_PURIFIED') {
      for (const goal of nextGoals) {
        if (goal.type === 'PURIFY_BRAMBLE' || goal.type === 'CLEAR_WEEDS' || goal.type === 'BREAK_POTS') {
          goal.current = Math.min(goal.target, goal.current + 1);
        }
      }
    } else if (syn.type === 'POLLINATOR_FREED') {
      for (const goal of nextGoals) {
        if (goal.type === 'FREE_POLLINATOR') {
          goal.current = Math.min(goal.target, goal.current + 1);
        }
      }
    }
  }

  const nextLoops = session.loopsRemaining - 1;
  const nextVine = Math.min(
    session.maxVineBudget,
    session.vineRemaining - edgeCount + vineBonusGained
  );
  const nextScore = session.score + pointsGained;

  for (const goal of nextGoals) {
    if (goal.type === 'REACH_SCORE') {
      goal.current = Math.min(goal.target, nextScore);
    }
  }

  // 5. Check Victory & Defeat
  const allGoalsMet = nextGoals.every((g) => g.current >= g.target);
  let nextStatus: BloomboundSession['status'] = 'PLAYING';
  let stars = 0;

  if (allGoalsMet) {
    nextStatus = 'VICTORY';
    const s = session.level.starScores;
    if (nextScore >= s[2]) stars = 3;
    else if (nextScore >= s[1]) stars = 2;
    else stars = 1;
  } else if (nextLoops <= 0 || nextVine < 4) {
    nextStatus = 'OUT_OF_RESOURCES';
  }

  const event: BloomboundEvent = {
    loopPath: [...path],
    edgeCount,
    enclosedCells: enclosedCoords,
    newlyBloomed: newlyBloomedCoords,
    cascadeBloomed: cascadeBloomedCoords,
    synergies,
    pointsEarned: pointsGained,
    vineBonusGained,
    reachBonusGained,
    comboMultiplier,
    jubilationWord,
    beeFlightPaths,
    waterSplashes,
    resproutedCoords,
  };

  const nextSession: BloomboundSession = {
    ...session,
    board: nextBoard,
    loopsRemaining: nextLoops,
    vineRemaining: nextVine,
    bonusReachNextLoop: reachBonusGained,
    score: nextScore,
    starsEarned: stars,
    goals: nextGoals,
    activePath: [],
    isClosedLoop: false,
    enclosedCells: [],
    status: nextStatus,
    lastEvent: event,
  };

  return { session: nextSession, event };
}

function finalizeBoosterSession(
  session: BloomboundSession,
  nextBoard: GardenCell[][],
  bloomedCoords: CellCoord[],
  clearedBrambleCoords: CellCoord[],
  bonusScore: number,
  synergies: LoopSynergyEvent[],
  jubilationWord?: JubilationWord,
  beeFlightPaths?: Array<{ from: CellCoord; to: CellCoord }>
): BloomboundSession {
  const nextGoals = session.goals.map((g) => ({ ...g }));
  for (const coord of bloomedCoords) {
    const cell = nextBoard[coord.row][coord.col];
    for (const goal of nextGoals) {
      if (goal.type === 'BLOOM_SPECIES' || goal.type === 'COLLECT_FLOWER') {
        const targetSp = goal.species ?? goal.flowerType;
        if (targetSp === cell.species || cell.species === 'PRISMATIC_LOTUS') {
          goal.current = Math.min(goal.target, goal.current + 1);
        }
      }
    }
  }
  for (let i = 0; i < clearedBrambleCoords.length; i++) {
    for (const goal of nextGoals) {
      if (goal.type === 'PURIFY_BRAMBLE' || goal.type === 'CLEAR_WEEDS' || goal.type === 'BREAK_POTS') {
        goal.current = Math.min(goal.target, goal.current + 1);
      }
    }
  }

  const nextScore = session.score + bonusScore;
  for (const goal of nextGoals) {
    if (goal.type === 'REACH_SCORE') {
      goal.current = Math.min(goal.target, nextScore);
    }
  }

  const allGoalsMet = nextGoals.every((g) => g.current >= g.target);
  let nextStatus = session.status;
  let stars = session.starsEarned;
  if (allGoalsMet) {
    nextStatus = 'VICTORY';
    const s = session.level.starScores;
    stars = nextScore >= s[2] ? 3 : nextScore >= s[1] ? 2 : 1;
  }

  const event: BloomboundEvent = {
    loopPath: [],
    edgeCount: 0,
    enclosedCells: bloomedCoords,
    newlyBloomed: bloomedCoords,
    cascadeBloomed: [],
    synergies,
    pointsEarned: bonusScore,
    vineBonusGained: 0,
    comboMultiplier: 1,
    jubilationWord,
    beeFlightPaths,
    boosterEvent: true,
  };

  return {
    ...session,
    board: nextBoard,
    score: nextScore,
    goals: nextGoals,
    status: nextStatus,
    starsEarned: stars,
    lastEvent: event,
  };
}

export interface BoosterActionResult {
  session: BloomboundSession;
  applied: boolean;
  error?: string;
}

// Boosters
export function applyShears(session: BloomboundSession, target: CellCoord): BoosterActionResult {
  if (session.status !== 'PLAYING') {
    return { session, applied: false };
  }
  const nextBoard = session.board.map((row) => row.map((cell) => ({ ...cell })));
  const cell = nextBoard[target.row]?.[target.col];
  if (!cell || cell.kind === 'ROCK' || (cell.kind === 'FLOWER' && cell.isBloomed)) {
    return {
      session,
      applied: false,
      error: 'Select a sleeping bud, thorny briar, or item to shear.',
    };
  }

  const clearedBrambles: CellCoord[] = [];
  let vineBonus = 0;
  let reachBonus = 0;

  if (cell.kind === 'BRAMBLE') {
    clearedBrambles.push(target);
    cell.species = 'CLOVER';
  } else if (cell.kind === 'DEWDROP') {
    vineBonus = 6;
    reachBonus = 2;
    cell.species = getRandomSpecies(session.level.availableSpecies);
  } else if (cell.kind === 'POLLINATOR') {
    cell.species = 'PRISMATIC_LOTUS';
  }

  cell.kind = 'FLOWER';
  cell.armor = 0;
  cell.hp = 0;
  cell.isBloomed = true;
  cell.bloomProgress = 1.0;

  const updated = finalizeBoosterSession(
    {
      ...session,
      vineRemaining: Math.min(session.maxVineBudget, session.vineRemaining + vineBonus),
      bonusReachNextLoop: session.bonusReachNextLoop + reachBonus,
    },
    nextBoard,
    [target],
    clearedBrambles,
    250,
    [],
    undefined
  );

  return { session: updated, applied: true };
}

export function applySunbeamFlute(
  session: BloomboundSession,
  rowIndex: number
): BoosterActionResult {
  if (session.status !== 'PLAYING') {
    return { session, applied: false };
  }
  const nextBoard = session.board.map((row) => row.map((cell) => ({ ...cell })));
  const row = nextBoard[rowIndex];
  if (!row) return { session, applied: false, error: 'Invalid garden row.' };

  const bloomedCoords: CellCoord[] = [];
  const clearedBrambles: CellCoord[] = [];
  for (let c = 0; c < row.length; c++) {
    const cell = row[c];
    if (cell.kind === 'FLOWER' && !cell.isBloomed) {
      cell.armor = 0;
      cell.isBloomed = true;
      cell.bloomProgress = 1.0;
      bloomedCoords.push({ col: c, row: rowIndex });
    } else if (cell.kind === 'BRAMBLE') {
      cell.hp = 0;
      cell.kind = 'FLOWER';
      cell.species = 'CLOVER';
      cell.isBloomed = true;
      cell.bloomProgress = 1.0;
      bloomedCoords.push({ col: c, row: rowIndex });
      clearedBrambles.push({ col: c, row: rowIndex });
    }
  }

  if (bloomedCoords.length === 0) {
    return {
      session,
      applied: false,
      error: 'Tap a row containing sleeping buds or brambles.',
    };
  }

  const updated = finalizeBoosterSession(
    session,
    nextBoard,
    bloomedCoords,
    clearedBrambles,
    600,
    [
      {
        type: 'ROW_SWEEP',
        title: 'Sunbeam Row Sweep!',
        bonusPoints: 600,
        affectedCoords: bloomedCoords,
      },
    ],
    bloomedCoords.length >= 4 ? 'Radiant!' : 'Nice!'
  );

  return { session: updated, applied: true };
}

export function applyPollinatorHive(session: BloomboundSession): BoosterActionResult {
  if (session.status !== 'PLAYING') {
    return { session, applied: false };
  }
  const nextBoard = session.board.map((row) => row.map((cell) => ({ ...cell })));
  const origin: CellCoord = {
    col: Math.floor(session.level.cols / 2),
    row: Math.floor(session.level.rows / 2),
  };
  let bees = 4;
  const bloomedCoords: CellCoord[] = [];
  const beeFlights: Array<{ from: CellCoord; to: CellCoord }> = [];

  for (let r = 0; r < session.level.rows && bees > 0; r++) {
    for (let c = 0; c < session.level.cols && bees > 0; c++) {
      const cell = nextBoard[r][c];
      if (cell.kind === 'FLOWER' && !cell.isBloomed) {
        cell.armor = 0;
        cell.isBloomed = true;
        cell.bloomProgress = 1.0;
        const target = { col: c, row: r };
        bloomedCoords.push(target);
        beeFlights.push({ from: origin, to: target });
        bees--;
      }
    }
  }

  if (bloomedCoords.length === 0) {
    return {
      session,
      applied: false,
      error: 'All flower buds are already in bloom!',
    };
  }

  const updated = finalizeBoosterSession(
    session,
    nextBoard,
    bloomedCoords,
    [],
    500,
    [],
    bloomedCoords.length >= 4 ? 'Lovely!' : 'Nice!',
    beeFlights
  );

  return { session: updated, applied: true };
}

export function applySpringDew(session: BloomboundSession): BoosterActionResult {
  if (session.status !== 'PLAYING') {
    return { session, applied: false };
  }
  return {
    session: {
      ...session,
      vineRemaining: session.vineRemaining + 8,
      maxVineBudget: Math.max(session.maxVineBudget, session.vineRemaining + 8),
      bonusReachNextLoop: session.bonusReachNextLoop + 4,
      lastEvent: undefined,
    },
    applied: true,
  };
}
