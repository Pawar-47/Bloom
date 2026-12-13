import {
  CellCoord,
  DewdropSpec,
  FlowerSpec,
  GameMode,
  GridPoint,
  LevelData,
} from '../types/game';
import { edgeKey } from '../drawing/polygonGeometry';
import { validateLevel } from './levelValidator';

export type EndlessPreset = 'SPROUT_5X5' | 'CONSERVATORY_6X6' | 'GIANT_BLOOM';

/** Deterministic PRNG (Mulberry32) */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Traces the clockwise outer boundary polygon of a simply-connected hole-free region */
function traceRegionBoundary(cells: CellCoord[]): GridPoint[] {
  const directedEdges = new Map<string, { from: GridPoint; to: GridPoint }>();
  const undirectedCounts = new Map<string, number>();

  const addDirected = (from: GridPoint, to: GridPoint) => {
    const ek = edgeKey(from, to);
    undirectedCounts.set(ek, (undirectedCounts.get(ek) ?? 0) + 1);
    directedEdges.set(`${from.x},${from.y}->${to.x},${to.y}`, { from, to });
  };

  for (const c of cells) {
    const tl = { x: c.col, y: c.row };
    const tr = { x: c.col + 1, y: c.row };
    const br = { x: c.col + 1, y: c.row + 1 };
    const bl = { x: c.col, y: c.row + 1 };
    addDirected(tl, tr);
    addDirected(tr, br);
    addDirected(br, bl);
    addDirected(bl, tl);
  }

  const boundaryByStart = new Map<string, GridPoint>();
  for (const { from, to } of directedEdges.values()) {
    const ek = edgeKey(from, to);
    if (undirectedCounts.get(ek) === 1) {
      boundaryByStart.set(`${from.x},${from.y}`, to);
    }
  }

  // Find top-leftmost vertex to start cleanly
  let start: GridPoint | null = null;
  for (const c of cells) {
    const k = `${c.col},${c.row}`;
    if (boundaryByStart.has(k)) {
      if (!start || c.row < start.y || (c.row === start.y && c.col < start.x)) {
        start = { x: c.col, y: c.row };
      }
    }
  }
  if (!start) return [];

  const points: GridPoint[] = [start];
  let curr = boundaryByStart.get(`${start.x},${start.y}`);
  let guard = 0;
  while (curr && (curr.x !== start.x || curr.y !== start.y) && guard < 100) {
    points.push(curr);
    curr = boundaryByStart.get(`${curr.x},${curr.y}`);
    guard++;
  }
  points.push(start);
  return points;
}

interface RegionShape {
  cells: CellCoord[];
  hasGiantSlot: boolean;
  giantAnchor?: CellCoord;
}

function buildCandidateRegion(
  cols: number,
  rows: number,
  occupied: Set<string>,
  rng: () => number,
  preferGiant: boolean
): RegionShape | null {
  const templates: Array<{ w: number; h: number; trimCorner: boolean }> = preferGiant
    ? [
        { w: 3, h: 2, trimCorner: false },
        { w: 2, h: 3, trimCorner: false },
        { w: 2, h: 2, trimCorner: false },
        { w: 3, h: 2, trimCorner: true },
        { w: 2, h: 3, trimCorner: true },
      ]
    : [
        { w: 3, h: 2, trimCorner: true },
        { w: 2, h: 3, trimCorner: true },
        { w: 2, h: 2, trimCorner: true },
        { w: 3, h: 1, trimCorner: false },
        { w: 1, h: 3, trimCorner: false },
        { w: 2, h: 2, trimCorner: false },
        { w: 2, h: 1, trimCorner: false },
        { w: 1, h: 2, trimCorner: false },
      ];

  for (let attempt = 0; attempt < 40; attempt++) {
    const tmpl = templates[Math.floor(rng() * templates.length)];
    if (tmpl.w > cols || tmpl.h > rows) continue;
    const x0 = Math.floor(rng() * (cols - tmpl.w + 1));
    const y0 = Math.floor(rng() * (rows - tmpl.h + 1));

    const cells: CellCoord[] = [];
    const cornerIndex = tmpl.trimCorner ? Math.floor(rng() * 4) : -1;
    const dropX = cornerIndex === 0 || cornerIndex === 2 ? x0 : x0 + tmpl.w - 1;
    const dropY = cornerIndex === 0 || cornerIndex === 1 ? y0 : y0 + tmpl.h - 1;

    let blocked = false;
    for (let dx = 0; dx < tmpl.w; dx++) {
      for (let dy = 0; dy < tmpl.h; dy++) {
        const cx = x0 + dx;
        const cy = y0 + dy;
        if (tmpl.trimCorner && cx === dropX && cy === dropY) continue;
        if (occupied.has(`${cx},${cy}`)) {
          blocked = true;
          break;
        }
        cells.push({ col: cx, row: cy });
      }
      if (blocked) break;
    }

    if (blocked || cells.length < 1) continue;

    // Check if a 2x2 sub-block fits inside `cells`
    const cellSet = new Set(cells.map((c) => `${c.col},${c.row}`));
    let giantAnchor: CellCoord | undefined;
    for (const c of cells) {
      if (
        cellSet.has(`${c.col + 1},${c.row}`) &&
        cellSet.has(`${c.col},${c.row + 1}`) &&
        cellSet.has(`${c.col + 1},${c.row + 1}`)
      ) {
        giantAnchor = c;
        break;
      }
    }

    return {
      cells,
      hasGiantSlot: Boolean(giantAnchor),
      giantAnchor,
    };
  }
  return null;
}

