package com.bloombound.drawing

import com.bloombound.board.CellCoord
import com.bloombound.board.GridPoint

data class VinePath(
    val points: List<GridPoint>,
    val edgeCount: Int,
    val enclosedCells: List<CellCoord>,
    val bloomedFlowerCoords: List<CellCoord>,
    val collectedDewdropCoords: List<CellCoord> = emptyList(),
    val vineBonusGained: Int = 0
)
