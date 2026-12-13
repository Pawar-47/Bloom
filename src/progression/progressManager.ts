import { PlayerProgress, BoosterType } from '../types/game';

const STORAGE_KEY = 'bloombound_saga_progress_v3';

export function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

const DEFAULT_PROGRESS: PlayerProgress = {
  highestUnlockedLevel: 1,
  coins: 300,
  lives: 5,
  maxLives: 5,
  boosters: {
    SHEARS: 3,
    BEE_SWARM: 2,
    PRISMATIC_NECTAR: 2,
    DEW_SPLASH: 2,
  },
  levels: {
    1: { completed: false, stars: 0, highScore: 0 },
  },
  soundEnabled: true,
  musicEnabled: true,
  hapticsEnabled: true,
  endlessHighScore: 0,
  starChestsClaimed: [],
  lastSpinDate: undefined,
  lastLifeLostTime: undefined,
  meadowLevels: {},
  dailyCompletedDates: [],
  endlessSolvedCount: 0,
  zenCompletedCount: 0,
};

export function loadProgress(): PlayerProgress {
  if (typeof window === 'undefined') return { ...DEFAULT_PROGRESS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;

    // Handle heart regeneration (1 life per 15 minutes)
    let lives = Math.min(5, Math.max(0, Number(parsed.lives) ?? 5));
    let lastLost = parsed.lastLifeLostTime;
    if (lives < 5 && lastLost) {
      const elapsedMinutes = (Date.now() - lastLost) / (1000 * 60);
      const livesToRestore = Math.floor(elapsedMinutes / 15);
      if (livesToRestore > 0) {
        lives = Math.min(5, lives + livesToRestore);
        lastLost = lives < 5 ? Date.now() - (elapsedMinutes % 15) * 60 * 1000 : undefined;
      }
    }

    return {
      highestUnlockedLevel: Math.max(1, Number(parsed.highestUnlockedLevel) || 1),
      coins: Math.max(0, Number(parsed.coins) ?? 300),
      lives,
      maxLives: 5,
      boosters: {
        SHEARS: Number(parsed.boosters?.SHEARS) ?? 3,
        BEE_SWARM: Number(parsed.boosters?.BEE_SWARM) ?? 2,
        PRISMATIC_NECTAR: Number(parsed.boosters?.PRISMATIC_NECTAR) ?? 2,
        DEW_SPLASH: Number(parsed.boosters?.DEW_SPLASH) ?? 2,
      },
      levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : { 1: { completed: false, stars: 0, highScore: 0 } },
      soundEnabled: parsed.soundEnabled !== undefined ? Boolean(parsed.soundEnabled) : true,
      musicEnabled: parsed.musicEnabled !== undefined ? Boolean(parsed.musicEnabled) : true,
      hapticsEnabled: parsed.hapticsEnabled !== undefined ? Boolean(parsed.hapticsEnabled) : true,
      lastDailyDate: parsed.lastDailyDate,
      endlessHighScore: Math.max(0, Number(parsed.endlessHighScore) || 0),
      starChestsClaimed: Array.isArray(parsed.starChestsClaimed) ? parsed.starChestsClaimed : [],
      lastSpinDate: parsed.lastSpinDate,
      lastLifeLostTime: lastLost,
      meadowLevels: parsed.meadowLevels && typeof parsed.meadowLevels === 'object' ? parsed.meadowLevels : {},
      dailyCompletedDates: Array.isArray(parsed.dailyCompletedDates) ? parsed.dailyCompletedDates : [],
      endlessSolvedCount: Math.max(0, Number(parsed.endlessSolvedCount) || 0),
      zenCompletedCount: Math.max(0, Number(parsed.zenCompletedCount) || 0),
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Graceful quota fallback
  }
}

export function recordSagaLevelVictory(
  current: PlayerProgress,
  levelId: number,
  stars: number,
  score: number,
  totalLevels: number
): PlayerProgress {
  const prevLevel = current.levels[levelId];
  const nextUnlocked = Math.min(totalLevels, Math.max(current.highestUnlockedLevel, levelId + 1));
  const coinsEarned = stars * 35 + 50;

  const updated: PlayerProgress = {
    ...current,
    highestUnlockedLevel: nextUnlocked,
    coins: current.coins + coinsEarned,
    levels: {
      ...current.levels,
      [levelId]: {
        completed: true,
        stars: Math.max(prevLevel?.stars ?? 0, stars),
        highScore: Math.max(prevLevel?.highScore ?? 0, score),
      },
      [nextUnlocked]: current.levels[nextUnlocked] ?? {
        completed: false,
        stars: 0,
        highScore: 0,
      },
    },
  };
  saveProgress(updated);
  return updated;
}

export function claimStarChest(
  current: PlayerProgress,
  milestone: number,
  rewardCoins: number,
  rewardBooster?: BoosterType
): PlayerProgress {
  if (current.starChestsClaimed?.includes(milestone)) return current;

  const boosters = { ...current.boosters };
  if (rewardBooster) {
    boosters[rewardBooster] = (boosters[rewardBooster] ?? 0) + 1;
  }

  const updated: PlayerProgress = {
    ...current,
    coins: current.coins + rewardCoins,
    boosters,
    starChestsClaimed: [...(current.starChestsClaimed || []), milestone],
  };
  saveProgress(updated);
  return updated;
}

export function recordSpinReward(
  current: PlayerProgress,
  coinsGained: number,
  boosterGained?: BoosterType,
  livesGained: number = 0
): PlayerProgress {
  const boosters = { ...current.boosters };
  if (boosterGained) {
    boosters[boosterGained] = (boosters[boosterGained] ?? 0) + 1;
  }

  const updated: PlayerProgress = {
    ...current,
    coins: current.coins + coinsGained,
    lives: Math.min(current.maxLives, current.lives + livesGained),
    boosters,
    lastSpinDate: getTodayKey(),
  };
  saveProgress(updated);
  return updated;
}

export function consumeBooster(
  current: PlayerProgress,
  booster: BoosterType
): { progress: PlayerProgress; success: boolean } {
  const count = current.boosters[booster] ?? 0;
  if (count <= 0) return { progress: current, success: false };

  const updated: PlayerProgress = {
    ...current,
    boosters: {
      ...current.boosters,
      [booster]: count - 1,
    },
  };
  saveProgress(updated);
  return { progress: updated, success: true };
}

export function buyBooster(
  current: PlayerProgress,
  booster: BoosterType,
  cost: number
): { progress: PlayerProgress; success: boolean } {
  if (current.coins < cost) return { progress: current, success: false };

  const updated: PlayerProgress = {
    ...current,
    coins: current.coins - cost,
    boosters: {
      ...current.boosters,
      [booster]: (current.boosters[booster] ?? 0) + 1,
    },
  };
  saveProgress(updated);
  return { progress: updated, success: true };
}

export function deductLife(current: PlayerProgress): PlayerProgress {
  const updated: PlayerProgress = {
    ...current,
    lives: Math.max(0, current.lives - 1),
    lastLifeLostTime: current.lastLifeLostTime ?? Date.now(),
  };
  saveProgress(updated);
  return updated;
}

export function refillLives(current: PlayerProgress, cost = 100): { progress: PlayerProgress; success: boolean } {
  if (current.coins < cost) return { progress: current, success: false };
  const updated: PlayerProgress = {
    ...current,
    coins: current.coins - cost,
    lives: current.maxLives,
    lastLifeLostTime: undefined,
  };
  saveProgress(updated);
  return { progress: updated, success: true };
}
