import React from 'react';
import { Volume2, VolumeX, Music, BookOpen, Settings, Play, Map } from 'lucide-react';
import splashBg from '../assets/images/game_splash_art_1797144377500.jpg';
import emblemImg from '../assets/images/blossom_emblem_logo_1797144378295.jpg';

interface MainMenuProps {
  highestUnlockedLevel: number;
  soundEnabled: boolean;
  musicEnabled: boolean;
  onPlay: () => void;
  onSelectLevel: () => void;
  onOpenGuide: () => void;
  onOpenSettings: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  highestUnlockedLevel,
  soundEnabled,
  musicEnabled,
  onPlay,
  onSelectLevel,
  onOpenGuide,
  onOpenSettings,
  onToggleSound,
  onToggleMusic,
}) => {
  return (
    <div className="relative w-full h-full flex flex-col items-center justify-between overflow-hidden bg-[#273827] font-sans">
      {/* Background artwork */}
      <img
        src={splashBg}
        alt="Bloombound Garden"
        className="absolute inset-0 w-full h-full object-cover opacity-85 animate-garden-pan"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#1B291C]/65 via-[#2C2016]/25 to-[#231810]/85 pointer-events-none" />

      {/* Top Conservatory Controls */}
      <header className="relative z-10 w-full max-w-md px-6 pt-5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="w-10 h-10 rounded-xl bg-[#FAF4E6]/90 border border-[#C8B494] flex items-center justify-center text-[#1F3A26] shadow-md active:scale-95 transition"
          >
            {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            onClick={onToggleMusic}
            aria-label={musicEnabled ? 'Mute music' : 'Unmute music'}
            className="w-10 h-10 rounded-xl bg-[#FAF4E6]/90 border border-[#C8B494] flex items-center justify-center text-[#1F3A26] shadow-md active:scale-95 transition"
          >
            <Music size={18} className={musicEnabled ? 'text-[#2E6B3E]' : 'text-[#8C7B65]'} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenGuide}
            aria-label="Field Guide"
            className="w-10 h-10 rounded-xl bg-[#FAF4E6]/90 border border-[#C8B494] flex items-center justify-center text-[#1F3A26] shadow-md active:scale-95 transition"
          >
            <BookOpen size={18} />
          </button>
          <button
            onClick={onOpenSettings}
            aria-label="Settings"
            className="w-10 h-10 rounded-xl bg-[#FAF4E6]/90 border border-[#C8B494] flex items-center justify-center text-[#1F3A26] shadow-md active:scale-95 transition"
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      {/* Center Emblem & Botanical Wordmark */}
      <div className="relative z-10 flex flex-col items-center mt-6 text-center px-4">
        <div className="relative w-28 h-28 mb-4 rounded-full overflow-hidden shadow-2xl border-[3px] border-[#EADDC8] p-0.5 bg-[#6E472B]">
          <img src={emblemImg} alt="Bloombound Emblem" className="w-full h-full object-cover rounded-full" />
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold font-display text-[#FAF4E6] drop-shadow-[0_4px_14px_rgba(20,14,9,0.78)] tracking-wide">
          Bloombound
        </h1>
        <p className="text-[#E6D5B6] text-xs font-semibold tracking-[0.22em] uppercase mt-1.5 drop-shadow">
          Botanical Garden Saga
        </p>
      </div>

      {/* Bottom Cedar & Sage Main CTAs */}
      <div className="relative z-10 w-full max-w-sm px-6 pb-10 flex flex-col items-center gap-3">
        <button
          onClick={onPlay}
          className="w-full py-4 rounded-2xl btn-botanical-primary text-[#FAF6EE] font-bold text-lg border border-[#7DB68B]/60 active:scale-[0.98] transition flex items-center justify-center gap-3 group"
        >
          <Play fill="currentColor" size={20} className="group-hover:scale-110 transition" />
          <span>Play Level {highestUnlockedLevel}</span>
        </button>

        <button
          onClick={onSelectLevel}
          className="w-full py-3.5 rounded-2xl bg-[#FAF4E6]/95 border-2 border-[#BFA886] text-[#1F3A26] font-bold text-base shadow-lg hover:bg-[#FFFDF8] active:scale-[0.98] transition flex items-center justify-center gap-2.5"
        >
          <Map size={18} className="text-[#2E6B3E]" />
          <span>Garden Trail Map</span>
        </button>

        <div className="text-[#EAE0CD]/85 text-xs font-medium tracking-wide text-center mt-1 drop-shadow">
          Weave living vines · Close soil loops · Awaken the garden
        </div>
      </div>
    </div>
  );
};
