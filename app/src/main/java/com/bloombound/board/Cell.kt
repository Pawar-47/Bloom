package com.bloombound.board

data class CellCoord(val col: Int, val row: Int) {
    fun key(): String = "$col,$row"
}

enum class CellContent {
    EMPTY_SOIL,
    FLOWER,
    OBSTACLE
}

data class Cell(
    val col: Int,
    val row: Int,
    val content: CellContent = CellContent.EMPTY_SOIL
)
