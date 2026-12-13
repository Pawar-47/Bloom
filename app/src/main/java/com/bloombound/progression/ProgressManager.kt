package com.bloombound.progression

import android.content.Context
import android.content.SharedPreferences

class ProgressManager(context: Context) {

    private val prefs: SharedPreferences =
        context.getSharedPreferences("bloombound_prefs", Context.MODE_PRIVATE)

    var highestUnlockedLevel: Int
        get() = prefs.getInt(KEY_HIGHEST_UNLOCKED, 1).coerceAtLeast(1)
        set(value) = prefs.edit().putInt(KEY_HIGHEST_UNLOCKED, value).apply()

    var coins: Int
        get() = prefs.getInt(KEY_COINS, 250).coerceAtLeast(0)
        set(value) = prefs.edit().putInt(KEY_COINS, value).apply()

    var lives: Int
        get() = prefs.getInt(KEY_LIVES, 5).coerceIn(0, 5)
        set(value) = prefs.edit().putInt(KEY_LIVES, value).apply()

    var boosterShears: Int
        get() = prefs.getInt(KEY_BOOSTER_SHEARS, 3).coerceAtLeast(0)
        set(value) = prefs.edit().putInt(KEY_BOOSTER_SHEARS, value).apply()

    var boosterBees: Int
        get() = prefs.getInt(KEY_BOOSTER_BEES, 2).coerceAtLeast(0)
        set(value) = prefs.edit().putInt(KEY_BOOSTER_BEES, value).apply()

    var boosterPrismatic: Int
        get() = prefs.getInt(KEY_BOOSTER_PRISMATIC, 2).coerceAtLeast(0)
        set(value) = prefs.edit().putInt(KEY_BOOSTER_PRISMATIC, value).apply()

    var boosterDewSplash: Int
        get() = prefs.getInt(KEY_BOOSTER_DEW_SPLASH, 2).coerceAtLeast(0)
        set(value) = prefs.edit().putInt(KEY_BOOSTER_DEW_SPLASH, value).apply()

    var soundEnabled: Boolean
        get() = prefs.getBoolean(KEY_SOUND_ENABLED, true)
        set(value) = prefs.edit().putBoolean(KEY_SOUND_ENABLED, value).apply()

    var musicEnabled: Boolean
        get() = prefs.getBoolean(KEY_MUSIC_ENABLED, true)
        set(value) = prefs.edit().putBoolean(KEY_MUSIC_ENABLED, value).apply()

    var hapticsEnabled: Boolean
        get() = prefs.getBoolean(KEY_HAPTICS_ENABLED, true)
        set(value) = prefs.edit().putBoolean(KEY_HAPTICS_ENABLED, value).apply()

    var endlessSolvedCount: Int
        get() = prefs.getInt(KEY_ENDLESS_SOLVED, 0).coerceAtLeast(0)
        private set(value) = prefs.edit().putInt(KEY_ENDLESS_SOLVED, value).apply()

    var zenCompletedCount: Int
        get() = prefs.getInt(KEY_ZEN_COMPLETED, 0).coerceAtLeast(0)
        private set(value) = prefs.edit().putInt(KEY_ZEN_COMPLETED, value).apply()

    fun isLevelCompleted(levelId: Int): Boolean =
        prefs.getBoolean("level_${levelId}_completed", false)

    fun getStars(levelId: Int): Int =
        prefs.getInt("level_${levelId}_stars", 0)

    fun recordLevelWin(levelId: Int, totalLevels: Int, stars: Int, score: Int = 0) {
        val prevStars = getStars(levelId)
        val editor = prefs.edit()
        editor.putBoolean("level_${levelId}_completed", true)
        if (stars > prevStars) {
            editor.putInt("level_${levelId}_stars", stars)
        }
        val nextUnlock = (levelId + 1).coerceAtMost(totalLevels)
        if (nextUnlock > highestUnlockedLevel) {
            editor.putInt(KEY_HIGHEST_UNLOCKED, nextUnlock)
        }
        val coinsEarned = stars * 30 + 50
        editor.putInt(KEY_COINS, coins + coinsEarned)
        editor.apply()
    }

    fun isMeadowCompleted(levelId: Int): Boolean =
        prefs.getBoolean("meadow_${levelId}_completed", false)

    fun getMeadowStars(levelId: Int): Int =
        prefs.getInt("meadow_${levelId}_stars", 0)

    fun recordMeadowWin(levelId: Int, stars: Int) {
        val prevStars = getMeadowStars(levelId)
        val editor = prefs.edit()
        editor.putBoolean("meadow_${levelId}_completed", true)
        if (stars > prevStars) {
            editor.putInt("meadow_${levelId}_stars", stars)
        }
        editor.apply()
    }

    fun isDailyCompleted(dateKey: String): Boolean =
        prefs.getBoolean("daily_${dateKey}_completed", false)

    fun recordDailyWin(dateKey: String) {
        prefs.edit().putBoolean("daily_${dateKey}_completed", true).apply()
    }

    fun incrementEndlessSolved() {
        endlessSolvedCount += 1
    }

    fun incrementZenCompleted() {
        zenCompletedCount += 1
    }

    companion object {
        private const val KEY_HIGHEST_UNLOCKED = "highest_unlocked_level"
        private const val KEY_COINS = "coins"
        private const val KEY_LIVES = "lives"
        private const val KEY_BOOSTER_SHEARS = "booster_shears"
        private const val KEY_BOOSTER_BEES = "booster_bees"
        private const val KEY_BOOSTER_PRISMATIC = "booster_prismatic"
        private const val KEY_BOOSTER_DEW_SPLASH = "booster_dew_splash"
        private const val KEY_SOUND_ENABLED = "sound_enabled"
        private const val KEY_MUSIC_ENABLED = "music_enabled"
        private const val KEY_HAPTICS_ENABLED = "haptics_enabled"
        private const val KEY_ENDLESS_SOLVED = "endless_solved_count"
        private const val KEY_ZEN_COMPLETED = "zen_completed_count"
    }
}
