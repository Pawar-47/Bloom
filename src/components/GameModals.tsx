import React, { useEffect, useState } from 'react';
import { Star, X, Play, RotateCcw, Volume2, VolumeX, Music, Coins, Sparkles, Sprout } from 'lucide-react';
import { soundManager } from '../audio/soundManager';
import { LevelDefinition, LevelGoal } from '../types/game';
import { BotanicalGoalIcon, BotanicalSpeciesIcon } from './BotanicalIcons';

// 1. PRE-LEVEL MODAL
interface PreLevelModalProps {
  level: LevelDefinition;
  onPlay: () => void;
  onClose: () => void;
}

export const PreLevelModal: React.FC<PreLevelModalProps> = ({ level, onPlay, onClose }) => {
  const maxSpan = level.maxLoopSpan ?? (level.cols <= 5 ? 8 : 10);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C241B]/65 backdrop-blur-sm animate-modal-enter font-sans">
      <div className="relative w-full max-w-sm rounded-3xl bg-[#F6F1E6] p-6 shadow-2xl border-2 border-[#BFA886] flex flex-col items-center text-center">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 w-8 h-8 rounded-xl bg-[#EAE0CE] text-[#465E4A] border border-[#C8B494] flex items-center justify-center active:scale-95"
        >
          <X size={16} />
        </button>

        <div className="text-[#2E6B3E] font-bold text-xs tracking-wide mb-1">
          Chapter {level.world} · {level.chapter}
        </div>

        <h2 className="text-2xl font-bold font-display text-[#1F3A26] mb-0.5">
          Level {level.id}
        </h2>
        <p className="text-[#5A6D5B] text-xs font-semibold mb-4">{level.title}</p>

        {/* Budgets */}
        <div className="flex items-center gap-2 text-xs font-bold text-[#334A38] mb-3.5 tabular-nums">
          <span>{level.cols}×{level.rows} Pots</span>
          <span aria-hidden="true">·</span>
          <span>{level.loopBudget} Loops</span>
          <span aria-hidden="true">·</span>
          <span className="flex items-center gap-1 text-[#2E6B3E]">
            <Sprout size={14} /> {level.vineBudget} Vine
          </span>
          <span aria-hidden="true">·</span>
          <span>Max {maxSpan}/loop</span>
        </div>

        {/* New Unlock / Biome Showcase */}
        {level.unlockFeature && (
          <div className="w-full bg-[#E3EFE0] border border-[#8BB58E] px-3.5 py-2.5 rounded-2xl mb-3.5 text-left">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#225C33]">
              <Sparkles size={13} className="text-[#D97706] shrink-0" />
              <span>{level.unlockFeature.badge} · {level.unlockFeature.title}</span>
            </div>
            <p className="text-[11.5px] text-[#35513A] font-medium leading-snug mt-0.5">
              {level.unlockFeature.detail}
            </p>
          </div>
        )}

        {/* Goals Section */}
        <div className="w-full bg-[#EBE1CF] p-4 rounded-2xl border border-[#CDBEAA] mb-4 flex flex-col items-center">
          <div className="text-xs font-bold text-[#495F4C] mb-3">
            Garden Objectives
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {level.goals.map((g, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FAF6EE] shadow-xs border border-[#CDBEAA] font-bold text-[#1F3A26] text-sm tabular-nums"
              >
                <BotanicalGoalIcon type={g.type} species={g.species} size={20} />
                <span>{g.target}</span>
              </div>
            ))}
          </div>
        </div>

        {level.hint && (
          <p className="text-xs text-[#546756] italic mb-5 px-2 leading-relaxed">
            "{level.hint}"
          </p>
        )}

        <button
          onClick={onPlay}
          className="w-full py-3.5 rounded-2xl btn-botanical-primary text-[#FAF6EE] font-bold text-base border border-[#7DB68B]/60 active:scale-[0.98] transition flex items-center justify-center gap-2"
        >
          <Play fill="currentColor" size={18} />
          <span>Enter Garden</span>
        </button>
      </div>
    </div>
  );
};

