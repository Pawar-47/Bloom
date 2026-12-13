package com.bloombound.game

import com.bloombound.levels.LevelData

object GameRules {
    const val MIN_CLOSED_LOOP_VINE = 4

    fun computeStars(level: LevelData, loopsRemaining: Int, vineRemaining: Int): Int {
        if (level.isZen) return 3
        return when {
            loopsRemaining >= level.threeStarMinLoopsRemaining &&
                vineRemaining >= level.threeStarMinVineRemaining -> 3
            vineRemaining >= 1 || loopsRemaining >= 1 -> 2
            else -> 1
        }
    }

    fun isVictory(bloomedCount: Int, requiredCount: Int): Boolean =
        bloomedCount >= requiredCount

    fun isFailure(
        bloomedCount: Int,
        requiredCount: Int,
        loopsRemaining: Int,
        vineRemaining: Int,
        meadowSatisfied: Boolean = true,
        isZen: Boolean = false
    ): Boolean {
        if (isZen) return false
        val solved = bloomedCount >= requiredCount && meadowSatisfied
        return !solved && (loopsRemaining <= 0 || vineRemaining < MIN_CLOSED_LOOP_VINE)
    }
}
