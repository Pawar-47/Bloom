package com.bloombound.drawing

import com.bloombound.board.CellCoord
import com.bloombound.board.GridPoint
import kotlin.math.abs

object PolygonGeometry {

    fun isOrthogonallyAdjacent(a: GridPoint, b: GridPoint): Boolean {
        val dx = abs(a.x - b.x)
        val dy = abs(a.y - b.y)
        return dx + dy == 1
    }

    fun edgeKey(a: GridPoint, b: GridPoint): String {
        return if (a.x < b.x || (a.x == b.x && a.y < b.y)) {
            "${a.x},${a.y}-${b.x},${b.y}"
        } else {
            "${b.x},${b.y}-${a.x},${a.y}"
        }
    }

    fun isPointInPolygon(px: Double, py: Double, polygon: List<GridPoint>): Boolean {
        if (polygon.size < 4) return false
        var inside = false
        var j = polygon.size - 1
        for (i in polygon.indices) {
            val xi = polygon[i].x.toDouble()
            val yi = polygon[i].y.toDouble()
            val xj = polygon[j].x.toDouble()
            val yj = polygon[j].y.toDouble()

            val intersect = ((yi > py) != (yj > py)) &&
                (px < (xj - xi) * (py - yi) / (yj - yi) + xi)
            if (intersect) {
                inside = !inside
            }
            j = i
        }
        return inside
    }

    fun getEnclosedCells(closedLoopPoints: List<GridPoint>, cols: Int, rows: Int): List<CellCoord> {
        if (closedLoopPoints.size < 5) return emptyList()
        val polygon = closedLoopPoints.dropLast(1)
        val enclosed = mutableListOf<CellCoord>()
        for (row in 0 until rows) {
            for (col in 0 until cols) {
                val cx = col + 0.5
                val cy = row + 0.5
                if (isPointInPolygon(cx, cy, polygon)) {
                    enclosed.add(CellCoord(col, row))
                }
            }
        }
        return enclosed
    }
}
