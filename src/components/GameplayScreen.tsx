import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Droplets,
  Pause,
  Scissors,
  Sparkles,
  Sprout,
  Star,
  Sun,
  Trophy,
} from 'lucide-react';
import { soundManager } from '../audio/soundManager';
import { BloomboundSession, getEffectiveMaxLoopSpan } from '../game/bloomboundEngine';
import { BoosterType, CellCoord, FlowerSpecies, GridIntersection, PlayerProgress } from '../types/game';
import { BotanicalGoalIcon } from './BotanicalIcons';
import { GardenBoardCanvas } from './GardenBoardCanvas';

const HUD_WOOD_SRC = '/src/assets/images/hud_carved_wood_plank_hd_1797158366644.jpg';

interface GameplayScreenProps {
  session: BloomboundSession;
  progress: PlayerProgress;
  paused?: boolean;
  loopFeedback?: string | null;
  onPause: () => void;
  onOpenGuide: () => void;
  onPathChange: (path: GridIntersection[], isLoop: boolean, enclosed: CellCoord[]) => void;
  onSubmitLoop: (path: GridIntersection[]) => void;
  onUseBooster: (type: BoosterType, target?: CellCoord) => void;
}

export const GameplayScreen: React.FC<GameplayScreenProps> = ({
  session,
  progress,
  paused = false,
  loopFeedback = null,
  onPause,
  onOpenGuide,
  onPathChange,
  onSubmitLoop,
  onUseBooster,
}) => {
  const [activeBooster, setActiveBooster] = useState<BoosterType | null>(null);

  const handleBoosterClick = (type: BoosterType) => {
    if (paused || session.status !== 'PLAYING') return;
    soundManager.playButtonClick();
    if (type === 'POLLINATOR_HIVE' || type === 'SPRING_DEW') {
      onUseBooster(type);
      setActiveBooster(null);
    } else {
      setActiveBooster(activeBooster === type ? null : type);
    }
  };

  const handleTargetSelect = (coord: CellCoord) => {
    if (paused || session.status !== 'PLAYING') return;
    if (activeBooster) {
      onUseBooster(activeBooster, coord);
      setActiveBooster(null);
    }
  };

  const maxSpan = getEffectiveMaxLoopSpan(session);

  // Live loop preview while dragging
  const loopPreview = useMemo(() => {
    const activeEdges = Math.max(0, session.activePath.length - 1);
    if (!session.isClosedLoop || session.enclosedCells.length === 0) {
      return {
        isReady: false,
        activeEdges,
        budsCount: 0,
        synergyHint: null as string | null,
        warning: null as string | null,
      };
    }

    let budsCount = 0;
    let rockBlocked = false;
    let brambles = 0;
    let radiantCleanseCount = 0;
    let actionableTargets = 0;
    const speciesCounts = new Map<FlowerSpecies, number>();

    for (const coord of session.enclosedCells) {
      const cell = session.board[coord.row]?.[coord.col];
      if (!cell) continue;
      if (cell.kind === 'ROCK') rockBlocked = true;
      if (cell.kind === 'BRAMBLE') {
        brambles++;
        actionableTargets++;
      }
      if (cell.kind === 'DEWDROP' || cell.kind === 'POLLINATOR') {
        actionableTargets++;
      }
      if (cell.kind === 'FLOWER') {
        if (!cell.isBloomed) {
          budsCount++;
          actionableTargets++;
        }
        speciesCounts.set(cell.species, (speciesCounts.get(cell.species) ?? 0) + 1);
        if (cell.species === 'SUNFLOWER' || cell.species === 'CLOVER') {
          radiantCleanseCount++;
        }
      }
    }

    let warning: string | null = null;
    if (rockBlocked) {
      warning = 'Cannot enclose garden boulders';
    } else if (brambles > 0 && radiantCleanseCount < brambles * 2) {
      warning = `Need ${brambles * 2} Sunflowers/Clovers to cleanse bramble`;
    } else if (actionableTargets === 0) {
      warning = 'Include at least one sleeping bud or item';
    }

    let synergyHint: string | null = null;
    const hasMonoculture = Array.from(speciesCounts.entries()).some(
      ([sp, count]) => count >= 3 && sp !== 'PRISMATIC_LOTUS'
    );
    if (hasMonoculture && speciesCounts.size >= 3) {
      synergyHint = 'Solar Surge + Floral Harmony';
    } else if (hasMonoculture) {
      synergyHint = 'Solar Surge Ready';
    } else if (speciesCounts.size >= 3) {
      synergyHint = 'Sacred Triad Bonus';
    }

    return {
      isReady: true,
      activeEdges,
      budsCount,
      synergyHint,
      warning,
    };
  }, [session.activePath.length, session.isClosedLoop, session.enclosedCells, session.board]);

  const maxStarScore = session.level.starScores[2];
  const scorePercent = Math.min(100, Math.round((session.score / maxStarScore) * 100));
  const projectedVineRemaining = Math.max(0, session.vineRemaining - loopPreview.activeEdges);
  const vinePercent = Math.min(
    100,
    Math.round((projectedVineRemaining / session.maxVineBudget) * 100)
  );

  const starPositions = [
    Math.round((session.level.starScores[0] / maxStarScore) * 100),
    Math.round((session.level.starScores[1] / maxStarScore) * 100),
    100,
  ];

  const starsReached =
    session.score >= session.level.starScores[2]
      ? 3
      : session.score >= session.level.starScores[1]
      ? 2
      : session.score >= session.level.starScores[0]
      ? 1
      : 0;

  const biomeBackdropClass =
    session.level.world === 2
      ? 'from-[#343A1C] via-[#3F4521] to-[#222712]'
      : session.level.world === 3
      ? 'from-[#3D2024] via-[#4B262B] to-[#261215]'
      : session.level.world === 4
      ? 'from-[#13383B] via-[#17464A] to-[#0C2427]'
      : session.level.world === 5
      ? 'from-[#192F3B] via-[#203D4B] to-[#101E28]'
      : 'from-[#233B27] via-[#2C472F] to-[#1D3120]';

  return (
    <div className={`relative w-full h-full flex flex-col justify-between bg-gradient-to-b ${biomeBackdropClass} overflow-hidden select-none`}>
      {/* Top Carved Timber & Brass HD Game HUD */}
      <header
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(66,39,19,0.88), rgba(45,25,11,0.94)), url(${HUD_WOOD_SRC})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
        className="relative z-10 w-full px-3.5 pt-2.5 pb-2.5 border-b-[3px] border-[#311A09] shadow-[0_8px_20px_rgba(10,14,9,0.5)] flex flex-col gap-2 shrink-0"
      >
        {/* Antiqued Brass Corner Rivets */}
        <span aria-hidden="true" className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-[#E5AF41] opacity-80" />
        <span aria-hidden="true" className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#E5AF41] opacity-80" />

        {/* Tier 1: Carved Control Buttons · Recessed Objective Trough · Glossy 3D Moves Jewel */}
        <div className="flex items-center justify-between gap-2 max-w-[480px] w-full mx-auto">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onPause}
              aria-label="Pause Game"
              className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#FAF2E1] to-[#DFCCA9] border-2 border-[#FFFDF7] border-b-[4px] border-b-[#8A6740] flex items-center justify-center text-[#3B220B] hover:brightness-105 active:scale-95 transition shadow-md"
            >
              <Pause size={17} strokeWidth={2.6} />
            </button>
            <button
              onClick={onOpenGuide}
              aria-label="Botanical Field Guide"
              className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#FAF2E1] to-[#DFCCA9] border-2 border-[#FFFDF7] border-b-[4px] border-b-[#8A6740] flex items-center justify-center text-[#246636] hover:brightness-105 active:scale-95 transition shadow-md"
            >
              <BookOpen size={17} strokeWidth={2.5} />
            </button>
          </div>

          {/* Recessed Trophy Tray for Objectives */}
          <div className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1 rounded-2xl bg-[#271509]/85 border border-[#8D6137] shadow-inner min-w-0 flex-wrap">
            {session.goals.map((g, idx) => {
              const done = g.current >= g.target;
              const remaining = Math.max(0, g.target - g.current);
              return (
                <div
                  key={idx}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border transition shadow-xs ${
                    done
                      ? 'bg-gradient-to-b from-[#2F7D46] to-[#1D542E] border-[#86EFAC] text-[#FFFDF7]'
                      : 'bg-gradient-to-b from-[#FFFDF7] to-[#EFE2CA] border-[#C9A773] text-[#2A1A0B]'
                  }`}
                >
                  <BotanicalGoalIcon type={g.type} species={g.species} size={18} />
                  {done ? (
                    <Check size={14} className="text-[#DCFCE7] stroke-[3]" />
                  ) : (
                    <span className="text-xs font-extrabold tabular-nums leading-none">
                      {remaining}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Sculpted 3D Glossy Loops Remaining Medallion */}
          <div
            className={`relative w-13 h-13 rounded-2xl flex flex-col items-center justify-center font-bold shadow-lg border-2 border-b-[4px] shrink-0 overflow-hidden transition ${
              session.loopsRemaining <= 2
                ? 'bg-gradient-to-b from-[#F87171] via-[#DC2626] to-[#991B1B] border-[#FECACA] border-b-[#691212] text-[#FFFDF7] animate-pulse'
                : 'bg-gradient-to-b from-[#FFE680] via-[#F2A622] to-[#C66F08] border-[#FFFDF7] border-b-[#7A3F02] text-[#3B1E05]'
            }`}
          >
            <span
              aria-hidden="true"
              className="absolute top-0.5 left-1.5 right-1.5 h-3.5 rounded-full bg-white/35 pointer-events-none"
            />
            <span className="relative z-10 text-[19px] leading-none tabular-nums font-display font-black drop-shadow-xs">
              {session.loopsRemaining}
            </span>
            <span className="relative z-10 text-[8.5px] uppercase tracking-wider font-extrabold opacity-90">
              Loops
            </span>
          </div>
        </div>

        {/* Tier 2: HD Scoreboard Plaque (Stars + Score) & Botanical Vine Hydration Tube */}
        <div className="w-full max-w-[480px] mx-auto grid grid-cols-12 gap-2 items-center">
          {/* HD 3-Star Scoreboard Gauge */}
          <div className="col-span-7 flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#271509]/85 border border-[#8D6137] shadow-inner">
            <div className="flex flex-col shrink-0">
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#D8B685] leading-none flex items-center gap-1">
                <Trophy size={10} className="text-[#FBBF24]" />
                Score
              </span>
              <span className="text-sm font-black font-display text-[#FEF3C7] tabular-nums leading-tight">
                {session.score.toLocaleString()}
              </span>
            </div>

            {/* Golden Honey Star Progress Bar with 3 Beveled Star Milestones */}
            <div className="relative flex-1 h-3 rounded-full bg-[#150B04] border border-[#6E4A28] shadow-inner overflow-visible mr-1">
              <div
                style={{ width: `${scorePercent}%` }}
                className="h-full rounded-full bg-gradient-to-r from-[#D97706] via-[#FBBF24] to-[#FEF08A] transition-all duration-300 shadow-[0_0_8px_rgba(251,191,36,0.65)]"
              />
              {starPositions.map((pos, idx) => {
                const earned = idx + 1 <= starsReached;
                return (
                  <div
                    key={idx}
                    style={{ left: `${pos}%` }}
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                  >
                    <div
                      className={`w-4 h-4 rounded-full flex items-center justify-center border shadow-xs transition-transform ${
                        earned
                          ? 'bg-gradient-to-b from-[#FDE047] to-[#CA8A04] border-[#FFFDF7] scale-110'
                          : 'bg-[#3C2512] border-[#8A613B]'
                      }`}
                    >
                      <Star
                        size={9}
                        className={
                          earned
                            ? 'text-[#FFFDF7] fill-[#FFFDF7]'
                            : 'text-[#8C6D4D] fill-transparent'
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* HD Glass Vine Hydration Vial */}
          <div className="col-span-5 flex flex-col gap-0.5 px-2.5 py-1 rounded-xl bg-[#271509]/85 border border-[#8D6137] shadow-inner">
            <div className="flex items-center justify-between text-[10px] font-extrabold tabular-nums">
              <span className="flex items-center gap-1 text-[#A7F3D0]">
                <Sprout size={11} className="text-[#4ADE80]" />
                {projectedVineRemaining} Vine
              </span>
              <span className="text-[#FDE68A]">max {maxSpan}</span>
            </div>
            <div className="relative w-full h-2.5 rounded-full bg-[#150B04] border border-[#5A4632] overflow-hidden">
              <div
                style={{ width: `${vinePercent}%` }}
                className={`h-full rounded-full transition-all duration-200 ${
                  projectedVineRemaining <= 8
                    ? 'bg-gradient-to-r from-[#DC2626] to-[#F87171]'
                    : 'bg-gradient-to-r from-[#16A34A] via-[#4ADE80] to-[#BBF7D0]'
                }`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-1 top-0.5 h-0.5 rounded-full bg-white/30 pointer-events-none"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Soil Garden Trellis Canvas Area */}
      <main className="relative flex-1 min-h-0 flex flex-col items-center px-2.5 py-1.5 gap-1.5">
        {/* Live Telemetry / Rule Notice Strip (fixed height so board never shifts) */}
        <div className="h-7 shrink-0 flex items-center justify-center w-full max-w-[540px]">
          {activeBooster ? (
            <div className="px-3.5 py-1 rounded-xl bg-gradient-to-b from-[#F59E0B] to-[#D97706] text-[#FFFDF7] font-bold text-xs shadow-md border border-[#FEF3C7]">
              Tap a soil plot to apply {activeBooster.replace(/_/g, ' ').toLowerCase()}
            </div>
          ) : loopFeedback ? (
            <div className="px-3.5 py-1 rounded-xl bg-[#991B1B] text-[#FFFDF7] font-semibold text-xs shadow-md border border-[#FCA5A5]">
              {loopFeedback}
            </div>
          ) : loopPreview.isReady ? (
            loopPreview.warning ? (
              <div className="px-3.5 py-1 rounded-xl bg-[#7F1D1D]/90 text-[#FECACA] font-semibold text-xs border border-[#F87171]">
                {loopPreview.warning}
              </div>
            ) : (
              <div className="px-3.5 py-1 rounded-xl bg-[#1E4B2B] text-[#DCFCE7] font-bold text-xs border border-[#86EFAC] shadow-sm">
                Release to bloom {loopPreview.budsCount}{' '}
                {loopPreview.budsCount === 1 ? 'bud' : 'buds'}
                {loopPreview.synergyHint ? ` · ${loopPreview.synergyHint}` : ''}
              </div>
            )
          ) : (
            <div className="px-3 py-0.5 rounded-lg bg-[#16281A]/75 border border-[#456B4B]/60 text-xs font-semibold text-[#E8F3E4] truncate max-w-full">
              Lv {session.level.id} · {session.level.chapter}
              {session.activePath.length > 1
                ? ` · Reach ${loopPreview.activeEdges}/${maxSpan}`
                : session.bonusReachNextLoop > 0
                ? ` · +${session.bonusReachNextLoop} Dew reach`
                : session.level.unlockFeature
                ? ` · ${session.level.unlockFeature.title}`
                : ` · ${session.level.title}`}
            </div>
          )}
        </div>

        <GardenBoardCanvas
          session={session}
          disabled={paused || session.status !== 'PLAYING'}
          onPathChange={onPathChange}
          onSubmitLoop={onSubmitLoop}
          onTargetSelect={handleTargetSelect}
          activeBoosterMode={activeBooster}
        />
      </main>

      {/* Bottom Carved Cedar Pedestal Booster Dock */}
      <footer
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(66,39,19,0.9), rgba(40,21,9,0.96)), url(${HUD_WOOD_SRC})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
        className="relative z-10 w-full px-3 py-2 border-t-[3px] border-[#8E6138] flex items-center justify-around shadow-[0_-6px_20px_rgba(8,12,8,0.45)] shrink-0"
      >
        {[
          {
            id: 'SHEARS' as BoosterType,
            label: 'Shears',
            icon: <Scissors size={19} />,
            grad: 'from-[#FAF2E1] to-[#DFCCA9] text-[#4E2F15] border-[#FFFDF7] border-b-[#8A6740]',
          },
          {
            id: 'SUNBEAM_FLUTE' as BoosterType,
            label: 'Sunbeam',
            icon: <Sun size={19} />,
            grad: 'from-[#FFE680] to-[#D98212] text-[#3B1E05] border-[#FFFDF7] border-b-[#7A3F02]',
          },
          {
            id: 'POLLINATOR_HIVE' as BoosterType,
            label: 'Bee Hive',
            icon: <Sparkles size={19} />,
            grad: 'from-[#6ED67D] to-[#237B39] text-[#FFFDF7] border-[#DCFCE7] border-b-[#0E401B]',
          },
          {
            id: 'SPRING_DEW' as BoosterType,
            label: '+8 Vine',
            icon: <Droplets size={19} />,
            grad: 'from-[#7DD3FC] to-[#0284C7] text-[#FFFDF7] border-[#E0F2FE] border-b-[#075985]',
          },
        ].map((item) => {
          const isSelected = activeBooster === item.id;
          const count = progress.boosters[item.id] ?? 0;
          return (
            <button
              key={item.id}
              onClick={() => handleBoosterClick(item.id)}
              className={`relative flex flex-col items-center px-2.5 py-1 rounded-2xl transition ${
                isSelected
                  ? 'bg-[#FBBF24]/30 ring-2 ring-[#FDE047] -translate-y-0.5'
                  : 'hover:bg-white/5 active:scale-95'
              }`}
            >
              <div
                className={`relative w-11 h-11 rounded-2xl bg-gradient-to-b ${item.grad} border-2 border-b-[4px] flex items-center justify-center shadow-lg overflow-hidden`}
              >
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 left-1.5 right-1.5 h-2.5 rounded-full bg-white/35 pointer-events-none"
                />
                <span className="relative z-10">{item.icon}</span>
              </div>
              <span className="text-[10.5px] font-bold text-[#F5E6CC] mt-1 whitespace-nowrap">
                {item.label}
              </span>
              <span className="absolute -top-0.5 right-1 min-w-[20px] h-5 px-1 rounded-full bg-gradient-to-b from-[#2E8547] to-[#1A542A] border border-[#FFF3D1] text-[#FFFDF7] font-extrabold text-[10px] tabular-nums flex items-center justify-center shadow">
                {count}
              </span>
            </button>
          );
        })}
      </footer>
    </div>
  );
};
