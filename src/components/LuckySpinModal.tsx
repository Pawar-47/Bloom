import React, { useState } from 'react';
import { X, Sparkles, Trophy } from 'lucide-react';
import { soundManager } from '../audio/soundManager';
import { BoosterType } from '../types/game';
import wheelArt from '../assets/images/lucky_spin_flower_wheel_1797150704190.jpg';

interface PrizeItem {
  id: number;
  label: string;
  icon: string;
  coins: number;
  booster?: BoosterType;
  lives?: number;
}

const PRIZES: PrizeItem[] = [
  { id: 0, label: '150 Coins', icon: '🪙', coins: 150 },
  { id: 1, label: 'Golden Shears', icon: '✂️', coins: 0, booster: 'SHEARS' },
  { id: 2, label: '250 Coins', icon: '🪙', coins: 250 },
  { id: 3, label: 'Bee Swarm', icon: '🐝', coins: 0, booster: 'BEE_SWARM' },
  { id: 4, label: 'Full Hearts', icon: '❤️', coins: 50, lives: 5 },
  { id: 5, label: 'Rainbow Lotus', icon: '🌟', coins: 0, booster: 'PRISMATIC_NECTAR' },
  { id: 6, label: 'Jackpot 500 Coins', icon: '💰', coins: 500 },
  { id: 7, label: 'Dew Splash', icon: '💧', coins: 0, booster: 'DEW_SPLASH' },
];

interface LuckySpinModalProps {
  canSpinFree: boolean;
  onSpinReward: (coins: number, booster?: BoosterType, lives?: number) => void;
  onClose: () => void;
}

export const LuckySpinModal: React.FC<LuckySpinModalProps> = ({
  canSpinFree,
  onSpinReward,
  onClose,
}) => {
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [wonPrize, setWonPrize] = useState<PrizeItem | null>(null);

  const handleSpin = () => {
    if (spinning) return;
    soundManager.playButtonClick();
    setSpinning(true);
    setWonPrize(null);

    // Pick random prize
    const prizeIndex = Math.floor(Math.random() * PRIZES.length);
    const selectedPrize = PRIZES[prizeIndex];

    // 8 segments = 45 deg per segment
    // Additional 5 to 7 full rotations (1800 to 2520 deg)
    const extraRotations = (5 + Math.floor(Math.random() * 3)) * 360;
    const targetDeg = extraRotations + (360 - (prizeIndex * 45 + 22.5));

    setRotation((prev) => prev + targetDeg);

    // Wheel spin audio ticks
    let tickCount = 0;
    const tickInterval = setInterval(() => {
      soundManager.playDrawSegment(tickCount % 6);
      tickCount++;
      if (tickCount > 24) clearInterval(tickInterval);
    }, 130);

    // Stop after 3.5 seconds
    setTimeout(() => {
      clearInterval(tickInterval);
      soundManager.playVictory();
      setSpinning(false);
      setWonPrize(selectedPrize);
      onSpinReward(selectedPrize.coins, selectedPrize.booster, selectedPrize.lives);
    }, 3600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in font-sans">
      <div className="relative w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#FFFDF9] via-[#FAF3E0] to-[#F2E5C9] p-6 shadow-2xl border-4 border-amber-300 flex flex-col items-center text-center overflow-hidden">
        {/* Close Button */}
        <button
          onClick={onClose}
          disabled={spinning}
          aria-label="Close"
          className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-stone-200/80 text-stone-700 flex items-center justify-center active:scale-95 transition"
        >
          <X size={16} />
        </button>

        {/* Header */}
        <div className="flex items-center gap-2 mb-1">
          <Sparkles size={20} className="text-amber-500 animate-spin" />
          <h2 className="text-2xl font-black text-amber-950 tracking-wide">
            DAILY LUCKY WHEEL
          </h2>
          <Sparkles size={20} className="text-amber-500 animate-spin" />
        </div>
        <p className="text-stone-600 text-xs font-semibold mb-4">
          Spin the enchanted floral wheel to win daily prizes!
        </p>

        {/* Prize Wheel Graphics with Pointer */}
        <div className="relative w-64 h-64 my-2 flex items-center justify-center">
          {/* Top Pointer Needle */}
          <div className="absolute -top-3 z-20 flex flex-col items-center pointer-events-none drop-shadow-md">
            <div className="w-5 h-6 bg-gradient-to-b from-rose-500 to-rose-700 clip-triangle rotate-180" />
            <div className="w-3 h-3 rounded-full bg-amber-300 border-2 border-white -mt-1 shadow" />
          </div>

          {/* Rotating Wheel Container */}
          <div
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: spinning ? 'transform 3.5s cubic-bezier(0.12, 0.8, 0.15, 1)' : 'none',
            }}
            className="w-full h-full rounded-full overflow-hidden shadow-2xl border-4 border-amber-400 p-1 bg-amber-500"
          >
            <img
              src={wheelArt}
              alt="Floral Lucky Wheel"
              className="w-full h-full object-cover rounded-full select-none"
            />
          </div>
        </div>

        {/* Won Prize Celebration Card */}
        {wonPrize && (
          <div className="w-full mt-3 p-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 border border-white text-stone-900 shadow-lg animate-bounce flex items-center justify-center gap-3">
            <span className="text-2xl">{wonPrize.icon}</span>
            <div className="text-left">
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-900">
                You Won!
              </div>
              <div className="text-base font-black leading-tight">
                {wonPrize.label}
              </div>
            </div>
          </div>
        )}

        {/* Spin CTA Button */}
        <div className="w-full mt-4 flex flex-col gap-2">
          <button
            onClick={handleSpin}
            disabled={spinning || (!canSpinFree && !!wonPrize)}
            className={`w-full py-4 rounded-2xl font-black text-lg shadow-xl border-2 transition flex items-center justify-center gap-2 ${
              spinning
                ? 'bg-stone-300 text-stone-500 border-stone-400 cursor-not-allowed'
                : 'bg-gradient-to-b from-amber-400 via-amber-500 to-rose-500 text-white border-yellow-200 active:scale-98 shadow-[0_6px_20px_rgba(245,158,11,0.5)]'
            }`}
          >
            <Trophy size={20} />
            <span>
              {spinning
                ? 'SPINNING...'
                : wonPrize
                ? 'PRIZE CLAIMED!'
                : canSpinFree
                ? 'FREE SPIN!'
                : 'SPIN (50 COINS)'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
