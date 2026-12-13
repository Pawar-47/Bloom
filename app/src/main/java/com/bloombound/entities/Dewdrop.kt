package com.bloombound.entities

import com.bloombound.board.CellCoord

data class Dewdrop(
    val coord: CellCoord,
    val vineBonus: Int,
    val collected: Boolean = false
)
