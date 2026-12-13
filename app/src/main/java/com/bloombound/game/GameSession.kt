package com.bloombound.game

import com.bloombound.board.BoardModel
import com.bloombound.drawing.VinePath
import com.bloombound.entities.Dewdrop
import com.bloombound.entities.Flower
import com.bloombound.entities.Obstacle
import com.bloombound.levels.LevelData

data class MoveUndoSnapshot(
    val completedLoops: List<VinePath>,
    val bloomedKeys: Set<String>,
    val collectedDewdropKeys: Set<String>,
    val remainingLoops: Int,
    val remainingVine: Int
)

data class GameSession(
    val level: LevelData,
    val board: BoardModel,
    val completedLoops: List<VinePath>,
    val remainingLoops: Int,
    val remainingVine: Int,
    val undoStack: List<MoveUndoSnapshot>,
    val status: SessionOutcome = SessionOutcome.ACTIVE,
    val starsEarned: Int = 0
) {
    enum class SessionOutcome { ACTIVE, VICTORY, FAILURE }

    fun coveredCellCount(): Int {
        val covered = HashSet<String>()
        for (loop in completedLoops) {
            for (c in loop.enclosedCells) {
                covered.add(c.key())
            }
        }
        return covered.size
    }

    fun totalNonRockCells(): Int = level.cols * level.rows - board.obstacles.size

    companion object {
        fun create(level: LevelData): GameSession {
            val flowers = level.flowers.mapIndexed { idx, spec ->
                Flower.create(
                    coord = spec.coord,
                    levelId = level.id,
                    index = idx,
                    requiredGroupSize = spec.requiredGroupSize,
                    spanCols = spec.spanCols,
                    spanRows = spec.spanRows
                )
            }
            val dewdrops = level.dewdrops.map { spec ->
                Dewdrop(coord = spec.coord, vineBonus = spec.vineBonus, collected = false)
            }
            val obstacles = level.obstacles.mapIndexed { idx, coord ->
                Obstacle(coord = coord, variant = (level.id + idx) % 3)
            }
            return GameSession(
                level = level,
                board = BoardModel(level.cols, level.rows, flowers, dewdrops, obstacles),
                completedLoops = emptyList(),
                remainingLoops = level.maxLoops,
                remainingVine = level.vineBudget,
                undoStack = emptyList()
            )
        }
    }
}