export function generateProceduralLevel(options: {
  id: number;
  title: string;
  chapter: string;
  mode: GameMode;
  cols: number;
  rows: number;
  regionCount: number;
  includeGiant: boolean;
  seed: number;
}): LevelData {
  const { id, title, chapter, mode, cols, rows, regionCount, includeGiant, seed } = options;

  for (let retry = 0; retry < 30; retry++) {
    const rng = createRng(seed + retry * 9973);
    const occupied = new Set<string>();
    const regions: RegionShape[] = [];

    for (let i = 0; i < regionCount; i++) {
      const wantGiant = includeGiant && i === 0;
      const reg = buildCandidateRegion(cols, rows, occupied, rng, wantGiant);
      if (!reg) continue;
      for (const c of reg.cells) {
        occupied.add(`${c.col},${c.row}`);
      }
      regions.push(reg);
    }

    if (regions.length < 2) continue;

    const flowers: FlowerSpec[] = [];
    const dewdrops: DewdropSpec[] = [];
    const solutionLoops: Array<{ points: GridPoint[]; hasDew: boolean; edgeCount: number }> = [];
    let giantPlaced = false;

    regions.forEach((reg, idx) => {
      const points = traceRegionBoundary(reg.cells);
      const edgeCount = Math.max(0, points.length - 1);
      const regionFlowers: FlowerSpec[] = [];
      let regHasDew = false;

      const skipSet = new Set<string>();
      if (includeGiant && !giantPlaced && reg.hasGiantSlot && reg.giantAnchor) {
        const ga = reg.giantAnchor;
        skipSet.add(`${ga.col},${ga.row}`);
        skipSet.add(`${ga.col + 1},${ga.row}`);
        skipSet.add(`${ga.col},${ga.row + 1}`);
        skipSet.add(`${ga.col + 1},${ga.row + 1}`);
        regionFlowers.push({
          col: ga.col,
          row: ga.row,
          spanCols: 2,
          spanRows: 2,
        });
        giantPlaced = true;
      }

      // Remaining cells in this region: place flowers, and optionally 1 dewdrop if >= 2 cells left
      const remaining = reg.cells.filter((c) => !skipSet.has(`${c.col},${c.row}`));
      if (idx === 0 && remaining.length >= 1 && regionFlowers.length >= 1 && rng() > 0.35) {
        const dewCell = remaining.shift()!;
        dewdrops.push({ col: dewCell.col, row: dewCell.row, vineBonus: 4 });
        regHasDew = true;
      }

      for (const c of remaining) {
        // Leave an occasional empty soil cell in larger non-giant regions for variety
        if (regionFlowers.length >= 2 && rng() < 0.2) continue;
        regionFlowers.push({ col: c.col, row: c.row });
      }

      if (regionFlowers.length === 0 && remaining.length > 0) {
        regionFlowers.push({ col: remaining[0].col, row: remaining[0].row });
      }

      // Assign Harmony count to the first flower in ~75% of regions for real strategic constraint
      if (regionFlowers.length > 0 && (rng() < 0.78 || regions.length <= 3)) {
        regionFlowers[0].requiredGroupSize = regionFlowers.length;
      }

      flowers.push(...regionFlowers);
      solutionLoops.push({ points, hasDew: regHasDew, edgeCount });
    });

    if (includeGiant && !giantPlaced) continue;
    if (flowers.length < 3) continue;

    // Place 1-3 boulders on unoccupied cells outside all regions
    const freeCells: CellCoord[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!occupied.has(`${c},${r}`)) {
          freeCells.push({ col: c, row: r });
        }
      }
    }
    const obstacles: CellCoord[] = [];
    const rockTarget = Math.min(3, Math.floor(freeCells.length / 3));
    for (let r = 0; r < rockTarget && freeCells.length > 0; r++) {
      const pick = Math.floor(rng() * freeCells.length);
      obstacles.push(freeCells.splice(pick, 1)[0]);
    }

    // Order solution loops so dewdrop loops run first
    solutionLoops.sort((a, b) => Number(b.hasDew) - Number(a.hasDew));
    const totalEdges = solutionLoops.reduce((s, l) => s + l.edgeCount, 0);
    const totalDew = dewdrops.reduce((s, d) => s + d.vineBonus, 0);
    const minBudgetNeeded = totalEdges - totalDew;

    const candidate: LevelData = {
      id,
      title,
      chapter,
      hint: includeGiant
        ? 'Enclose any 2×2 giant flower completely and match each Harmony number.'
        : 'Plan your loop partitions carefully to match every Harmony bud within the vine budget.',
      mode,
      cols,
      rows,
      flowers,
      dewdrops,
      obstacles,
      requiredFlowerCount: flowers.length,
      maxLoops: solutionLoops.length,
      vineBudget: Math.max(4, minBudgetNeeded),
      threeStarMinLoopsRemaining: 0,
      threeStarMinVineRemaining: 0,
      expectedSolution: solutionLoops.map((l) => ({ points: l.points })),
    };

    const report = validateLevel(candidate);
    if (report.valid) {
      return candidate;
    }
  }

  // Deterministic fallback guaranteed valid
  return {
    id,
    title,
    chapter,
    hint: 'Enclose the giant bud with its companion and separate the solitary bud.',
    mode,
    cols: 5,
    rows: 5,
    flowers: [
      { col: 1, row: 1, spanCols: 2, spanRows: 2, requiredGroupSize: 2 },
      { col: 3, row: 2, requiredGroupSize: 2 },
      { col: 1, row: 3, requiredGroupSize: 1 },
    ],
    dewdrops: [],
    obstacles: [{ col: 3, row: 1 }],
    requiredFlowerCount: 3,
    maxLoops: 2,
    vineBudget: 14,
    threeStarMinLoopsRemaining: 0,
    threeStarMinVineRemaining: 0,
    expectedSolution: [
      {
        points: [
          { x: 1, y: 1 },
          { x: 2, y: 1 },
          { x: 3, y: 1 },
          { x: 3, y: 2 },
          { x: 4, y: 2 },
          { x: 4, y: 3 },
          { x: 3, y: 3 },
          { x: 2, y: 3 },
          { x: 1, y: 3 },
          { x: 1, y: 2 },
          { x: 1, y: 1 },
        ],
      },
      {
        points: [
          { x: 1, y: 3 },
          { x: 2, y: 3 },
          { x: 2, y: 4 },
          { x: 1, y: 4 },
          { x: 1, y: 3 },
        ],
      },
    ],
  };
}

