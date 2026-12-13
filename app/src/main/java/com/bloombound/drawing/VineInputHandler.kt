package com.bloombound.drawing

import com.bloombound.board.BoardMetrics
import com.bloombound.board.GridPoint
import kotlin.math.hypot
import kotlin.math.roundToInt
import kotlin.math.sign

class VineInputHandler(
    private val cols: Int,
    private val rows: Int
) {
    val activePoints = mutableListOf<GridPoint>()
    var isDrawing: Boolean = false
        private set

    fun findNearestIntersection(
        px: Float,
        py: Float,
        metrics: BoardMetrics,
        toleranceFactor: Float = 0.45f
    ): GridPoint? {
        val gx = ((px - metrics.boardLeft) / metrics.cellSize).roundToInt()
        val gy = ((py - metrics.boardTop) / metrics.cellSize).roundToInt()
        if (gx !in 0..cols || gy !in 0..rows) return null

        val ix = metrics.boardLeft + gx * metrics.cellSize
        val iy = metrics.boardTop + gy * metrics.cellSize
        return if (hypot(px - ix, py - iy) <= metrics.cellSize * toleranceFactor) {
            GridPoint(gx, gy)
        } else {
            null
        }
    }

    fun startPath(start: GridPoint) {
        activePoints.clear()
        activePoints.add(start)
        isDrawing = true
    }

    sealed class MoveResult {
        object Ignored : MoveResult()
        data class Progressed(val edgeCount: Int) : MoveResult()
        data class Closed(val loopPoints: List<GridPoint>) : MoveResult()
        data class RejectedStep(val reason: AppendStepResult) : MoveResult()
    }

    fun stepToward(
        target: GridPoint,
        pointerX: Float,
        pointerY: Float,
        metrics: BoardMetrics
    ): MoveResult {
        if (!isDrawing || activePoints.isEmpty()) return MoveResult.Ignored
        val last = activePoints.last()
        if (last == target) return MoveResult.Ignored

        if (last.x == target.x || last.y == target.y) {
            val dx = (target.x - last.x).sign
            val dy = (target.y - last.y).sign
            var cx = last.x
            var cy = last.y
            var progressed = false

            while (cx != target.x || cy != target.y) {
                val next = GridPoint(cx + dx, cy + dy)
                val check = LoopValidator.checkAppendPoint(activePoints, next, cols, rows)
                when (check) {
                    AppendStepResult.ADDED -> {
                        activePoints.add(next)
                        progressed = true
                        cx = next.x
                        cy = next.y
                    }
                    AppendStepResult.CLOSED_LOOP -> {
                        activePoints.add(next)
                        val closed = activePoints.toList()
                        activePoints.clear()
                        isDrawing = false
                        return MoveResult.Closed(closed)
                    }
                    else -> {
                        return if (progressed) {
                            MoveResult.Progressed(activePoints.size - 1)
                        } else {
                            MoveResult.RejectedStep(check)
                        }
                    }
                }
            }
            return if (progressed) MoveResult.Progressed(activePoints.size - 1) else MoveResult.Ignored
        }

        // Resolve accidental diagonal touch smoothly to closest orthogonal step
        val stepX = GridPoint(last.x + (target.x - last.x).sign, last.y)
        val stepY = GridPoint(last.x, last.y + (target.y - last.y).sign)
        val validX = LoopValidator.checkAppendPoint(activePoints, stepX, cols, rows).let {
            it == AppendStepResult.ADDED || it == AppendStepResult.CLOSED_LOOP
        }
        val validY = LoopValidator.checkAppendPoint(activePoints, stepY, cols, rows).let {
            it == AppendStepResult.ADDED || it == AppendStepResult.CLOSED_LOOP
        }

        return when {
            validX && !validY -> stepToward(stepX, pointerX, pointerY, metrics)
            !validX && validY -> stepToward(stepY, pointerX, pointerY, metrics)
            validX && validY -> {
                val dx = hypot(
                    pointerX - (metrics.boardLeft + stepX.x * metrics.cellSize),
                    pointerY - (metrics.boardTop + stepX.y * metrics.cellSize)
                )
                val dy = hypot(
                    pointerX - (metrics.boardLeft + stepY.x * metrics.cellSize),
                    pointerY - (metrics.boardTop + stepY.y * metrics.cellSize)
                )
                stepToward(if (dx <= dy) stepX else stepY, pointerX, pointerY, metrics)
            }
            else -> MoveResult.Ignored
        }
    }

    fun cancelPath(): Int {
        val count = activePoints.size
        activePoints.clear()
        isDrawing = false
        return count
    }
}
