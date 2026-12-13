import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Flower2,
  Infinity as InfinityIcon,
  Lock,
  Shuffle,
  Sparkles,
  Star,
} from 'lucide-react';
import { EndlessPreset, getTodayDateKey } from '../levels/proceduralGenerator';
import { LevelData, LevelProgress, PlayerProgress } from '../types/game';

export type MapTab = 'CAMPAIGN' | 'FULL_MEADOW' | 'DAILY_ENDLESS' | 'ZEN';

interface LevelSelectionProps {
  levels: LevelData[];
  meadowLevels: LevelData[];
  zenLevels: LevelData[];
  progress: PlayerProgress;
  initialTab?: MapTab;
  onSelectLevel: (levelId: number) => void;
  onSelectMeadowLevel: (levelId: number) => void;
  onPlayDaily: () => void;
  onPlayEndless: (preset: EndlessPreset) => void;
  onSelectZenLevel: (levelId: number) => void;
  onBack: () => void;
}

const CHAPTER_ART: Record<string, { img: string; gradient: string; accent: string; subtitle: string }> = {
  'First Sprouts': {
    img: '/src/assets/images/chapter_first_sprouts_1797076919734.jpg',
    gradient: 'from-[#3D7246] to-[#244A2D]',
    accent: '#E8738E',
    subtitle: 'Stone archways & morning buds',
  },
  'Harmony Buds': {
    img: '/src/assets/images/chapter_harmony_buds_1797076920590.jpg',
    gradient: 'from-[#5A7B56] to-[#2F4F36]',
    accent: '#9C7CD8',
    subtitle: 'Counted pairs & twin planters',
  },
  'Morning Dew': {
    img: '/src/assets/images/chapter_morning_dew_1797076918480.jpg',
    gradient: 'from-[#2D758A] to-[#1D4B59]',
    accent: '#41B4DA',
    subtitle: 'Crystal droplets & bonus vines',
  },
  'Tangled Hedges': {
    img: '/src/assets/images/chapter_tangled_hedges_1797076921288.jpg',
    gradient: 'from-[#446D40] to-[#264226]',
    accent: '#F2B93B',
    subtitle: 'Stepping stones & winding hedges',
  },
  'Master Botanist': {
    img: '/src/assets/images/chapter_master_botanist_1797076920566.jpg',
    gradient: 'from-[#616C45] to-[#323F26]',
    accent: '#EC6E5B',
    subtitle: 'Victorian glasshouse trials',
  },
  'Giant Blossoms': {
    img: '/src/assets/images/chapter_giant_blossoms_1797076919389.jpg',
    gradient: 'from-[#7A5164] to-[#392B3D]',
    accent: '#E56D8D',
    subtitle: '2×2 giant peonies & 6×6 gardens',
  },
  'Full Meadow': {
    img: '/src/assets/images/chapter_giant_blossoms_1797076919389.jpg',
    gradient: 'from-[#3A7447] to-[#214B2C]',
    accent: '#6CBF72',
    subtitle: 'Fill every open soil tile with blooms',
  },
  'Zen Conservatory': {
    img: '/src/assets/images/chapter_master_botanist_1797076920566.jpg',
    gradient: 'from-[#4E7A65] to-[#2B4E3F]',
    accent: '#82C7A5',
    subtitle: 'No limits—just peaceful vine weaving',
  },
};

const NODE_COLORS = ['#E8738E', '#F2B93B', '#9C7CD8', '#EC6E5B', '#5C9BE6'];

