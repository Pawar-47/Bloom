package com.bloombound.levels

import com.bloombound.board.CellCoord
import com.bloombound.drawing.BoardValidationSnapshot
import com.bloombound.drawing.FlowerCellBinding
import com.bloombound.drawing.LoopValidator
import com.bloombound.entities.Dewdrop

data class LevelValidationReport(
    val levelId: Int,
    val valid: Boolean,
    val errors: List<String>
)

object LevelValidator {

    fun validateLevel(level: LevelData): LevelValidationReport {
        val errors = mutableListOf<String>()

        if (level.cols <= 0 || level.rows <= 0) {
            errors.add("Board dimensions must be positive.")
        }
        if (level.maxLoops <= 0) {
            errors.add("maxLoops must be positive.")
        }
        if (level.vineBudget < 4) {
            errors.add("vineBudget must be at least 4.")
        }
        if (level.requiredFlowerCount != level.flowers.size) {
            errors.add("requiredFlowerCount must match flowers.size.")
        }

        val occupiedFlowerCells = HashSet<String>()
        val flowerAnchors = HashSet<String>()
        val groupSizes = HashMap<String, Int?>()
        val bindings = HashMap<String, FlowerCellBinding>()

        for (f in level.flowers) {
            val c = f.coord
            if (c.col < 0 || c.col + f.spanCols > level.cols || c.row < 0 || c.row + f.spanRows > level.rows) {
                errors.add("Flower (${c.col},${c.row}) ${f.spanCols}x${f.spanRows} out of bounds.")
            }
            val ak = c.key()
            flowerAnchors.add(ak)
            groupSizes[ak] = f.requiredGroupSize
            for (dc in 0 until f.spanCols) {
                for (dr in 0 until f.spanRows) {
                    val ck = CellCoord(c.col + dc, c.row + dr).key()
                    if (!occupiedFlowerCells.add(ck)) {
                        errors.add("Duplicate/overlapping flower cell at ($ck).")
                    }
                    bindings[ck] = FlowerCellBinding(
                        anchorKey = ak,
                        anchor = c,
                        footprintCount = f.spanCols * f.spanRows,
                        requiredGroupSize = f.requiredGroupSize,
                        unbloomed = true
                    )
                }
            }
        }

        val obstacleKeys = HashSet<String>()
        for (o in level.obstacles) {
            if (o.col !in 0 until level.cols || o.row !in 0 until level.rows) {
                errors.add("Obstacle (${o.col},${o.row}) out of bounds.")
            }
            if (!obstacleKeys.add(o.key())) {
                errors.add("Duplicate obstacle at (${o.col},${o.row}).")
            }
            if (occupiedFlowerCells.contains(o.key())) {
                errors.add("Flower and obstacle overlap at (${o.col},${o.row}).")
            }
        }

        val dewdropsByKey = HashMap<String, Dewdrop>()
        for (d in level.dewdrops) {
            val c = d.coord
            if (c.col !in 0 until level.cols || c.row !in 0 until level.rows) {
                errors.add("Dewdrop (${c.col},${c.row}) out of bounds.")
            }
            if (occupiedFlowerCells.contains(c.key()) || obstacleKeys.contains(c.key()) || dewdropsByKey.containsKey(c.key())) {
                errors.add("Dewdrop overlaps another entity at (${c.col},${c.row}).")
            }
            dewdropsByKey[c.key()] = Dewdrop(c, d.vineBonus, collected = false)
        }

        val unbloomed = HashSet(flowerAnchors)
        val coveredCells = HashSet<String>()
        var remainingLoops = level.maxLoops
        var remainingVine = level.vineBudget

        for ((idx, loop) in level.expectedSolution.withIndex()) {
            val result = LoopValidator.validateClosedLoop(
                loop.points,
                BoardValidationSnapshot(
                    cols = level.cols,
                    rows = level.rows,
                    unbloomedFlowerKeys = unbloomed,
                    allFlowerGroupSizes = groupSizes,
                    dewdropsByKey = dewdropsByKey,
                    obstacleKeys = obstacleKeys,
                    remainingLoops = remainingLoops,
                    remainingVine = remainingVine,
                    flowerCellBindings = bindings,
                    unlimitedResources = level.isZen
                )
            )
            if (!result.valid) {
                errors.add("Solution loop #${idx + 1} invalid: ${result.reason} (${result.message})")
                break
            }
            for (cell in result.enclosedCells) {
                coveredCells.add(cell.key())
            }
            for (c in result.enclosedUnbloomedFlowers) {
                val ak = c.key()
                unbloomed.remove(ak)
                for (b in bindings.values) {
                    if (b.anchorKey == ak) b.unbloomed = false
                }
            }
            for (d in result.enclosedDewdrops) {
                dewdropsByKey[d.coord.key()] = d.copy(collected = true)
            }
            remainingLoops -= 1
            remainingVine = remainingVine - result.edgeCount + result.vineBonusGained
        }

        if (unbloomed.isNotEmpty()) {
            errors.add("Expected solution leaves ${unbloomed.size} unbloomed flowers.")
        }

        if (level.mode == GameMode.FULL_MEADOW) {
            val targetCells = level.cols * level.rows - obstacleKeys.size
            if (coveredCells.size < targetCells) {
                errors.add("Full Meadow solution covers ${coveredCells.size}/$targetCells non-rock cells.")
            }
        }

        if (!level.isZen &&
            (remainingLoops < level.threeStarMinLoopsRemaining ||
                remainingVine < level.threeStarMinVineRemaining)
        ) {
            errors.add("Expected solution does not meet 3-star threshold.")
        }

        return LevelValidationReport(level.id, errors.isEmpty(), errors)
    }

    fun validateAll(levels: List<LevelData>): List<LevelValidationReport> =
        levels.map { validateLevel(it) }
}
