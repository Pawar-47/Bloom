package com.bloombound.board

import com.bloombound.drawing.FlowerCellBinding
import com.bloombound.entities.Dewdrop
import com.bloombound.entities.Flower
import com.bloombound.entities.FlowerState
import com.bloombound.entities.Obstacle

data class BoardModel(
    val cols: Int,
    val rows: Int,
    val flowers: List<Flower>,
    val dewdrops: List<Dewdrop> = emptyList(),
    val obstacles: List<Obstacle>
) {
    fun unbloomedFlowerKeys(): Set<String> =
        flowers.filter { it.state == FlowerState.BUD }.map { it.coord.key() }.toSet()

    fun allFlowerGroupSizes(): Map<String, Int?> =
        flowers.associate { it.coord.key() to it.requiredGroupSize }

    fun buildFlowerBindings(): Map<String, FlowerCellBinding> {
        val map = HashMap<String, FlowerCellBinding>()
        for (f in flowers) {
            val anchorKey = f.coord.key()
            val footprint = f.spanCols * f.spanRows
            val unbloomed = f.state == FlowerState.BUD
            for (dc in 0 until f.spanCols) {
                for (dr in 0 until f.spanRows) {
                    val ck = CellCoord(f.coord.col + dc, f.coord.row + dr).key()
                    map[ck] = FlowerCellBinding(
                        anchorKey = anchorKey,
                        anchor = f.coord,
                        footprintCount = footprint,
                        requiredGroupSize = f.requiredGroupSize,
                        unbloomed = unbloomed
                    )
                }
            }
        }
        return map
    }

    fun dewdropsByKey(): Map<String, Dewdrop> =
        dewdrops.associateBy { it.coord.key() }

    fun obstacleKeys(): Set<String> =
        obstacles.map { it.coord.key() }.toSet()

    fun bloomedCount(): Int =
        flowers.count { it.state != FlowerState.BUD }
}
