import { DewdropEntity, LevelData } from '../types/game';
import { cellKey, FlowerCellBinding, validateClosedLoop } from '../drawing/loopValidator';

export interface LevelValidationReport {
  levelId: number;
  valid: boolean;
  errors: string[];
}

export function validateLevel(level: LevelData): LevelValidationReport {
  const errors: string[] = [];

  if (level.cols <= 0 || level.rows <= 0) {
    errors.push('Board dimensions must be positive.');
  }
  if (level.maxLoops <= 0) {
    errors.push('maxLoops must be positive.');
  }
  if (level.vineBudget < 4) {
    errors.push('vineBudget must be at least 4.');
  }
  if (level.requiredFlowerCount !== level.flowers.length) {
    errors.push('requiredFlowerCount must match flowers.length.');
  }

  const occupiedFlowerCells = new Set<string>();
  const flowerAnchors = new Set<string>();
  const allFlowerGroupSizes = new Map<string, number | null>();
  const flowerCellBindings = new Map<string, FlowerCellBinding>();

  for (const f of level.flowers) {
    const spanCols = f.spanCols ?? 1;
    const spanRows = f.spanRows ?? 1;
    if (
      f.col < 0 ||
      f.col + spanCols > level.cols ||
      f.row < 0 ||
      f.row + spanRows > level.rows
    ) {
      errors.push(`Flower (${f.col},${f.row}) ${spanCols}x${spanRows} out of bounds.`);
    }

    const anchorKey = cellKey(f.col, f.row);
    flowerAnchors.add(anchorKey);
    allFlowerGroupSizes.set(anchorKey, f.requiredGroupSize ?? null);

    for (let dc = 0; dc < spanCols; dc++) {
      for (let dr = 0; dr < spanRows; dr++) {
        const ck = cellKey(f.col + dc, f.row + dr);
        if (occupiedFlowerCells.has(ck)) {
          errors.push(`Duplicate/overlapping flower cell at (${f.col + dc},${f.row + dr}).`);
        }
        occupiedFlowerCells.add(ck);
        flowerCellBindings.set(ck, {
          anchorKey,
          anchor: { col: f.col, row: f.row },
          footprintCount: spanCols * spanRows,
          requiredGroupSize: f.requiredGroupSize ?? null,
          unbloomed: true,
        });
      }
    }
  }

  const obstacleKeys = new Set<string>();
  for (const o of level.obstacles) {
    if (o.col < 0 || o.col >= level.cols || o.row < 0 || o.row >= level.rows) {
      errors.push(`Obstacle (${o.col},${o.row}) out of bounds.`);
    }
    const k = cellKey(o.col, o.row);
    if (obstacleKeys.has(k)) {
      errors.push(`Duplicate obstacle at (${o.col},${o.row}).`);
    }
    if (occupiedFlowerCells.has(k)) {
      errors.push(`Flower and obstacle overlap at (${o.col},${o.row}).`);
    }
    obstacleKeys.add(k);
  }

  const dewdropsByKey = new Map<string, DewdropEntity>();
  for (const d of level.dewdrops) {
    if (d.col < 0 || d.col >= level.cols || d.row < 0 || d.row >= level.rows) {
      errors.push(`Dewdrop (${d.col},${d.row}) out of bounds.`);
    }
    const k = cellKey(d.col, d.row);
    if (occupiedFlowerCells.has(k) || obstacleKeys.has(k) || dewdropsByKey.has(k)) {
      errors.push(`Dewdrop overlaps another entity at (${d.col},${d.row}).`);
    }
    dewdropsByKey.set(k, { col: d.col, row: d.row, vineBonus: d.vineBonus, collected: false });
  }

  const unbloomed = new Set(flowerAnchors);
  const coveredCells = new Set<string>();
  let remainingLoops = level.maxLoops;
  let remainingVine = level.vineBudget;

  for (let idx = 0; idx < level.expectedSolution.length; idx++) {
    const loop = level.expectedSolution[idx];
    const result = validateClosedLoop(loop.points, {
      cols: level.cols,
      rows: level.rows,
      unbloomedFlowerKeys: unbloomed,
      allFlowerGroupSizes,
      flowerCellBindings,
      dewdropsByKey,
      obstacleKeys,
      remainingLoops,
      remainingVine,
      unlimitedResources: level.isZen,
    });

    if (!result.valid) {
      errors.push(`Solution loop #${idx + 1} invalid: ${result.reason} (${result.message})`);
      break;
    }

    for (const c of result.enclosedCells) {
      coveredCells.add(cellKey(c.col, c.row));
    }
    for (const c of result.enclosedUnbloomedFlowers) {
      const ak = cellKey(c.col, c.row);
      unbloomed.delete(ak);
      for (const b of flowerCellBindings.values()) {
        if (b.anchorKey === ak) {
          b.unbloomed = false;
        }
      }
    }
    for (const d of result.enclosedDewdrops) {
      const entry = dewdropsByKey.get(cellKey(d.col, d.row));
      if (entry) entry.collected = true;
    }
    remainingLoops -= 1;
    remainingVine = remainingVine - result.edgeCount + result.vineBonusGained;
  }

  if (unbloomed.size > 0) {
    errors.push(`Expected solution leaves ${unbloomed.size} unbloomed flowers.`);
  }

  if (level.mode === 'FULL_MEADOW') {
    const targetCells = level.cols * level.rows - obstacleKeys.size;
    if (coveredCells.size < targetCells) {
      errors.push(
        `Full Meadow expected solution covers ${coveredCells.size}/${targetCells} non-rock cells.`
      );
    }
  }

  if (
    !level.isZen &&
    (remainingLoops < level.threeStarMinLoopsRemaining ||
      remainingVine < level.threeStarMinVineRemaining)
  ) {
    errors.push(
      `Expected solution achieves (${remainingLoops} loops, ${remainingVine} vine) which fails 3-star threshold (${level.threeStarMinLoopsRemaining}, ${level.threeStarMinVineRemaining}).`
    );
  }

  return {
    levelId: level.id,
    valid: errors.length === 0,
    errors,
  };
}

export function validateAllLevels(levels: LevelData[]): LevelValidationReport[] {
  return levels.map(validateLevel);
}
