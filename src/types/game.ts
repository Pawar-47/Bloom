export type FlowerSpecies =
  | 'PEONY'           // Pink (#FF6B9D)
  | 'SUNFLOWER'       // Golden Yellow (#FBBF24)
  | 'POPPY'           // Scarlet Red (#EF4444)
  | 'ORCHID'          // Royal Purple (#A855F7)
  | 'BLUEBELL'        // Sky Cyan (#38BDF8)
  | 'CLOVER'          // Jade Emerald (#10B981)
  | 'PRISMATIC'       // Rainbow Wild
  | 'PRISMATIC_LOTUS'; // Rainbow Wild Catalyst

export type CellKind = 'FLOWER' | 'DEWDROP' | 'POLLINATOR' | 'BRAMBLE' | 'ROCK' | 'WEED' | 'POT' | 'STONE' | 'NONE';

export interface GridIntersection {
  x: number; // 0 .. cols
  y: number; // 0 .. rows
}

export interface CellCoord {
  col: number; // 0 .. cols - 1
  row: number; // 0 .. rows - 1
}

export interface GardenCell {
  id: string;
  col: number;
  row: number;
  kind: CellKind;
  species: FlowerSpecies;
  isBloomed: boolean;
  bloomProgress: number; // 0.0 = tight bud, 1.0 = radiant blossom
  hp: number;            // For brambles (default 2)
  armor?: number;        // Extra calyx husk layers (1 = armored bud requiring 2 awakenings or surge)
  wobble: number;        // Idle gentle sway
  isEnclosed?: boolean;  // Transient highlight when loop is closed
}

export type SynergyType =
  | 'MONOCULTURE'        // 3+ flowers of matching species -> Solar Wave
  | 'HARMONIC_TRIAD'     // 3 different species -> Sacred Triad bonus
  | 'DEWDROP_COLLECTED'  // Enclosed dewdrop -> +6 vine hydration & +2 next-loop reach
  | 'POLLINATOR_FREED'   // Enclosed bee/butterfly -> blooms 3 distant buds
  | 'BRAMBLE_PURIFIED'   // Bramble enclosed with radiant flowers -> cleansed
  | 'ROW_SWEEP'          // Completing an entire horizontal garden row -> Sunlit Row Sweep
  | 'COLUMN_SWEEP';      // Completing an entire vertical garden column -> Verdant Column Sweep

export type JubilationWord = 'Nice!' | 'Lovely!' | 'Radiant!' | 'Magnificent!';

export interface LoopSynergyEvent {
  type: SynergyType;
  title: string;
  bonusPoints: number;
  affectedCoords: CellCoord[];
}

export interface BloomboundEvent {
  loopPath: GridIntersection[];
  edgeCount: number;
  enclosedCells: CellCoord[];
  newlyBloomed: CellCoord[];
  cascadeBloomed?: CellCoord[];
  synergies: LoopSynergyEvent[];
  pointsEarned: number;
  vineBonusGained: number;
  reachBonusGained?: number;
  comboMultiplier?: number;
  jubilationWord?: JubilationWord;
  boosterEvent?: boolean;
  beeFlightPaths?: Array<{ from: CellCoord; to: CellCoord }>;
  waterSplashes?: CellCoord[];
  resproutedCoords?: CellCoord[];
}

export type GoalType =
  | 'BLOOM_SPECIES'
  | 'PURIFY_BRAMBLE'
  | 'FREE_POLLINATOR'
  | 'REACH_SCORE'
  | 'COLLECT_FLOWER'
  | 'CLEAR_WEEDS'
  | 'BREAK_POTS';

export interface LevelGoal {
  type: GoalType;
  species?: FlowerSpecies;
  flowerType?: FlowerSpecies;
  target: number;
  current: number;
}

export interface LevelDefinition {
  id: number;
  world: number;
  chapter: string;
  title: string;
  cols: number;
  rows: number;
  loopBudget: number;       // e.g. 5-8 loops
  vineBudget: number;       // total vine length pool
  maxLoopSpan?: number;     // max edges allowed in a single loop (prevents circling whole board)
  moves?: number;
  targetScore: number;
  starScores: [number, number, number];
  availableSpecies: FlowerSpecies[];
  availableColors?: FlowerSpecies[];
  initialObstacles?: Array<{
    col: number;
    row: number;
    kind?: CellKind;
    type?: CellKind;
    hp?: number;
    armor?: number;
  }>;
  goals: LevelGoal[];
  hint: string;
  unlockFeature?: {
    badge: string;
    title: string;
    detail: string;
  };
}

export type BoosterType =
  | 'SHEARS'
  | 'SUNBEAM_FLUTE'
  | 'POLLINATOR_HIVE'
  | 'SPRING_DEW'
  | 'BEE_SWARM'
  | 'PRISMATIC_NECTAR'
  | 'DEW_SPLASH';

