package com.bloombound.entities

import com.bloombound.board.CellCoord

enum class ObstacleKind {
    ROCK
}

data class Obstacle(
    val coord: CellCoord,
    val kind: ObstacleKind = ObstacleKind.ROCK,
    val variant: Int = 0
)
