package com.bloombound.levels

import com.bloombound.board.CellCoord
import com.bloombound.board.GridPoint

enum class GameMode {
    CLASSIC,
    FULL_MEADOW,
    DAILY_SEED,
    ENDLESS,
    ZEN_GARDEN
}

data class FlowerSpec(
    val coord: CellCoord,
    val requiredGroupSize: Int? = null,
    val spanCols: Int = 1,
    val spanRows: Int = 1
)

data class DewdropSpec(
    val coord: CellCoord,
    val vineBonus: Int
)

data class LevelSolutionLoop(val points: List<GridPoint>)

data class LevelData(
    val id: Int,
    val title: String,
    val chapter: String,
    val hint: String,
    val cols: Int,
    val rows: Int,
    val flowers: List<FlowerSpec>,
    val dewdrops: List<DewdropSpec> = emptyList(),
    val obstacles: List<CellCoord>,
    val requiredFlowerCount: Int,
    val maxLoops: Int,
    val vineBudget: Int,
    val threeStarMinLoopsRemaining: Int,
    val threeStarMinVineRemaining: Int,
    val expectedSolution: List<LevelSolutionLoop>,
    val mode: GameMode = GameMode.CLASSIC,
    val isZen: Boolean = false
)
