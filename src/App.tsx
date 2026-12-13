/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { soundManager } from './audio/soundManager';
import {
  FieldGuideModal,
  OutOfMovesModal,
  PauseModal,
  PreLevelModal,
  SettingsModal,
  VictoryModal,
} from './components/GameModals';
import { GameplayScreen } from './components/GameplayScreen';
import { MainMenu } from './components/MainMenu';
import { WorldMapScreen } from './components/WorldMapScreen';
import {
  applyPollinatorHive,
  applyShears,
  applySpringDew,
  applySunbeamFlute,
  BloomboundSession,
  BoosterActionResult,
  createBloomboundSession,
  executeVineLoop,
} from './game/bloomboundEngine';
import { LEVEL_CATALOG } from './levels/levelCatalog';
import {
  buyBooster,
  consumeBooster,
  loadProgress,
  recordSagaLevelVictory,
  saveProgress,
} from './progression/progressManager';
import {
  BoosterType,
  CellCoord,
  GameScreen,
  GridIntersection,
  LevelDefinition,
  PlayerProgress,
} from './types/game';

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [screen, setScreen] = useState<GameScreen>('SPLASH');
  const [selectedLevel, setSelectedLevel] = useState<LevelDefinition>(LEVEL_CATALOG[0]);
  const [session, setSession] = useState<BloomboundSession>(() =>
    createBloomboundSession(LEVEL_CATALOG[0])
  );
  const [isPaused, setIsPaused] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [loopFeedback, setLoopFeedback] = useState<string | null>(null);

  // Sync sound & haptic settings
  useEffect(() => {
    soundManager.setSoundEnabled(progress.soundEnabled);
    soundManager.setMusicEnabled(progress.musicEnabled);
    soundManager.setHapticsEnabled(progress.hapticsEnabled);

    const handleFirstGesture = () => {
      if (progress.musicEnabled) {
        soundManager.startAmbientMusic();
      }
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [progress.soundEnabled, progress.musicEnabled, progress.hapticsEnabled]);

  useEffect(() => {
    if (!loopFeedback) return;
    const timer = window.setTimeout(() => setLoopFeedback(null), 2600);
    return () => window.clearTimeout(timer);
  }, [loopFeedback]);

  const handleToggleSound = useCallback(() => {
    setProgress((prev) => {
      const next = { ...prev, soundEnabled: !prev.soundEnabled };
      saveProgress(next);
      soundManager.setSoundEnabled(next.soundEnabled);
      if (next.soundEnabled) soundManager.playButtonClick();
      return next;
    });
  }, []);

  const handleToggleMusic = useCallback(() => {
    soundManager.playButtonClick();
    setProgress((prev) => {
      const next = { ...prev, musicEnabled: !prev.musicEnabled };
      saveProgress(next);
      soundManager.setMusicEnabled(next.musicEnabled);
      return next;
    });
  }, []);

  // Level launch flow
  const handleOpenPreLevel = useCallback((levelId: number) => {
    soundManager.playButtonClick();
    const lvl = LEVEL_CATALOG.find((l) => l.id === levelId) ?? LEVEL_CATALOG[0];
    setSelectedLevel(lvl);
    setScreen('PRE_LEVEL');
  }, []);

  const handleStartPlaying = useCallback(() => {
    soundManager.playButtonClick();
    setSession(createBloomboundSession(selectedLevel));
    setIsPaused(false);
    setLoopFeedback(null);
    setScreen('PLAYING');
  }, [selectedLevel]);

  // Path change handler
  const handlePathChange = useCallback(
    (path: GridIntersection[], isLoop: boolean, enclosed: CellCoord[]) => {
      setSession((prev) => ({
        ...prev,
        activePath: path,
        isClosedLoop: isLoop,
        enclosedCells: enclosed,
      }));
    },
    []
  );

  // Loop execution handler
  const handleSubmitLoop = useCallback(
    (path: GridIntersection[]) => {
      const result = executeVineLoop(session, path);
      if (result.error) {
        soundManager.playInvalidPath();
        setLoopFeedback(result.error);
        setSession((prev) => ({
          ...prev,
          activePath: [],
          isClosedLoop: false,
          enclosedCells: [],
        }));
        return;
      }

      setLoopFeedback(null);
      setSession(result.session);

      if (result.event) {
        soundManager.playCloseLoop();
        if (result.event.waterSplashes && result.event.waterSplashes.length > 0) {
          soundManager.playDewdropCollect();
        }
        soundManager.playFlowerBloom(
          result.event.newlyBloomed.length + (result.event.cascadeBloomed?.length ?? 0)
        );
        if (result.event.synergies.length > 0) {
          soundManager.playComboFanfare(result.event.synergies.length);
        }
        if (result.event.jubilationWord) {
          const word = result.event.jubilationWord;
          window.setTimeout(() => soundManager.playJubilationVoice(word), 220);
        }
      }

      // Check Victory
      if (result.session.status === 'VICTORY') {
        soundManager.playVictory();
        setProgress((prev) =>
          recordSagaLevelVictory(
            prev,
            result.session.level.id,
            result.session.starsEarned,
            result.session.score,
            LEVEL_CATALOG.length
          )
        );
        window.setTimeout(() => {
          setScreen('VICTORY');
        }, 700);
      } else if (result.session.status === 'OUT_OF_RESOURCES') {
        soundManager.playFailure();
        window.setTimeout(() => {
          setScreen('GAME_OVER');
        }, 500);
      }
    },
    [session]
  );

  // Booster handling
  const handleUseBooster = useCallback(
    (type: BoosterType, target?: CellCoord) => {
      if (session.status !== 'PLAYING') return;

      const currentCount = progress.boosters[type] ?? 0;
      let activeProgress = progress;
      if (currentCount <= 0) {
        const cost = 40;
        if (progress.coins >= cost) {
          const bought = buyBooster(progress, type, cost);
          if (bought.success) {
            activeProgress = bought.progress;
          } else {
            soundManager.playInvalidPath();
            setLoopFeedback('Not enough coins for this booster.');
            return;
          }
        } else {
          soundManager.playInvalidPath();
          setLoopFeedback('Need 40 coins to craft an extra booster.');
          return;
        }
      }

      let actionResult: BoosterActionResult = {
        session,
        applied: false,
        error: 'Select a valid soil plot target.',
      };
      if (type === 'SHEARS' && target) {
        actionResult = applyShears(session, target);
      } else if (type === 'SUNBEAM_FLUTE') {
        const rowIdx = target ? target.row : Math.floor(session.level.rows / 2);
        actionResult = applySunbeamFlute(session, rowIdx);
      } else if (type === 'POLLINATOR_HIVE') {
        actionResult = applyPollinatorHive(session);
      } else if (type === 'SPRING_DEW') {
        actionResult = applySpringDew(session);
      }

      if (!actionResult.applied) {
        soundManager.playInvalidPath();
        setLoopFeedback(actionResult.error ?? 'Select a valid garden plot.');
        return;
      }

      const consumed = consumeBooster(activeProgress, type);
      if (consumed.success) {
        setProgress(consumed.progress);
        setLoopFeedback(null);
        soundManager.playBooster();

        const updatedSession = actionResult.session;
        setSession(updatedSession);
        if (updatedSession.lastEvent?.jubilationWord) {
          const w = updatedSession.lastEvent.jubilationWord;
          window.setTimeout(() => soundManager.playJubilationVoice(w), 180);
        }

        if (updatedSession.status === 'VICTORY') {
          soundManager.playVictory();
          setProgress((prev) =>
            recordSagaLevelVictory(
              prev,
              updatedSession.level.id,
              updatedSession.starsEarned,
              updatedSession.score,
              LEVEL_CATALOG.length
            )
          );
          window.setTimeout(() => setScreen('VICTORY'), 650);
        }
      }
    },
    [progress, session]
  );

  // Buy extra resources on defeat
  const handleBuyExtraResources = useCallback(() => {
    if (progress.coins >= 50) {
      setProgress((prev) => {
        const next = { ...prev, coins: prev.coins - 50 };
        saveProgress(next);
        return next;
      });
      soundManager.playBooster();
      setSession((prev) => ({
        ...prev,
        vineRemaining: prev.vineRemaining + 14,
        loopsRemaining: prev.loopsRemaining + 2,
        status: 'PLAYING',
      }));
      setScreen('PLAYING');
    }
  }, [progress.coins]);

  // Next level navigation
  const handleNextLevel = useCallback(() => {
    soundManager.playButtonClick();
    const nextId = session.level.id + 1;
    const nextLvl = LEVEL_CATALOG.find((l) => l.id === nextId);
    if (nextLvl) {
      setSelectedLevel(nextLvl);
      setSession(createBloomboundSession(nextLvl));
      setScreen('PLAYING');
    } else {
      setScreen('WORLD_MAP');
    }
  }, [session.level.id]);

  const handleReplayLevel = useCallback(() => {
    soundManager.playButtonClick();
    setSession(createBloomboundSession(session.level));
    setScreen('PLAYING');
  }, [session.level]);

  return (
    <div className="w-full h-full overflow-hidden bg-[#FAF6EE] select-none">
      {/* 1. Main Splash Screen */}
      {screen === 'SPLASH' && (
        <MainMenu
          highestUnlockedLevel={progress.highestUnlockedLevel}
          soundEnabled={progress.soundEnabled}
          musicEnabled={progress.musicEnabled}
          onPlay={() => handleOpenPreLevel(progress.highestUnlockedLevel)}
          onSelectLevel={() => {
            soundManager.playButtonClick();
            setScreen('WORLD_MAP');
          }}
          onOpenGuide={() => {
            soundManager.playButtonClick();
            setShowGuide(true);
          }}
          onOpenSettings={() => {
            soundManager.playButtonClick();
            setShowSettings(true);
          }}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
        />
      )}

      {/* 2. World Map Screen */}
      {screen === 'WORLD_MAP' && (
        <WorldMapScreen
          progress={progress}
          onSelectLevel={handleOpenPreLevel}
          onBack={() => {
            soundManager.playButtonClick();
            setScreen('SPLASH');
          }}
        />
      )}

      {/* 3. Gameplay Screen */}
      {(screen === 'PLAYING' || screen === 'VICTORY' || screen === 'GAME_OVER') && (
        <GameplayScreen
          session={session}
          progress={progress}
          paused={isPaused}
          loopFeedback={loopFeedback}
          onPause={() => {
            soundManager.playButtonClick();
            setIsPaused(true);
          }}
          onOpenGuide={() => {
            soundManager.playButtonClick();
            setShowGuide(true);
          }}
          onPathChange={handlePathChange}
          onSubmitLoop={handleSubmitLoop}
          onUseBooster={handleUseBooster}
        />
      )}

      {/* Modals */}
      {screen === 'PRE_LEVEL' && (
        <PreLevelModal
          level={selectedLevel}
          onPlay={handleStartPlaying}
          onClose={() => {
            soundManager.playButtonClick();
            setScreen('WORLD_MAP');
          }}
        />
      )}

      {isPaused && (
        <PauseModal
          levelTitle={session.level.title}
          soundEnabled={progress.soundEnabled}
          musicEnabled={progress.musicEnabled}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
          onResume={() => {
            soundManager.playButtonClick();
            setIsPaused(false);
          }}
          onRestart={() => {
            soundManager.playButtonClick();
            setIsPaused(false);
            setSession(createBloomboundSession(session.level));
          }}
          onBackToMap={() => {
            soundManager.playButtonClick();
            setIsPaused(false);
            setScreen('WORLD_MAP');
          }}
        />
      )}

      {screen === 'VICTORY' && (
        <VictoryModal
          level={session.level}
          nextLevel={LEVEL_CATALOG.find((l) => l.id === session.level.id + 1)}
          score={session.score}
          stars={session.starsEarned}
          loopsRemaining={session.loopsRemaining}
          vineRemaining={session.vineRemaining}
          coinsEarned={session.starsEarned * 35 + 50}
          onNextLevel={handleNextLevel}
          onReplay={handleReplayLevel}
          onBackToMap={() => {
            soundManager.playButtonClick();
            setScreen('WORLD_MAP');
          }}
        />
      )}

      {screen === 'GAME_OVER' && (
        <OutOfMovesModal
          remainingGoals={session.goals.filter((g) => g.current < g.target)}
          coins={progress.coins}
          onBuyExtraMoves={handleBuyExtraResources}
          onRetry={handleReplayLevel}
          onBackToMap={() => {
            soundManager.playButtonClick();
            setScreen('WORLD_MAP');
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          soundEnabled={progress.soundEnabled}
          musicEnabled={progress.musicEnabled}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
          onClose={() => {
            soundManager.playButtonClick();
            setShowSettings(false);
          }}
        />
      )}

      {showGuide && (
        <FieldGuideModal
          onClose={() => {
            soundManager.playButtonClick();
            setShowGuide(false);
          }}
        />
      )}
    </div>
  );
}