export function generateDailyGarden(dateKey = getTodayDateKey()): LevelData {
  const seed = hashString(`bloombound-daily-${dateKey}`);
  return generateProceduralLevel({
    id: 301,
    title: `Daily Garden · ${dateKey}`,
    chapter: 'Daily Seed',
    mode: 'DAILY_SEED',
    cols: 6,
    rows: 6,
    regionCount: 4,
    includeGiant: true,
    seed,
  });
}

const ENDLESS_TITLES = [
  'Sunlit Trellis',
  'Verdant Courtyard',
  'Peony Arbor',
  'Dewdrop Glade',
  'Clover Lattice',
  'Botanist’s Alcove',
  'Mossy Terrace',
  'Glasshouse Bloom',
];

export function generateEndlessGarden(
  preset: EndlessPreset,
  customSeed?: number
): LevelData {
  const seed = customSeed ?? Math.floor(Math.random() * 9000000) + 100000;
  const title = ENDLESS_TITLES[seed % ENDLESS_TITLES.length];

  if (preset === 'SPROUT_5X5') {
    return generateProceduralLevel({
      id: 400 + (seed % 900),
      title,
      chapter: 'Endless 5×5',
      mode: 'ENDLESS',
      cols: 5,
      rows: 5,
      regionCount: 3,
      includeGiant: false,
      seed,
    });
  }

  if (preset === 'GIANT_BLOOM') {
    return generateProceduralLevel({
      id: 400 + (seed % 900),
      title,
      chapter: 'Giant Endless 6×6',
      mode: 'ENDLESS',
      cols: 6,
      rows: 6,
      regionCount: 4,
      includeGiant: true,
      seed,
    });
  }

  return generateProceduralLevel({
    id: 400 + (seed % 900),
    title,
    chapter: 'Endless 6×6',
    mode: 'ENDLESS',
    cols: 6,
    rows: 6,
    regionCount: 4,
    includeGiant: false,
    seed,
  });
}