const ChapterBanner: React.FC<{
  title: string;
  chapterIndex?: number;
  solvedCount?: number;
  totalCount?: number;
  badgeText?: string;
}> = ({ title, chapterIndex, solvedCount, totalCount, badgeText }) => {
  const [imgErr, setImgErr] = useState(false);
  const art = CHAPTER_ART[title] ?? CHAPTER_ART['First Sprouts'];
  const pct =
    solvedCount !== undefined && totalCount
      ? Math.round((solvedCount / totalCount) * 100)
      : 0;

  return (
    <div className="relative w-full h-32 sm:h-36 rounded-2xl overflow-hidden border border-[#CFC3AA] shadow-[0_6px_18px_rgba(24,42,28,0.12)]">
      {!imgErr ? (
        <img
          src={art.img}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgErr(true)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className={`absolute inset-0 bg-gradient-to-br ${art.gradient}`} />
      )}

      {/* Rich bottom scrim for guaranteed contrast */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(18,34,22,0.12) 0%, rgba(18,34,22,0.45) 55%, rgba(16,32,20,0.88) 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col justify-end h-full p-4 text-[#FAF6EE]">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold tracking-wider uppercase text-[#DCE9D8]">
              {chapterIndex !== undefined ? `Chapter 0${chapterIndex + 1}` : art.subtitle}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight text-white">
              {title}
            </h2>
            <p className="text-xs text-[#E4ECE0]/90 mt-0.5">{art.subtitle}</p>
          </div>

          {solvedCount !== undefined && totalCount !== undefined ? (
            <div className="text-right shrink-0">
              <div className="text-xs font-bold text-white tabular-nums">
                {solvedCount}/{totalCount} Solved
              </div>
              <div className="mt-1.5 w-24 h-1.5 rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#8CE08A] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ) : badgeText ? (
            <div className="text-xs font-bold text-[#F8E7A2] tabular-nums whitespace-nowrap">
              {badgeText}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

interface TrailNodeProps {
  level: LevelData;
  index: number;
  unlocked: boolean;
  record?: LevelProgress;
  onClick: () => void;
}

const TrailNode: React.FC<TrailNodeProps> = ({
  level,
  index,
  unlocked,
  record,
  onClick,
}) => {
  const completed = Boolean(record?.completed);
  const stars = record?.stars ?? 0;
  const isCurrentNext = unlocked && !completed;
  const petalColor = NODE_COLORS[(level.id + index) % NODE_COLORS.length];
  const hasGiant = level.flowers.some((f) => (f.spanCols ?? 1) > 1);

  return (
    <button
      type="button"
      disabled={!unlocked}
      onClick={onClick}
      className={`group relative flex flex-col items-center p-2 rounded-2xl transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-[#2E6B40] ${
        unlocked ? 'hover:-translate-y-0.5 active:scale-95 cursor-pointer' : 'cursor-not-allowed'
      }`}
    >
      {/* Botanical Medallion Node */}
      <div
        className={`relative flex items-center justify-center w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full border-2 transition-all ${
          completed
            ? 'bg-[#F8FBF5] border-[#4A8D56] shadow-[0_6px_14px_rgba(38,88,48,0.18)]'
            : isCurrentNext
            ? 'bg-[#FFFDF7] border-[#2B6E40] ring-4 ring-[#6CBF72]/30 shadow-[0_8px_20px_rgba(43,110,64,0.25)]'
            : unlocked
            ? 'surface-porcelain border-[#C8BFAA] shadow-sm'
            : 'bg-[#E9E3D4] border-[#D2CAB8] opacity-75'
        }`}
      >
        {/* Decorative blooming flower rosette SVG inside completed medallions */}
        {completed && (
          <svg
            viewBox="0 0 64 64"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <ellipse
                key={deg}
                cx="32"
                cy="14"
                rx="7"
                ry="11"
                fill={petalColor}
                fillOpacity="0.22"
                transform={`rotate(${deg} 32 32)`}
              />
            ))}
          </svg>
        )}

        <span
          className={`relative z-10 font-display text-xl font-bold tabular-nums ${
            unlocked ? 'text-[#1B3724]' : 'text-[#89857A]'
          }`}
        >
          {unlocked ? level.id : <Lock className="w-5 h-5 text-[#8D897E]" />}
        </span>

        {/* Completed check badge or Giant Bloom marker */}
        {completed ? (
          <span className="absolute -top-1 -right-1 flex items-center justify-center w-5 h-5 rounded-full bg-[#2E6B40] text-white border border-white shadow-sm">
            <Check className="w-3 h-3 stroke-[2.8]" />
          </span>
        ) : hasGiant && unlocked ? (
          <span
            title="Includes 2×2 Giant Flower"
            className="absolute -top-1 -right-1 flex items-center justify-center w-5 h-5 rounded-full bg-[#E56D8D] text-white border border-white shadow-sm"
          >
            <Flower2 className="w-3 h-3" />
          </span>
        ) : null}
      </div>

      {/* Star arc */}
      <div className="flex items-center gap-0.5 mt-1.5">
        {[1, 2, 3].map((s) => (
          <Star
            key={s}
            className={`w-3.5 h-3.5 ${
              s <= stars
                ? 'fill-[#EBB238] text-[#B88014]'
                : unlocked
                ? 'text-[#CFC8B6]'
                : 'text-[#D6D0C2]'
            }`}
          />
        ))}
      </div>

      {/* Level title */}
      <span
        className={`mt-1 text-xs font-semibold text-center leading-tight max-w-[110px] truncate ${
          unlocked ? 'text-[#22402C]' : 'text-[#8E8B80]'
        }`}
      >
        {level.title}
      </span>
    </button>
  );
};

export const LevelSelection: React.FC<LevelSelectionProps> = ({
  levels,
  meadowLevels,
  zenLevels,
  progress,
  initialTab = 'CAMPAIGN',
  onSelectLevel,
  onSelectMeadowLevel,
  onPlayDaily,
  onPlayEndless,
  onSelectZenLevel,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<MapTab>(initialTab);
  const chapters = Array.from(new Set(levels.map((l) => l.chapter)));
  const totalStars = Object.values(progress.levels).reduce((acc, l) => acc + l.stars, 0);
  const completedCount = Object.values(progress.levels).filter((l) => l.completed).length;
  const meadowSolvedCount = Object.values(progress.meadowLevels).filter((l) => l.completed).length;
  const todayKey = getTodayDateKey();
  const dailyDone = progress.dailyCompletedDates.includes(todayKey);

  return (
    <div className="flex flex-col w-full h-full surface-conservatory text-[#1B3724] overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#DED4BF] bg-[#FAF6EE]/95 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4C9B3] surface-porcelain text-sm font-semibold text-[#23412D] hover:bg-white active:scale-95 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Menu</span>
        </button>

        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#1B3724] whitespace-nowrap">
          Garden Map
        </h1>

        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#3C5845] tabular-nums whitespace-nowrap shrink-0">
          <span>
            {completedCount}/{levels.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Star className="w-4 h-4 fill-[#E8B138] text-[#B88014]" />
            {totalStars}/{levels.length * 3}
          </span>
        </div>
      </header>

      {/* Game Mode Selector Strip */}
      <nav
        aria-label="Game Modes"
        className="w-full px-4 py-2.5 border-b border-[#E3DAC6] bg-[#F5EFE2]/90 shrink-0 overflow-x-auto"
      >
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          {(
            [
              { id: 'CAMPAIGN', label: 'Campaign', icon: Star },
              { id: 'FULL_MEADOW', label: 'Full Meadow', icon: Flower2 },
              { id: 'DAILY_ENDLESS', label: 'Daily & Endless', icon: Calendar },
              { id: 'ZEN', label: 'Zen Garden', icon: InfinityIcon },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'btn-botanical-primary text-white'
                    : 'surface-porcelain border border-[#D4C9B3] text-[#284732] hover:bg-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Scrollable Content by Mode */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-5">
        <div className="max-w-3xl mx-auto space-y-8 pb-10">
          {activeTab === 'CAMPAIGN' &&
            chapters.map((chapter, chIdx) => {
              const chapterLevels = levels.filter((l) => l.chapter === chapter);
              const chapterSolved = chapterLevels.filter(
                (l) => progress.levels[l.id]?.completed
              ).length;

              return (
                <section
                  key={chapter}
                  className="rounded-3xl surface-porcelain border border-[#D8CEB8] p-3.5 sm:p-4 space-y-4"
                >
                  <ChapterBanner
                    title={chapter}
                    chapterIndex={chIdx}
                    solvedCount={chapterSolved}
                    totalCount={chapterLevels.length}
                  />

                  {/* Winding Stepping-Stone Vine Trail */}
                  <div className="relative py-2 px-1">
                    <div
                      aria-hidden="true"
                      className="hidden sm:block absolute left-10 right-10 top-10 h-0.5 border-t-2 border-dashed border-[#A5B89E]/70 pointer-events-none"
                    />
                    <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 place-items-center">
                      {chapterLevels.map((level, idx) => (
                        <div
                          key={level.id}
                          className={idx % 2 === 1 ? 'sm:translate-y-2' : ''}
                        >
                          <TrailNode
                            level={level}
                            index={idx}
                            unlocked={level.id <= progress.highestUnlockedLevel}
                            record={progress.levels[level.id]}
                            onClick={() => onSelectLevel(level.id)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              );
            })}

          {activeTab === 'FULL_MEADOW' && (
            <section className="rounded-3xl surface-porcelain border border-[#D8CEB8] p-4 space-y-4">
              <ChapterBanner
                title="Full Meadow"
                solvedCount={meadowSolvedCount}
                totalCount={meadowLevels.length}
              />

              <p className="text-xs sm:text-sm text-[#4A6351] px-1 leading-relaxed">
                Every open soil square is packed with flower buds. Bloom all flowers and enclose
                every non-rock tile so the entire garden overflows with blossoms.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-1 place-items-center">
                {meadowLevels.map((lvl, idx) => (
                  <TrailNode
                    key={lvl.id}
                    level={{ ...lvl, id: idx + 1 }}
                    index={idx}
                    unlocked={true}
                    record={progress.meadowLevels[lvl.id]}
                    onClick={() => onSelectMeadowLevel(lvl.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {activeTab === 'DAILY_ENDLESS' && (
            <div className="space-y-6">
              {/* Daily Seed Challenge */}
              <section className="rounded-3xl surface-porcelain border border-[#D8CEB8] p-4 space-y-4">
                <ChapterBanner
                  title="Morning Dew"
                  badgeText={dailyDone ? 'Completed Today' : todayKey}
                />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#1B3724]">
                      Today’s Daily Garden · {todayKey}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4D6654] mt-1">
                      A fresh 6×6 botanical puzzle featuring a 2×2 Giant Blossom, deterministic for
                      everyone today.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onPlayDaily}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl btn-botanical-primary text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>{dailyDone ? 'Replay Daily' : 'Play Daily'}</span>
                  </button>
                </div>
              </section>

              {/* Endless Procedural Generator */}
              <section className="rounded-3xl surface-porcelain border border-[#D8CEB8] p-4 space-y-4">
                <div className="flex items-center justify-between px-1">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#1B3724]">
                      Endless Gardens
                    </h3>
                    <p className="text-xs text-[#546B5A] mt-0.5">
                      Fresh verified-solvable puzzles generated on demand.
                    </p>
                  </div>
                  <div className="text-xs font-bold text-[#2E6B40] tabular-nums whitespace-nowrap">
                    {progress.endlessSolvedCount} Solved
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        preset: 'SPROUT_5X5',
                        name: '5×5 Sprout',
                        desc: 'Brisk 3-loop trellis puzzle',
                      },
                      {
                        preset: 'CONSERVATORY_6X6',
                        name: '6×6 Conservatory',
                        desc: 'Multi-region Harmony partition',
                      },
                      {
                        preset: 'GIANT_BLOOM',
                        name: '2×2 Giant Bloom',
                        desc: '6×6 board with a giant flower',
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.preset}
                      type="button"
                      onClick={() => onPlayEndless(opt.preset)}
                      className="flex flex-col items-start justify-between p-4 rounded-2xl border border-[#CFC3AA] bg-[#FAF6EC] hover:bg-white hover:border-[#2E6B40] text-left transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-display text-base font-bold text-[#1B3724]">
                          {opt.name}
                        </span>
                        <Shuffle className="w-4 h-4 text-[#2E6B40]" />
                      </div>
                      <span className="text-xs text-[#546B5A] mt-1.5">{opt.desc}</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'ZEN' && (
            <section className="rounded-3xl surface-porcelain border border-[#D8CEB8] p-4 space-y-4">
              <ChapterBanner
                title="Zen Conservatory"
                badgeText={`${progress.zenCompletedCount} Bloomed`}
              />

              <p className="text-xs sm:text-sm text-[#4A6351] px-1 leading-relaxed">
                No loop limits and unlimited vine length. Take your time weaving sweeping organic
                vines around buds and Giant Blossoms.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {zenLevels.map((zl) => (
                  <button
                    key={zl.id}
                    type="button"
                    onClick={() => onSelectZenLevel(zl.id)}
                    className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-[#C9D6C3] bg-[#F4F9F0] hover:bg-white hover:border-[#2E6B40] text-left transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <div>
                      <div className="font-display text-base font-bold text-[#1B3724]">
                        {zl.title}
                      </div>
                      <div className="text-xs text-[#546B5A] mt-0.5 tabular-nums">
                        {zl.cols}×{zl.rows} Garden · {zl.flowers.length} Flowers · Unlimited Vine
                      </div>
                    </div>
                    <Sparkles className="w-5 h-5 text-[#2E6B40] shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
