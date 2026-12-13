package com.bloombound

import android.app.Dialog
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.bloombound.audio.SoundManager
import com.bloombound.board.CellCoord
import com.bloombound.board.GridPoint
import com.bloombound.game.BloomboundEngine
import com.bloombound.game.BloomboundLevel
import com.bloombound.game.BloomboundSession
import com.bloombound.levels.LevelRepository
import com.bloombound.levels.SagaCatalog
import com.bloombound.progression.ProgressManager
import com.bloombound.ui.GameplayView
import com.bloombound.ui.HowToPlayDialog
import com.bloombound.ui.LevelSelectionView
import com.bloombound.ui.MainMenuView
import com.bloombound.ui.PauseDialog
import com.bloombound.ui.ResultDialog
import com.bloombound.ui.SettingsDialog

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var progressManager: ProgressManager
    private lateinit var soundManager: SoundManager

    private lateinit var mainMenuView: MainMenuView
    private lateinit var levelSelectionView: LevelSelectionView
    private lateinit var gameplayView: GameplayView

    private var currentSession: BloomboundSession? = null
    private var activeDialog: Dialog? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    enum class Screen { MAIN_MENU, WORLD_MAP, PLAYING }
    private var currentScreen: Screen = Screen.MAIN_MENU

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)

        progressManager = ProgressManager(this)
        soundManager = SoundManager().apply {
            init(this@MainActivity)
            soundEnabled = progressManager.soundEnabled
            hapticsEnabled = progressManager.hapticsEnabled
            setMusicEnabled(progressManager.musicEnabled)
        }

        rootContainer = FrameLayout(this)
        setContentView(rootContainer)

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { v, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        mainMenuView = MainMenuView(
            context = this,
            onPlayClick = {
                soundManager.playButtonClick()
                startBloomboundLevel(progressManager.highestUnlockedLevel)
            },
            onDailyClick = {
                soundManager.playButtonClick()
                startBloomboundLevel(1)
            },
            onLevelSelectClick = {
                soundManager.playButtonClick()
                showWorldMap()
            },
            onGuideClick = {
                soundManager.playButtonClick()
                showFieldGuide()
            },
            onSettingsClick = {
                soundManager.playButtonClick()
                showSettings()
            }
        )

        levelSelectionView = LevelSelectionView(
            context = this,
            levels = LevelRepository.levels,
            meadowLevels = LevelRepository.fullMeadowLevels,
            zenLevels = LevelRepository.zenLevels,
            progressManager = progressManager,
            onSelectLevel = { levelId ->
                soundManager.playButtonClick()
                startBloomboundLevel(levelId)
            },
            onSelectMeadowLevel = { levelId ->
                soundManager.playButtonClick()
                startBloomboundLevel(levelId)
            },
            onPlayDaily = {
                soundManager.playButtonClick()
                startBloomboundLevel(1)
            },
            onPlayEndless = { _ ->
                soundManager.playButtonClick()
                startBloomboundLevel(1)
            },
            onSelectZenLevel = { levelId ->
                soundManager.playButtonClick()
                startBloomboundLevel(levelId)
            },
            onBack = {
                soundManager.playButtonClick()
                showMainMenu()
            }
        )

        gameplayView = GameplayView(
            context = this,
            soundManager = soundManager,
            onPauseClick = {
                soundManager.playButtonClick()
                showPause()
            },
            onGuideClick = {
                soundManager.playButtonClick()
                showFieldGuide()
            },
            onUndoClick = {
                soundManager.playButtonClick()
            },
            onRestartClick = {
                soundManager.playButtonClick()
                currentSession?.let { startBloomboundLevel(it.level.id) }
            },
            onLoopExecuted = { path ->
                handleLoopPath(path)
            },
            onBoosterUsed = { booster, target ->
                handleBooster(booster, target)
            }
        ).also { gv ->
            gv.boardCanvas.hapticsEnabled = progressManager.hapticsEnabled
            gv.boardCanvas.onTargetSelected = { coord ->
                val mode = gv.boardCanvas.activeBoosterMode
                if (mode != null) {
                    handleBooster(mode, coord)
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                when (currentScreen) {
                    Screen.PLAYING -> showPause()
                    Screen.WORLD_MAP -> showMainMenu()
                    Screen.MAIN_MENU -> finish()
                }
            }
        })

        showMainMenu()
    }

    private fun switchToView(view: View) {
        rootContainer.removeAllViews()
        view.alpha = 0f
        rootContainer.addView(view)
        view.animate().alpha(1f).setDuration(160L).start()
    }

    private fun showMainMenu() {
        dismissDialog()
        currentScreen = Screen.MAIN_MENU
        mainMenuView.updateHighestUnlocked(progressManager.highestUnlockedLevel, false)
        switchToView(mainMenuView)
    }

    private fun showWorldMap() {
        dismissDialog()
        currentScreen = Screen.WORLD_MAP
        levelSelectionView.refresh()
        switchToView(levelSelectionView)
    }

    private fun startBloomboundLevel(levelId: Int) {
        dismissDialog()
        currentScreen = Screen.PLAYING
        val sagaLvl = SagaCatalog.getLevel(levelId)
        val spanCap = when {
            sagaLvl.cols <= 5 -> 8
            sagaLvl.id >= 20 || sagaLvl.id == 15 -> 12
            else -> 10
        }
        val level = BloomboundLevel(
            id = sagaLvl.id,
            world = sagaLvl.world,
            chapter = sagaLvl.chapter,
            title = sagaLvl.title,
            cols = sagaLvl.cols,
            rows = sagaLvl.rows,
            loopBudget = sagaLvl.moves.coerceIn(6, 10),
            vineBudget = when {
                sagaLvl.cols <= 4 -> 34
                sagaLvl.cols <= 5 -> 42
                else -> 54 + (sagaLvl.world * 3)
            },
            maxLoopSpan = spanCap,
            targetScore = sagaLvl.targetScore,
            starScores = sagaLvl.starScores,
            availableSpecies = sagaLvl.availableColors,
            goals = sagaLvl.goals,
            initialObstacles = sagaLvl.initialObstacles,
            hint = sagaLvl.hint,
            unlockNote = sagaLvl.unlockNote
        )
        val session = BloomboundEngine.createSession(level)
        currentSession = session
        gameplayView.boardCanvas.activeBoosterMode = null
        gameplayView.setBoosterPrompt(null)
        updateGameplayHud()
        switchToView(gameplayView)
    }

    private fun updateGameplayHud() {
        val s = currentSession ?: return
        gameplayView.bindBloomboundSession(
            session = s,
            shears = progressManager.boosterShears,
            sunbeam = progressManager.boosterPrismatic,
            bees = progressManager.boosterBees,
            dew = progressManager.boosterDewSplash
        )
    }

    private fun handleLoopPath(path: List<GridPoint>) {
        val s = currentSession ?: return
        if (s.status != BloomboundSession.SessionStatus.PLAYING) return
        val event = BloomboundEngine.executeVineLoop(s, path)
        if (event != null) {
            soundManager.playCloseLoop()
            soundManager.playFlowerBloom(event.newlyBloomed.size + event.cascadeBloomed.size)
            if (event.waterSplashes.isNotEmpty()) {
                soundManager.playDewdropCollect()
            }
            if (event.synergies.isNotEmpty()) {
                soundManager.playComboFanfare(event.synergies.size)
            }
            event.jubilationWord?.let { soundManager.playJubilationVoice(it) }
            gameplayView.boardCanvas.triggerBloomEffects(event)
        } else {
            soundManager.playInvalidPath()
            s.lastError?.let { gameplayView.boardCanvas.triggerRuleError(it) }
        }
        updateGameplayHud()

        when (s.status) {
            BloomboundSession.SessionStatus.VICTORY -> {
                gameplayView.boardCanvas.activeBoosterMode = null
                gameplayView.setBoosterPrompt(null)
                progressManager.recordLevelWin(
                    s.level.id,
                    SagaCatalog.levels.size,
                    s.starsEarned,
                    s.score
                )
                mainHandler.postDelayed({
                    soundManager.playVictory()
                    showVictoryDialog(s)
                }, 600L)
            }
            BloomboundSession.SessionStatus.OUT_OF_RESOURCES -> {
                gameplayView.boardCanvas.activeBoosterMode = null
                gameplayView.setBoosterPrompt(null)
                soundManager.playFailure()
                mainHandler.postDelayed({
                    showFailureDialog(s)
                }, 400L)
            }
            BloomboundSession.SessionStatus.PLAYING -> Unit
        }
    }

    private fun handleBooster(booster: String, target: CellCoord?) {
        val s = currentSession ?: return
        if (s.status != BloomboundSession.SessionStatus.PLAYING) return

        val stockCount = when (booster) {
            "SHEARS" -> progressManager.boosterShears
            "SUNBEAM_FLUTE" -> progressManager.boosterPrismatic
            "POLLINATOR_HIVE" -> progressManager.boosterBees
            "SPRING_DEW" -> progressManager.boosterDewSplash
            else -> 0
        }

        if (stockCount <= 0 && progressManager.coins < 40) {
            soundManager.playInvalidPath()
            gameplayView.boardCanvas.triggerRuleError("Need 40 coins to refill that garden tool.")
            return
        }

        // Targeted boosters arm target mode when tapped from the dock without a cell coordinate
        if ((booster == "SHEARS" || booster == "SUNBEAM_FLUTE") && target == null) {
            val nextMode = if (gameplayView.boardCanvas.activeBoosterMode == booster) null else booster
            gameplayView.boardCanvas.activeBoosterMode = nextMode
            gameplayView.setBoosterPrompt(nextMode)
            soundManager.playButtonClick()
            return
        }

        val applied = when (booster) {
            "SHEARS" -> target != null && BloomboundEngine.applyShears(s, target)
            "SUNBEAM_FLUTE" -> target != null && BloomboundEngine.applySunbeamFlute(s, target.row)
            "POLLINATOR_HIVE" -> BloomboundEngine.applyPollinatorHive(s)
            "SPRING_DEW" -> BloomboundEngine.applySpringDew(s)
            else -> false
        }

        if (!applied) {
            soundManager.playInvalidPath()
            s.lastError?.let { gameplayView.boardCanvas.triggerRuleError(it) }
            return
        }

        gameplayView.boardCanvas.activeBoosterMode = null
        gameplayView.setBoosterPrompt(null)

        if (stockCount > 0) {
            when (booster) {
                "SHEARS" -> progressManager.boosterShears--
                "SUNBEAM_FLUTE" -> progressManager.boosterPrismatic--
                "POLLINATOR_HIVE" -> progressManager.boosterBees--
                "SPRING_DEW" -> progressManager.boosterDewSplash--
            }
        } else {
            progressManager.coins -= 40
        }

        soundManager.playBooster()
        s.lastEvent?.let { ev ->
            gameplayView.boardCanvas.triggerBloomEffects(ev)
            ev.jubilationWord?.let { soundManager.playJubilationVoice(it) }
        }
        updateGameplayHud()

        if (s.status == BloomboundSession.SessionStatus.VICTORY) {
            progressManager.recordLevelWin(
                s.level.id,
                SagaCatalog.levels.size,
                s.starsEarned,
                s.score
            )
            mainHandler.postDelayed({
                soundManager.playVictory()
                showVictoryDialog(s)
            }, 600L)
        }
    }

    private fun showFieldGuide() {
        dismissDialog()
        activeDialog = HowToPlayDialog.show(this)
    }

    private fun showSettings() {
        dismissDialog()
        activeDialog = SettingsDialog.show(
            context = this,
            soundEnabled = progressManager.soundEnabled,
            musicEnabled = progressManager.musicEnabled,
            hapticsEnabled = progressManager.hapticsEnabled,
            onToggleSound = { enabled ->
                progressManager.soundEnabled = enabled
                soundManager.soundEnabled = enabled
                if (enabled) soundManager.playButtonClick()
            },
            onToggleMusic = { enabled ->
                progressManager.musicEnabled = enabled
                soundManager.setMusicEnabled(enabled)
            },
            onToggleHaptics = { enabled ->
                progressManager.hapticsEnabled = enabled
                soundManager.hapticsEnabled = enabled
                gameplayView.boardCanvas.hapticsEnabled = enabled
                if (enabled) soundManager.vibrate(14L)
            }
        )
    }

    private fun showPause() {
        dismissDialog()
        val s = currentSession ?: return
        activeDialog = PauseDialog.show(
            context = this,
            levelNumber = s.level.id,
            levelTitle = s.level.title,
            soundEnabled = progressManager.soundEnabled,
            musicEnabled = progressManager.musicEnabled,
            hapticsEnabled = progressManager.hapticsEnabled,
            onToggleSound = { enabled ->
                progressManager.soundEnabled = enabled
                soundManager.soundEnabled = enabled
                if (enabled) soundManager.playButtonClick()
            },
            onToggleMusic = { enabled ->
                progressManager.musicEnabled = enabled
                soundManager.setMusicEnabled(enabled)
            },
            onToggleHaptics = { enabled ->
                progressManager.hapticsEnabled = enabled
                soundManager.hapticsEnabled = enabled
                gameplayView.boardCanvas.hapticsEnabled = enabled
                if (enabled) soundManager.vibrate(14L)
            },
            onResume = {
                soundManager.playButtonClick()
            },
            onRestart = {
                soundManager.playButtonClick()
                startBloomboundLevel(s.level.id)
            },
            onLevelSelect = {
                soundManager.playButtonClick()
                showWorldMap()
            }
        )
    }

    private fun showVictoryDialog(session: BloomboundSession) {
        dismissDialog()
        val hasNext = session.level.id < SagaCatalog.levels.size
        val nextUnlock = if (hasNext) SagaCatalog.getLevel(session.level.id + 1).unlockNote else ""
        activeDialog = ResultDialog.showVictory(
            context = this,
            levelNumber = session.level.id,
            levelTitle = session.level.title,
            bloomedCount = session.score,
            loopsRemaining = session.loopsRemaining,
            vineRemaining = session.vineRemaining,
            stars = session.starsEarned,
            hasNextLevel = hasNext,
            nextLabel = if (hasNext) "Next Garden · Lv ${session.level.id + 1}" else "Garden Trail",
            chapterName = session.level.chapter,
            nextUnlockNote = nextUnlock,
            isZen = false,
            onNextLevel = {
                soundManager.playButtonClick()
                startBloomboundLevel(session.level.id + 1)
            },
            onReplay = {
                soundManager.playButtonClick()
                startBloomboundLevel(session.level.id)
            },
            onLevelSelect = {
                soundManager.playButtonClick()
                showWorldMap()
            }
        )
    }

    private fun showFailureDialog(session: BloomboundSession) {
        dismissDialog()
        activeDialog = ResultDialog.showFailure(
            context = this,
            levelNumber = session.level.id,
            bloomedCount = session.score,
            requiredCount = session.level.targetScore,
            reasonText = "Vine budget or loops depleted! Plan larger polygons and collect dewdrops to hydrate your vines.",
            onRetry = {
                soundManager.playButtonClick()
                startBloomboundLevel(session.level.id)
            },
            onLevelSelect = {
                soundManager.playButtonClick()
                showWorldMap()
            }
        )
    }

    private fun dismissDialog() {
        activeDialog?.dismiss()
        activeDialog = null
    }

    override fun onPause() {
        super.onPause()
        soundManager.stopMusic()
    }

    override fun onResume() {
        super.onResume()
        if (progressManager.musicEnabled) {
            soundManager.setMusicEnabled(true)
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        dismissDialog()
        soundManager.release()
    }
}