// 2. VICTORY MODAL
interface VictoryModalProps {
  level: LevelDefinition;
  nextLevel?: LevelDefinition;
  score: number;
  stars: number;
  loopsRemaining: number;
  vineRemaining: number;
  coinsEarned: number;
  onNextLevel: () => void;
  onReplay: () => void;
  onBackToMap: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  level,
  nextLevel,
  score,
  stars,
  loopsRemaining,
  vineRemaining,
  coinsEarned,
  onNextLevel,
  onReplay,
  onBackToMap,
}) => {
  const [revealedStars, setRevealedStars] = useState(0);

  useEffect(() => {
    const timers = [1, 2, 3].map((starIdx) => {
      return setTimeout(() => {
        if (starIdx <= stars) {
          setRevealedStars(starIdx);
          soundManager.playStarChime(starIdx);
        }
      }, starIdx * 350);
    });

    return () => timers.forEach(clearTimeout);
  }, [stars]);

  const loopBonus = loopsRemaining * 500;
  const vineBonus = vineRemaining * 100;
  const finalScore = score + loopBonus + vineBonus;
  const stageInChapter = ((level.id - 1) % 5) + 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141F15]/75 backdrop-blur-md animate-modal-enter font-sans">
      <div className="relative w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#FAF4E8] to-[#EAE0CC] p-6 pt-8 shadow-[0_24px_60px_rgba(10,18,10,0.65)] border-[3px] border-[#D9AA4E] flex flex-col items-center text-center">
        {/* Carved Timber Victory Crest Banner */}
        <div className="absolute -top-5 px-6 py-1.5 rounded-2xl bg-gradient-to-b from-[#6B3F1D] to-[#42230D] border-2 border-[#F2C96B] shadow-lg text-[#FFF8E6] text-xs font-extrabold tracking-wide whitespace-nowrap">
          Level {level.id} Complete
        </div>

        <h2 className="text-3xl font-black font-display text-[#1F3A26] mb-0.5">
          Garden Awakened
        </h2>
        <p className="text-[#5A6D5B] text-xs font-semibold mb-3">{level.title}</p>

        {/* Chapter Stage Progress Dots */}
        <div className="flex items-center gap-2 mb-4 px-3 py-1 rounded-xl bg-[#E7DEC9] border border-[#CDBEAA]">
          <span className="text-[11px] font-bold text-[#3B523F]">
            {level.chapter} · Stage {stageInChapter}/5
          </span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((st) => (
              <span
                key={st}
                className={`w-2.5 h-2.5 rounded-full border ${
                  st <= stageInChapter
                    ? 'bg-[#2E7D44] border-[#164A25]'
                    : 'bg-[#D6CCB5] border-[#B4A78D]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* 3 Animated Sculpted Gold Stars */}
        <div className="flex items-center justify-center gap-3 mb-4">
          {[1, 2, 3].map((s) => {
            const active = s <= revealedStars;
            return (
              <div
                key={s}
                className={`transition-all duration-300 transform ${
                  active ? 'scale-110 animate-star-pop drop-shadow-[0_6px_12px_rgba(217,148,30,0.55)]' : 'scale-90 opacity-35'
                }`}
              >
                <Star
                  size={s === 2 ? 50 : 38}
                  fill={active ? '#FBBF24' : '#D5CCB7'}
                  className={active ? 'text-[#92400E]' : 'text-[#BFB59F]'}
                />
              </div>
            );
          })}
        </div>

        {/* Recessed Dark-Oak Scoreboard Breakdown Plaque */}
        <div className="w-full bg-gradient-to-b from-[#3A2210] to-[#261408] p-3.5 rounded-2xl border-2 border-[#9B6D3D] shadow-inner mb-3.5 flex flex-col gap-1.5 tabular-nums text-[#F5E6CC]">
          <div className="flex justify-between items-center text-xs font-semibold text-[#D8B98D]">
            <span>Botanical Nectar</span>
            <span className="font-bold text-[#FFFDF7] text-sm">{score.toLocaleString()}</span>
          </div>
          {loopsRemaining > 0 && (
            <div className="flex justify-between items-center text-xs font-semibold text-[#FCD34D]">
              <span>Unused Loops Bonus ({loopsRemaining})</span>
              <span className="font-bold">+{loopBonus.toLocaleString()}</span>
            </div>
          )}
          {vineRemaining > 0 && (
            <div className="flex justify-between items-center text-xs font-semibold text-[#86EFAC]">
              <span>Remaining Vine Hydration</span>
              <span className="font-bold">+{vineBonus.toLocaleString()}</span>
            </div>
          )}
          <div className="h-px bg-[#694424] my-0.5" />
          <div className="flex justify-between items-center text-xs font-bold text-[#EED7B2]">
            <span>Total Garden Score</span>
            <span className="font-black text-lg font-display text-[#FEF08A]">{finalScore.toLocaleString()}</span>
          </div>
          <div className="flex justify-between items-center text-xs font-bold text-[#FBBF24]">
            <span>Coins Rewarded</span>
            <span className="flex items-center gap-1 font-extrabold text-sm">
              <Coins size={14} /> +{coinsEarned}
            </span>
          </div>
        </div>

        {/* Next Garden Unlock Preview */}
        {nextLevel?.unlockFeature ? (
          <div className="w-full bg-[#E3EFE0] border border-[#8BB58E] px-3.5 py-2 rounded-2xl mb-4 text-left">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#215A32]">
              <Sparkles size={13} className="text-[#D97706] shrink-0" />
              <span>
                Next Garden (Lv {nextLevel.id}): {nextLevel.unlockFeature.title}
              </span>
            </div>
            <p className="text-[11px] text-[#3B5940] font-medium leading-snug mt-0.5">
              {nextLevel.unlockFeature.detail}
            </p>
          </div>
        ) : null}

        {/* 3D Beveled Action Buttons */}
        <div className="w-full flex flex-col gap-2.5">
          <button
            onClick={onNextLevel}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-b from-[#49A55E] to-[#246936] text-[#FFFDF7] font-extrabold text-base border-2 border-[#A7F3D0]/70 border-b-[5px] border-b-[#144220] shadow-lg active:scale-[0.98] transition flex items-center justify-center gap-2"
          >
            <span>{nextLevel ? `Next Garden · Lv ${nextLevel.id}` : 'Return to Garden Trail'}</span>
          </button>

          <div className="flex gap-2 w-full">
            <button
              onClick={onReplay}
              className="flex-1 py-3 rounded-2xl bg-gradient-to-b from-[#FAF2E1] to-[#E0CEAC] border-2 border-[#FFFDF7] border-b-[4px] border-b-[#8A6740] text-[#3B220B] font-bold text-sm hover:brightness-105 active:scale-95 transition flex items-center justify-center gap-1"
            >
              <RotateCcw size={15} />
              <span>Replay</span>
            </button>
            <button
              onClick={onBackToMap}
              className="flex-1 py-3 rounded-2xl bg-gradient-to-b from-[#FAF2E1] to-[#E0CEAC] border-2 border-[#FFFDF7] border-b-[4px] border-b-[#8A6740] text-[#3B220B] font-bold text-sm hover:brightness-105 active:scale-95 transition"
            >
              Garden Trail
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// 3. OUT OF RESOURCES MODAL
interface OutOfMovesModalProps {
  remainingGoals: LevelGoal[];
  coins: number;
  onBuyExtraMoves: () => void;
  onRetry: () => void;
  onBackToMap: () => void;
}

export const OutOfMovesModal: React.FC<OutOfMovesModalProps> = ({
  remainingGoals,
  coins,
  onBuyExtraMoves,
  onRetry,
  onBackToMap,
}) => {
  const canAfford = coins >= 50;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2419]/70 backdrop-blur-md animate-modal-enter font-sans">
      <div className="relative w-full max-w-sm rounded-3xl bg-[#F6F1E6] p-6 shadow-2xl border-2 border-[#BA5D53] flex flex-col items-center text-center">
        <div className="text-xs font-bold text-[#A93E35] tracking-wide mb-1">
          Vine Budget Depleted
        </div>

        <h2 className="text-2xl font-bold font-display text-[#1F3A26] mb-1">
          So Close
        </h2>
        <p className="text-[#5A6D5B] text-xs font-medium mb-4">
          Hydrate your vines with +14 vine units and +2 loops to awaken the remaining buds.
        </p>

        <div className="w-full bg-[#EBE1CF] p-3.5 rounded-2xl border border-[#CDBEAA] mb-5 flex flex-col items-center">
          <div className="text-xs font-bold text-[#495F4C] mb-2">
            Remaining Objectives
          </div>
          <div className="flex gap-2">
            {remainingGoals.map((g, idx) => (
              <div
                key={idx}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#CDBEAA] text-xs font-bold text-[#1F3A26] tabular-nums"
              >
                <BotanicalGoalIcon type={g.type} species={g.species} size={16} />
                <span>{Math.max(0, g.target - g.current)}</span>
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={onBuyExtraMoves}
          disabled={!canAfford}
          className={`w-full py-3.5 rounded-2xl font-bold text-base shadow-md border transition flex items-center justify-center gap-2 mb-3 ${
            canAfford
              ? 'bg-gradient-to-b from-[#E5B344] to-[#BD801A] text-[#FFFDF7] border-[#F6DFAA] active:scale-[0.98]'
              : 'bg-[#D5CCB7] text-[#7D7567] border-[#BFB59F] cursor-not-allowed'
          }`}
        >
          <Sparkles size={18} />
          <span>Hydrate Vines (50 Coins)</span>
        </button>

        <div className="flex gap-2 w-full">
          <button
            onClick={onRetry}
            className="flex-1 py-3 rounded-2xl bg-[#EAE0CE] border border-[#C8B494] text-[#1F3A26] font-bold text-sm hover:bg-[#E2D6C0] active:scale-95 transition"
          >
            Retry
          </button>
          <button
            onClick={onBackToMap}
            className="flex-1 py-3 rounded-2xl bg-[#EAE0CE] border border-[#C8B494] text-[#1F3A26] font-bold text-sm hover:bg-[#E2D6C0] active:scale-95 transition"
          >
            Garden Trail
          </button>
        </div>
      </div>
    </div>
  );
};

// 4. PAUSE MODAL
interface PauseModalProps {
  levelTitle: string;
  soundEnabled: boolean;
  musicEnabled: boolean;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onResume: () => void;
  onRestart: () => void;
  onBackToMap: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  levelTitle,
  soundEnabled,
  musicEnabled,
  onToggleSound,
  onToggleMusic,
  onResume,
  onRestart,
  onBackToMap,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C241B]/65 backdrop-blur-sm animate-modal-enter font-sans">
      <div className="relative w-full max-w-sm rounded-3xl bg-[#F6F1E6] p-6 shadow-2xl border-2 border-[#BFA886] flex flex-col items-center text-center">
        <h2 className="text-2xl font-bold font-display text-[#1F3A26] mb-1">Paused</h2>
        <p className="text-[#5A6D5B] text-xs font-semibold mb-6">{levelTitle}</p>

        <div className="w-full flex items-center justify-around bg-[#EBE1CF] border border-[#CDBEAA] p-3 rounded-2xl mb-6">
          <button
            onClick={onToggleSound}
            className="flex flex-col items-center gap-1 text-xs font-bold text-[#2F4734]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FAF6EE] border border-[#C8B494] shadow-xs flex items-center justify-center">
              {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </div>
            <span>Sound</span>
          </button>
          <button
            onClick={onToggleMusic}
            className="flex flex-col items-center gap-1 text-xs font-bold text-[#2F4734]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FAF6EE] border border-[#C8B494] shadow-xs flex items-center justify-center">
              <Music size={18} className={musicEnabled ? 'text-[#2E6B3E]' : 'text-[#8C7B65]'} />
            </div>
            <span>Ambience</span>
          </button>
        </div>

        <div className="w-full flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="w-full py-3.5 rounded-2xl btn-botanical-primary text-[#FAF6EE] font-bold text-base border border-[#7DB68B]/60 active:scale-[0.98] transition"
          >
            Resume
          </button>
          <button
            onClick={onRestart}
            className="w-full py-3 rounded-2xl bg-[#EAE0CE] border border-[#C8B494] text-[#1F3A26] font-bold text-sm hover:bg-[#E2D6C0] active:scale-95 transition"
          >
            Restart Garden
          </button>
          <button
            onClick={onBackToMap}
            className="w-full py-3 rounded-2xl bg-[#EAE0CE] border border-[#C8B494] text-[#1F3A26] font-bold text-sm hover:bg-[#E2D6C0] active:scale-95 transition"
          >
            Garden Trail
          </button>
        </div>
      </div>
    </div>
  );
};

// 5. SETTINGS MODAL
interface SettingsModalProps {
  soundEnabled: boolean;
  musicEnabled: boolean;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  soundEnabled,
  musicEnabled,
  onToggleSound,
  onToggleMusic,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C241B]/65 backdrop-blur-sm animate-modal-enter font-sans">
      <div className="relative w-full max-w-sm rounded-3xl bg-[#F6F1E6] p-6 shadow-2xl border-2 border-[#BFA886] flex flex-col items-center text-center">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 w-8 h-8 rounded-xl bg-[#EAE0CE] text-[#465E4A] border border-[#C8B494] flex items-center justify-center active:scale-95"
        >
          <X size={16} />
        </button>

        <h2 className="text-2xl font-bold font-display text-[#1F3A26] mb-6">Settings</h2>

        <div className="w-full flex flex-col gap-3 mb-6">
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#EBE1CF] border border-[#CDBEAA]">
            <span className="font-bold text-[#1F3A26] text-sm">Chimes & Sound FX</span>
            <button
              onClick={onToggleSound}
              className={`w-12 h-7 rounded-full p-1 transition ${
                soundEnabled ? 'bg-[#2E6B3E]' : 'bg-[#A69B89]'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  soundEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#EBE1CF] border border-[#CDBEAA]">
            <span className="font-bold text-[#1F3A26] text-sm text-left">
              Garden Ambience (Stream, Breeze & Birds)
            </span>
            <button
              onClick={onToggleMusic}
              className={`w-12 h-7 rounded-full p-1 transition shrink-0 ${
                musicEnabled ? 'bg-[#2E6B3E]' : 'bg-[#A69B89]'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  musicEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-3.5 rounded-2xl btn-botanical-primary text-[#FAF6EE] font-bold text-base border border-[#7DB68B]/60 active:scale-[0.98] transition"
        >
          Done
        </button>
      </div>
    </div>
  );
};

// 6. FIELD GUIDE MODAL
interface FieldGuideModalProps {
  onClose: () => void;
}

export const FieldGuideModal: React.FC<FieldGuideModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C241B]/65 backdrop-blur-sm animate-modal-enter font-sans">
      <div className="relative w-full max-w-sm rounded-3xl bg-[#F6F1E6] p-6 shadow-2xl border-2 border-[#BFA886] flex flex-col items-center max-h-[85vh] overflow-y-auto">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 w-8 h-8 rounded-xl bg-[#EAE0CE] text-[#465E4A] border border-[#C8B494] flex items-center justify-center active:scale-95"
        >
          <X size={16} />
        </button>

        <h2 className="text-2xl font-bold font-display text-[#1F3A26] mb-1">Botanical Guide</h2>
        <p className="text-[#5A6D5B] text-xs font-semibold mb-4 text-center">
          How to Cultivate Every Garden
        </p>

        <div className="w-full bg-[#EBE1CF] border border-[#CDBEAA] p-3.5 rounded-2xl mb-3 flex flex-col gap-1.5 text-left">
          <div className="font-bold text-xs text-[#1F3A26]">
            1. Weave Living Vines Within Reach
          </div>
          <p className="text-xs text-[#445946] leading-relaxed">
            Drag along the cedar lattice pegs and return to your root peg to close a loop. Each cast has a <strong>Max Loop Reach</strong> (8–12 edges), so shape smart compact loops around clusters rather than circling the entire plot!
          </p>
        </div>

        <div className="w-full bg-[#E5EFE1] border border-[#9EC09E] p-3.5 rounded-2xl mb-3 flex flex-col gap-1.5 text-left">
          <div className="font-bold text-xs text-[#1F492B]">
            2. Solar Surges, Grafted Conduits & Husks
          </div>
          <ul className="text-xs text-[#2F4D37] space-y-1 list-disc list-inside">
            <li><strong>Solar Surge:</strong> Enclose 3+ flowers of the same species to awaken matching neighboring buds outside your loop.</li>
            <li><strong>Grafted Conduits:</strong> Already-bloomed flowers stay open and feed species counts inside new loops!</li>
            <li><strong>Heirloom Husks:</strong> Dashed-ringed buds need 2 loops, a dew splash, or a Solar Surge to burst open.</li>
            <li><strong>Spring Dew:</strong> Restores +6 vine hydration, adds +2 reach to your next loop, and splashes adjacent briars.</li>
            <li><strong>Bumblebees & Briars:</strong> Enclose bees to pollinate 3 distant buds; purify briars using 2+ Sunflowers or Clovers.</li>
          </ul>
        </div>

        <div className="w-full bg-[#EBE1CF] border border-[#CDBEAA] p-3.5 rounded-2xl mb-4 flex flex-col gap-2 text-left">
          <div className="font-bold text-xs text-[#1F3A26]">Flower Species</div>
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-[#2E4532]">
            <div className="flex items-center gap-1.5"><BotanicalSpeciesIcon species="PEONY" size={16} /> Peony</div>
            <div className="flex items-center gap-1.5"><BotanicalSpeciesIcon species="SUNFLOWER" size={16} /> Sunflower</div>
            <div className="flex items-center gap-1.5"><BotanicalSpeciesIcon species="POPPY" size={16} /> Poppy</div>
            <div className="flex items-center gap-1.5"><BotanicalSpeciesIcon species="ORCHID" size={16} /> Orchid</div>
            <div className="flex items-center gap-1.5"><BotanicalSpeciesIcon species="BLUEBELL" size={16} /> Bluebell</div>
            <div className="flex items-center gap-1.5"><BotanicalSpeciesIcon species="CLOVER" size={16} /> Clover</div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#6E3B78] mt-1">
            <BotanicalSpeciesIcon species="PRISMATIC_LOTUS" size={16} />
            <span>Prismatic Lotus (Counts toward all flower goals)</span>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-3.5 rounded-2xl btn-botanical-primary text-[#FAF6EE] font-bold text-base border border-[#7DB68B]/60 active:scale-[0.98] transition"
        >
          Back to Garden
        </button>
      </div>
    </div>
  );
};
