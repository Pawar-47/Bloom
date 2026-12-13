import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Coins, Compass, Heart, Lock, Sprout, Star } from 'lucide-react';
import { LEVEL_CATALOG } from '../levels/levelCatalog';
import { PlayerProgress } from '../types/game';

interface WorldMapScreenProps {
  progress: PlayerProgress;
  onSelectLevel: (levelId: number) => void;
  onBack: () => void;
}

interface BiomeChapter {
  world: number;
  name: string;
  subtitle: string;
  woodTint: string;
  accentHex: string;
}

const MAP_WIDTH = 440;
const MAP_HEIGHT = 2560;

const SAGA_CONSERVATORY_SRC = '/src/assets/images/saga_conservatory_panorama_hd_1797158367296.jpg';
const SAGA_VALLEY_SRC = '/src/assets/images/hd_saga_world_backdrop_1797157732876.jpg';
const SAGA_MEADOW_SRC = '/src/assets/images/saga_meadow_panorama_hd_1797158365448.jpg';
const HUD_WOOD_SRC = '/src/assets/images/hud_carved_wood_plank_hd_1797158366644.jpg';

const CHAPTERS: BiomeChapter[] = [
  {
    world: 5,
    name: 'Crystal Conservatory',
    subtitle: 'Levels 21–25',
    woodTint: '#254C35',
    accentHex: '#86EFAC',
  },
  {
    world: 4,
    name: 'Lotus Pond',
    subtitle: 'Levels 16–20',
    woodTint: '#1F5349',
    accentHex: '#7DD3FC',
  },
  {
    world: 3,
    name: 'Crimson Fields',
    subtitle: 'Levels 11–15',
    woodTint: '#6B2E22',
    accentHex: '#FCA5A5',
  },
  {
    world: 2,
    name: 'Golden Terraces',
    subtitle: 'Levels 6–10',
    woodTint: '#6C471E',
    accentHex: '#FDE047',
  },
  {
    world: 1,
    name: 'Sakura Glen',
    subtitle: 'Levels 1–5',
    woodTint: '#3B5C34',
    accentHex: '#F9A8D4',
  },
];

interface MapPoint {
  levelId: number;
  x: number;
  y: number;
}

function getNodeY(levelId: number): number {
  const idx = levelId - 1;
  const chapterIdx = Math.floor(idx / 5);
  // Spacious 82u pitch within chapters + 68u extra breathing room for chapter timber signposts
  return MAP_HEIGHT - 125 - idx * 82 - chapterIdx * 68;
}

function buildSmoothSvgPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = Math.min(points.length - 1, i + 2);
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (points[p3].x - p1.x) / 6;
    const cp2y = p2.y - (points[p3].y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export const WorldMapScreen: React.FC<WorldMapScreenProps> = ({
  progress,
  onSelectLevel,
  onBack,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeNodeRef = useRef<HTMLButtonElement | null>(null);
  const [showJumpToCurrent, setShowJumpToCurrent] = useState(false);

  const totalStars = Object.values(progress.levels).reduce(
    (acc, cur) => acc + (cur.stars || 0),
    0
  );

  // S-curve aligned organically with the painted cobblestone trails across all 3 scenic panoramas
  const levelPoints: MapPoint[] = useMemo(() => {
    return LEVEL_CATALOG.map((lvl) => {
      const idx = lvl.id - 1;
      const y = getNodeY(lvl.id);
      const wave = Math.sin(idx * 0.92 + 0.45) * 92;
      const x = MAP_WIDTH * 0.5 + wave;
      return { levelId: lvl.id, x, y };
    });
  }, []);

  // Timber episode signposts positioned strictly in the 150u inter-chapter gaps
  const chapterGatePositions = useMemo(() => {
    return [
      { world: 1, y: MAP_HEIGHT - 44 },
      { world: 2, y: (getNodeY(5) + getNodeY(6)) * 0.5 },
      { world: 3, y: (getNodeY(10) + getNodeY(11)) * 0.5 },
      { world: 4, y: (getNodeY(15) + getNodeY(16)) * 0.5 },
      { world: 5, y: (getNodeY(20) + getNodeY(21)) * 0.5 },
    ];
  }, []);

  const fullRoadPath = useMemo(() => buildSmoothSvgPath(levelPoints), [levelPoints]);

  const unlockedPoints = useMemo(() => {
    const count = Math.min(levelPoints.length, Math.max(1, progress.highestUnlockedLevel));
    return levelPoints.slice(0, count);
  }, [levelPoints, progress.highestUnlockedLevel]);

  const clearedRoadPath = useMemo(() => buildSmoothSvgPath(unlockedPoints), [unlockedPoints]);

  const scrollToActiveLevel = (behavior: ScrollBehavior = 'smooth') => {
    if (activeNodeRef.current) {
      activeNodeRef.current.scrollIntoView({ behavior, block: 'center' });
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      scrollToActiveLevel('auto');
    }, 55);
    return () => window.clearTimeout(timer);
  }, []);

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    const node = activeNodeRef.current;
    if (!container || !node) return;
    const cRect = container.getBoundingClientRect();
    const nRect = node.getBoundingClientRect();
    const isOffscreen = nRect.bottom < cRect.top + 80 || nRect.top > cRect.bottom - 80;
    setShowJumpToCurrent(isOffscreen);
  };

  const scrollToChapter = (world: number) => {
    const firstLevelOfWorld = (world - 1) * 5 + 1;
    const targetY = getNodeY(firstLevelOfWorld);
    const container = scrollContainerRef.current;
    if (!container) return;
    const scale = container.scrollHeight / MAP_HEIGHT;
    const scrollTarget = Math.max(0, targetY * scale - container.clientHeight * 0.55);
    container.scrollTo({ top: scrollTarget, behavior: 'smooth' });
  };

  const activeChapter =
    CHAPTERS.find(
      (c) => Math.ceil(progress.highestUnlockedLevel / 5) === c.world
    ) ?? CHAPTERS[CHAPTERS.length - 1];

  return (
    <div className="relative w-full h-full flex flex-col bg-[#1D3222] font-sans overflow-hidden">
      {/* HD Carved Wood & Brass Saga Top Header */}
      <header
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(64,37,18,0.88), rgba(45,25,11,0.92)), url(${HUD_WOOD_SRC})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
        className="relative z-30 w-full px-3.5 py-2.5 border-b-[3px] border-[#331B0A] flex items-center justify-between shadow-[0_6px_18px_rgba(12,18,12,0.45)] shrink-0"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            aria-label="Back to Main Menu"
            className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#FAF2E1] to-[#DFCCA9] border-2 border-[#FFFDF7] border-b-[4px] border-b-[#8A6740] flex items-center justify-center text-[#3B220B] hover:brightness-105 active:scale-95 transition shadow-md shrink-0"
          >
            <ArrowLeft size={18} strokeWidth={2.6} />
          </button>
          <div className="min-w-0">
            <h1 className="text-base font-extrabold font-display text-[#FFF8E8] leading-tight drop-shadow-xs truncate">
              Garden Trail
            </h1>
            <p className="text-[11px] font-semibold text-[#EAD5AF] leading-tight truncate">
              {activeChapter.name} · Level {progress.highestUnlockedLevel}/{LEVEL_CATALOG.length}
            </p>
          </div>
        </div>

        {/* Carved Dark-Oak Resource Plaque */}
        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#271509]/85 border border-[#8E6237] shadow-inner text-xs font-extrabold text-[#FFF7E2] tabular-nums shrink-0">
          <span className="flex items-center gap-1 whitespace-nowrap">
            <Heart size={14} className="text-[#F87171] fill-[#EF4444]" />
            {progress.lives}/{progress.maxLives}
          </span>
          <span className="text-[#785330]" aria-hidden="true">|</span>
          <span className="flex items-center gap-1 whitespace-nowrap">
            <Coins size={14} className="text-[#FCD34D] fill-[#F59E0B]" />
            {progress.coins}
          </span>
          <span className="text-[#785330]" aria-hidden="true">|</span>
          <span className="flex items-center gap-1 whitespace-nowrap">
            <Star size={14} className="text-[#FDE047] fill-[#FACC15]" />
            {totalStars}
          </span>
        </div>
      </header>

      {/* Chapter Quick-Travel Ribbon */}
      <nav
        aria-label="Garden Chapters"
        className="relative z-20 w-full px-2.5 py-1.5 bg-[#362010] border-b border-[#5B381E] flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto shrink-0 shadow-sm"
      >
        {[...CHAPTERS].reverse().map((ch) => {
          const isActiveChap = activeChapter.world === ch.world;
          return (
            <button
              key={ch.world}
              onClick={() => scrollToChapter(ch.world)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 transition active:scale-95 ${
                isActiveChap
                  ? 'bg-gradient-to-b from-[#F5C75B] to-[#C8841B] text-[#3B220B] border border-[#FFF3D1] shadow-xs'
                  : 'bg-[#4E301A] text-[#EFE0C3] hover:bg-[#5E3A20] border border-[#754A2A]'
              }`}
            >
              {ch.world}. {ch.name}
            </button>
          );
        })}
      </nav>

      {/* Continuous Scrollable Full-Bleed 2.5D Candy-Crush-Style Painterly World Map */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden flex justify-center bg-[#182B1D]"
      >
        <div
          className="relative w-full max-w-[460px] shrink-0 shadow-[0_0_50px_rgba(0,0,0,0.65)] overflow-hidden"
          style={{ aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}` }}
        >
          {/* Layer 1 (Top Summit · Worlds 4–5): Crystal Conservatory Glasshouse, Koi & Lotus Pond, Crimson Villa */}
          <img
            src={SAGA_CONSERVATORY_SRC}
            alt="Crystal Conservatory and Lotus Pond"
            referrerPolicy="no-referrer"
            className="absolute top-0 left-0 w-full object-cover pointer-events-none select-none"
            style={{
              height: '36%',
              maskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
            }}
          />

          {/* Layer 2 (Mid Terraces · Worlds 2–3): Stone Arch Bridge, Golden Wildflower Valley, Winding Brook */}
          <img
            src={SAGA_VALLEY_SRC}
            alt="Golden Terraces and Brook Valley"
            referrerPolicy="no-referrer"
            className="absolute left-0 w-full object-cover pointer-events-none select-none"
            style={{
              top: '30%',
              height: '42%',
              maskImage: 'linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)',
            }}
          />

          {/* Layer 3 (Base Meadow · Worlds 1–2): Sakura Blossom Glen, Arched Footbridge, Sunflower Fields, Windmill */}
          <img
            src={SAGA_MEADOW_SRC}
            alt="Sakura Glen and Sunflower Meadow"
            referrerPolicy="no-referrer"
            className="absolute bottom-0 left-0 w-full object-cover pointer-events-none select-none"
            style={{
              height: '34%',
              maskImage: 'linear-gradient(to bottom, transparent 0%, black 14%, black 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 14%, black 100%)',
            }}
          />

          {/* Subtle Warm Sunlight & Edge Vignette Scrim (keeps full vivid colors intact while boosting node contrast) */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at 50% 50%, rgba(255,250,235,0.03) 55%, rgba(16,28,18,0.28) 100%)',
            }}
          />

          {/* Subtle Candy-Crush-Style Glowing Sugar/Stepping-Stone Dot Path (preserves bridges, pond & trees!) */}
          <svg
            viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
            className="absolute inset-0 w-full h-full block pointer-events-none z-10"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <filter id="trailGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#1D1206" floodOpacity="0.65" />
              </filter>
            </defs>

            <g filter="url(#trailGlow)">
              {/* Soft outer translucent guide track */}
              <path
                d={fullRoadPath}
                fill="none"
                stroke="#3A2510"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray="1 18"
                opacity="0.52"
              />
              {/* Ivory pebble stepping stones for upcoming trail */}
              <path
                d={fullRoadPath}
                fill="none"
                stroke="#FFF7E2"
                strokeWidth="7.5"
                strokeLinecap="round"
                strokeDasharray="1 18"
                opacity="0.92"
              />
              {/* Warm sunlit gold glowing trail for conquered levels */}
              {unlockedPoints.length > 1 && (
                <>
                  <path
                    d={clearedRoadPath}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="11"
                    strokeLinecap="round"
                    strokeDasharray="1 18"
                    opacity="0.55"
                  />
                  <path
                    d={clearedRoadPath}
                    fill="none"
                    stroke="#FEF08A"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeDasharray="1 18"
                    opacity="1"
                  />
                </>
              )}
            </g>
          </svg>

          {/* Carved Timber Episode Signposts centered cleanly inside Inter-Chapter Gaps */}
          {chapterGatePositions.map((gate) => {
            const ch = CHAPTERS.find((c) => c.world === gate.world);
            if (!ch) return null;
            const topPercent = (gate.y / MAP_HEIGHT) * 100;
            return (
              <div
                key={`banner-${ch.world}`}
                style={{
                  top: `${topPercent}%`,
                  backgroundImage: `linear-gradient(180deg, rgba(46,27,12,0.72), rgba(32,18,7,0.82)), url(${HUD_WOOD_SRC})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
                className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 z-15 px-4 py-1.5 rounded-2xl border-2 border-[#E5C17B] border-b-[4px] border-b-[#5B3516] shadow-[0_8px_18px_rgba(14,10,5,0.52)] flex items-center gap-2 pointer-events-none whitespace-nowrap"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: ch.accentHex }}
                />
                <span className="text-[12px] font-extrabold font-display tracking-wide text-[#FFF8E6] drop-shadow-xs">
                  {ch.world}. {ch.name}
                </span>
                <span className="text-[#C8A676] text-[10px]" aria-hidden="true">·</span>
                <span className="text-[10px] font-bold text-[#EBD7B4]">{ch.subtitle}</span>
              </div>
            );
          })}

          {/* Glossy 3D Candy Crush Saga Level Medallions */}
          {levelPoints.map((pt) => {
            const lvl = LEVEL_CATALOG[pt.levelId - 1];
            const isUnlocked = lvl.id <= progress.highestUnlockedLevel;
            const isCurrent = lvl.id === progress.highestUnlockedLevel;
            const isCleared = lvl.id < progress.highestUnlockedLevel;
            const record = progress.levels[lvl.id];
            const stars = record?.stars ?? 0;

            const leftPct = (pt.x / MAP_WIDTH) * 100;
            const topPct = (pt.y / MAP_HEIGHT) * 100;

            return (
              <div
                key={lvl.id}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center"
              >
                {/* Floating Botanical Player Crest above Current Active Node */}
                {isCurrent && (
                  <div className="absolute -top-8 flex flex-col items-center pointer-events-none animate-bounce">
                    <div className="px-2 py-0.5 rounded-lg bg-gradient-to-b from-[#FFFDF7] to-[#F3E2BA] border-2 border-[#D4921D] text-[#45270A] font-extrabold text-[10px] leading-tight shadow-md flex items-center gap-1 whitespace-nowrap">
                      <Sprout size={11} className="text-[#267339]" />
                      <span>Play</span>
                    </div>
                    <div className="w-2 h-2 bg-[#F3E2BA] border-r-2 border-b-2 border-[#D4921D] rotate-45 -mt-1" />
                  </div>
                )}

                {/* Equalized 44px Glossy Candy Crush Medallion */}
                <button
                  ref={isCurrent ? activeNodeRef : null}
                  disabled={!isUnlocked}
                  onClick={() => isUnlocked && onSelectLevel(lvl.id)}
                  aria-label={`Level ${lvl.id}: ${lvl.title}`}
                  className={`relative w-11 h-11 rounded-full flex items-center justify-center font-bold transition-transform duration-150 overflow-hidden ${
                    isCurrent
                      ? 'bg-gradient-to-b from-[#FFE680] via-[#F2A622] to-[#C66F08] border-[2.5px] border-[#FFFDF7] border-b-[5px] border-b-[#7A3F02] text-[#3B1E05] shadow-[0_8px_18px_rgba(45,25,5,0.65)] ring-4 ring-[#FDE047]/60 hover:scale-108 active:scale-95'
                      : isCleared
                      ? 'bg-gradient-to-b from-[#6ED67D] via-[#2C9B47] to-[#1A652E] border-[2.5px] border-[#FFFDF7] border-b-[5px] border-b-[#0E401B] text-[#FFFDF7] shadow-[0_6px_14px_rgba(12,28,16,0.55)] hover:scale-106 active:scale-95'
                      : 'bg-gradient-to-b from-[#9CA3AF] via-[#6B7280] to-[#4B5563] border-2 border-[#E5E7EB] border-b-[5px] border-b-[#374151] text-[#F3F4F6] cursor-not-allowed shadow-[0_5px_10px_rgba(15,20,25,0.45)]'
                  }`}
                >
                  {/* Specular Candy Glass Dome Crescent */}
                  <span
                    aria-hidden="true"
                    className="absolute top-0.5 left-1.5 right-1.5 h-3.5 rounded-full bg-white/40 pointer-events-none"
                  />
                  {isUnlocked ? (
                    <span className="relative z-10 text-[14px] font-black leading-none tabular-nums drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]">
                      {lvl.id}
                    </span>
                  ) : (
                    <Lock size={14} strokeWidth={2.5} className="relative z-10 opacity-95" />
                  )}
                </button>

                {/* Tight 3-Star Ribbon Hugging Medallion Base */}
                {isUnlocked && (
                  <div className="relative z-10 flex items-center gap-0.5 -mt-1.5 px-1.5 py-0.5 rounded-full bg-[#2C180B]/95 border border-[#D4AF6A] shadow-sm pointer-events-none">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        size={8.5}
                        className={
                          s <= stars
                            ? 'text-[#FCD34D] fill-[#FBBF24]'
                            : 'text-[#6E5B47] fill-transparent'
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Compass Button to Jump Back to Current Level */}
      {showJumpToCurrent && (
        <button
          onClick={() => scrollToActiveLevel('smooth')}
          className="fixed bottom-5 right-5 z-30 px-4 py-2.5 rounded-2xl bg-gradient-to-b from-[#F5C75B] to-[#C8841B] text-[#3B220B] border-2 border-[#FFF3D1] border-b-[4px] border-b-[#875209] shadow-2xl font-extrabold text-xs flex items-center gap-2 hover:brightness-105 active:scale-95 transition"
        >
          <Compass size={15} />
          <span>Level {progress.highestUnlockedLevel}</span>
        </button>
      )}
    </div>
  );
};