export interface BoosterInventory {
  SHEARS: number;
  SUNBEAM_FLUTE?: number;
  POLLINATOR_HIVE?: number;
  SPRING_DEW?: number;
  BEE_SWARM?: number;
  PRISMATIC_NECTAR?: number;
  DEW_SPLASH?: number;
}

export interface LevelScoreRecord {
  completed: boolean;
  stars: number;
  highScore: number;
  bestLoopsRemaining?: number;
  bestVineRemaining?: number;
}

export interface PlayerProgress {
  highestUnlockedLevel: number;
  coins: number;
  lives: number;
  maxLives: number;
  boosters: BoosterInventory;
  levels: Record<number, LevelScoreRecord>;
  soundEnabled: boolean;
  musicEnabled: boolean;
  hapticsEnabled: boolean;
  lastDailyDate?: string;
  endlessHighScore: number;
  starChestsClaimed?: number[];
  lastSpinDate?: string;
  lastLifeLostTime?: number;
  // Legacy compatibility fields
  meadowLevels: Record<number, LevelScoreRecord>;
  dailyCompletedDates: string[];
  endlessSolvedCount: number;
  zenCompletedCount: number;
}

export type GameScreen =
  | 'SPLASH'
  | 'WORLD_MAP'
  | 'PLAYING'
  | 'PRE_LEVEL'
  | 'VICTORY'
  | 'GAME_OVER'
  | 'SETTINGS'
  | 'FIELD_GUIDE';

// Legacy compatibility exports
export type FlowerType = FlowerSpecies;
export type SpecialTileType = 'NONE' | 'DEWDROP' | 'SUNBURST_BOMB' | 'BEE';
export type ObstacleType = 'NONE' | 'WEED' | 'POT' | 'STONE';
export interface GridCoord { col: number; row: number; }
export interface GridPoint { x: number; y: number; }
export type FlowerVariety = 'tulip' | 'daisy' | 'anemone' | 'buttercup' | 'lavender' | 'peony' | 'sunflower' | 'lotus';
export interface DewdropEntity { col: number; row: number; vineBonus: number; collected: boolean; }
export interface FlowerEntity {
  col: number;
  row: number;
  spanCols: number;
  spanRows: number;
  variety: FlowerVariety;
  petalColor: string;
  centerColor: string;
  requiredGroupSize: number | null;
  state: 'BUD' | 'BLOOMING' | 'BLOOMED';
  bloomProgress: number;
}
export interface ObstacleEntity { col: number; row: number; kind: string; variant: number; }
export interface CompletedVineLoop {
  points: GridPoint[];
  edgeCount: number;
  enclosedCells: CellCoord[];
  bloomedFlowerCoords: CellCoord[];
  collectedDewdropCoords: CellCoord[];
  vineBonusGained: number;
}
export interface LoopValidationResult {
  valid: boolean;
  reason?: string;
  message?: string;
  edgeCount: number;
  enclosedCells: CellCoord[];
  enclosedUnbloomedFlowers: CellCoord[];
  enclosedAllFlowersCount?: number;
  enclosedObstacles?: CellCoord[];
  enclosedDewdrops: DewdropEntity[];
  vineBonusGained: number;
}
export type GameMode = 'CLASSIC' | 'FULL_MEADOW' | 'DAILY_SEED' | 'ENDLESS' | 'ZEN_GARDEN';
export interface FlowerSpec { col: number; row: number; requiredGroupSize?: number | null; spanCols?: number; spanRows?: number; }
export interface DewdropSpec { col: number; row: number; bonus?: number; vineBonus: number; }
export interface LevelData {
  id: number;
  title: string;
  chapter: string;
  hint?: string;
  cols: number;
  rows: number;
  flowers: FlowerSpec[];
  obstacles: CellCoord[];
  dewdrops: DewdropSpec[];
  requiredFlowerCount: number;
  maxLoops: number;
  vineBudget: number;
  threeStarMinLoopsRemaining: number;
  threeStarMinVineRemaining: number;
  mode?: GameMode;
  isZen?: boolean;
  expectedSolution?: any;
}
export interface LevelProgress {
  completed: boolean;
  stars: number;
  bestVineRemaining?: number;
  bestLoopsRemaining?: number;
}
export interface BoardCell {
  id: string;
  col: number;
  row: number;
  flowerType: FlowerType;
  special: SpecialTileType;
  obstacle: ObstacleType;
  obstacleHp: number;
  scale: number;
  offsetY: number;
  wobble: number;
  isLoopEnclosed?: boolean;
}
export interface BloomEvent {
  coords: GridCoord[];
  color: FlowerType;
  isLoop: boolean;
  enclosedCoords: GridCoord[];
  comboMultiplier: number;
  pointsEarned: number;
}
