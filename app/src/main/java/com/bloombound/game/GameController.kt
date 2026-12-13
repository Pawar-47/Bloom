package com.bloombound.game

import com.bloombound.board.GridPoint
import com.bloombound.drawing.BoardValidationSnapshot
import com.bloombound.drawing.LoopValidationResult
import com.bloombound.drawing.LoopValidator
import com.bloombound.drawing.VinePath
import com.bloombound.entities.FlowerState
import com.bloombound.levels.GameMode
import com.bloombound.levels.LevelData

data class LoopSubmissionOutcome(
    val session: GameSession,
    val validation: LoopValidationResult,
    val newlyBloomedCount: Int,
    val vineBonusGained: Int
)

class GameController(initialLevel: LevelData) {

    var session: GameSession = GameSession.create(initialLevel)
        private set

    fun startLevel(level: LevelData) {
        session = GameSession.create(level)
    }

    fun restartLevel() {
        session = GameSession.create(session.level)
    }

    fun submitLoop(points: List<GridPoint>): LoopSubmissionOutcome {
        val snapshot = BoardValidationSnapshot(
            cols = session.board.cols,
            rows = session.board.rows,
            unbloomedFlowerKeys = session.board.unbloomedFlowerKeys(),
            allFlowerGroupSizes = session.board.allFlowerGroupSizes(),
            dewdropsByKey = session.board.dewdropsByKey(),
            obstacleKeys = session.board.obstacleKeys(),
            remainingLoops = session.remainingLoops,
            remainingVine = session.remainingVine,
            flowerCellBindings = session.board.buildFlowerBindings(),
            unlimitedResources = session.level.isZen
        )

        val validation = LoopValidator.validateClosedLoop(points, snapshot)
        if (!validation.valid) {
            return LoopSubmissionOutcome(session, validation, 0, 0)
        }

        val undoSnap = MoveUndoSnapshot(
            completedLoops = session.completedLoops.toList(),
            bloomedKeys = session.board.flowers
                .filter { it.state != FlowerState.BUD }
                .map { it.coord.key() }
                .toSet(),
            collectedDewdropKeys = session.board.dewdrops
                .filter { it.collected }
                .map { it.coord.key() }
                .toSet(),
            remainingLoops = session.remainingLoops,
            remainingVine = session.remainingVine
        )

        val newlyBloomedSet = validation.enclosedUnbloomedFlowers.map { it.key() }.toSet()
        val updatedFlowers = session.board.flowers.map { flower ->
            if (newlyBloomedSet.contains(flower.coord.key())) {
                flower.copy(state = FlowerState.BLOOMING, bloomProgress = 0f)
            } else {
                flower
            }
        }

        val collectedDewSet = validation.enclosedDewdrops.map { it.coord.key() }.toSet()
        val updatedDewdrops = session.board.dewdrops.map { d ->
            if (collectedDewSet.contains(d.coord.key())) d.copy(collected = true) else d
        }

        val isZen = session.level.isZen
        val nextLoops = if (isZen) session.remainingLoops else session.remainingLoops - 1
        val nextVine = if (isZen) {
            session.remainingVine
        } else {
            session.remainingVine - validation.edgeCount + validation.vineBonusGained
        }
        val newVinePath = VinePath(
            points = points.toList(),
            edgeCount = validation.edgeCount,
            enclosedCells = validation.enclosedCells,
            bloomedFlowerCoords = validation.enclosedUnbloomedFlowers,
            collectedDewdropCoords = validation.enclosedDewdrops.map { it.coord },
            vineBonusGained = validation.vineBonusGained
        )

        val updatedBoard = session.board.copy(flowers = updatedFlowers, dewdrops = updatedDewdrops)
        val updatedLoops = session.completedLoops + newVinePath
        val bloomedCount = updatedBoard.bloomedCount()
        val required = session.level.requiredFlowerCount

        val meadowSatisfied = if (session.level.mode == GameMode.FULL_MEADOW) {
            val covered = HashSet<String>()
            for (l in updatedLoops) {
                for (c in l.enclosedCells) covered.add(c.key())
            }
            covered.size >= (session.level.cols * session.level.rows - updatedBoard.obstacles.size)
        } else true

        val outcome = when {
            GameRules.isVictory(bloomedCount, required) && meadowSatisfied ->
                GameSession.SessionOutcome.VICTORY
            GameRules.isFailure(bloomedCount, required, nextLoops, nextVine, meadowSatisfied, isZen) ->
                GameSession.SessionOutcome.FAILURE
            else -> GameSession.SessionOutcome.ACTIVE
        }

        val stars = if (outcome == GameSession.SessionOutcome.VICTORY) {
            GameRules.computeStars(session.level, nextLoops, nextVine)
        } else 0

        session = session.copy(
            board = updatedBoard,
            completedLoops = updatedLoops,
            remainingLoops = nextLoops,
            remainingVine = nextVine,
            undoStack = session.undoStack + undoSnap,
            status = outcome,
            starsEarned = stars
        )

        return LoopSubmissionOutcome(
            session,
            validation,
            validation.enclosedUnbloomedFlowers.size,
            validation.vineBonusGained
        )
    }

    fun undo(): Boolean {
        val last = session.undoStack.lastOrNull() ?: return false
        val restoredFlowers = session.board.flowers.map { f ->
            val wasBloomed = last.bloomedKeys.contains(f.coord.key())
            f.copy(
                state = if (wasBloomed) FlowerState.BLOOMED else FlowerState.BUD,
                bloomProgress = if (wasBloomed) 1f else 0f
            )
        }
        val restoredDewdrops = session.board.dewdrops.map { d ->
            d.copy(collected = last.collectedDewdropKeys.contains(d.coord.key()))
        }
        session = session.copy(
            board = session.board.copy(flowers = restoredFlowers, dewdrops = restoredDewdrops),
            completedLoops = last.completedLoops,
            remainingLoops = last.remainingLoops,
            remainingVine = last.remainingVine,
            undoStack = session.undoStack.dropLast(1),
            status = GameSession.SessionOutcome.ACTIVE,
            starsEarned = 0
        )
        return true
    }
}
