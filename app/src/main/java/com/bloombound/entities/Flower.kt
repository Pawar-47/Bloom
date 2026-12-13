package com.bloombound.entities

import android.graphics.Color
import com.bloombound.board.CellCoord

enum class FlowerType(val primaryColor: Int, val secondaryColor: Int, val centerColor: Int, val symbol: String, val displayName: String) {
    PEONY(Color.parseColor("#FF6B9D"), Color.parseColor("#F43F5E"), Color.parseColor("#FDE047"), "🌸", "Peony"),
    SUNFLOWER(Color.parseColor("#FBBF24"), Color.parseColor("#D97706"), Color.parseColor("#78350F"), "🌻", "Sunflower"),
    POPPY(Color.parseColor("#EF4444"), Color.parseColor("#B91C1C"), Color.parseColor("#1F2937"), "🌺", "Poppy"),
    ORCHID(Color.parseColor("#C084FC"), Color.parseColor("#7E22CE"), Color.parseColor("#38BDF8"), "🪻", "Orchid"),
    BLUEBELL(Color.parseColor("#38BDF8"), Color.parseColor("#0369A1"), Color.parseColor("#FFFFFF"), "🩵", "Bluebell"),
    CLOVER(Color.parseColor("#34D399"), Color.parseColor("#047857"), Color.parseColor("#ECFDF5"), "🍀", "Clover"),
    PRISMATIC(Color.parseColor("#F472B6"), Color.parseColor("#60A5FA"), Color.parseColor("#FDE047"), "🌟", "Prismatic")
}

enum class SpecialTileType {
    NONE, DEWDROP, SUNBURST_BOMB, BEE
}

enum class ObstacleType {
    NONE, WEED, POT, STONE
}

data class SagaCell(
    val id: String,
    var col: Int,
    var row: Int,
    var flowerType: FlowerType,
    var special: SpecialTileType = SpecialTileType.NONE,
    var obstacle: ObstacleType = ObstacleType.NONE,
    var obstacleHp: Int = 0,
    var scale: Float = 1f,
    var offsetY: Float = 0f,
    var wobble: Float = 0f,
    var isLoopEnclosed: Boolean = false
) {
    val coord: CellCoord get() = CellCoord(col, row)
}

// Retain legacy flower entity for backward compatibility
enum class FlowerVariety {
    TULIP, DAISY, ANEMONE, BUTTERCUP, LAVENDER, PEONY, SUNFLOWER, LOTUS
}

enum class FlowerState {
    BUD, BLOOMING, BLOOMED
}

data class Flower(
    val coord: CellCoord,
    val spanCols: Int = 1,
    val spanRows: Int = 1,
    val variety: FlowerVariety = FlowerVariety.PEONY,
    val petalColor: Int = Color.parseColor("#FF6B9D"),
    val centerColor: Int = Color.parseColor("#FDE047"),
    val requiredGroupSize: Int? = null,
    val state: FlowerState = FlowerState.BUD,
    val bloomProgress: Float = 0f
) {
    /** A Giant Blossom covers more than one garden tile. */
    val isGiant: Boolean get() = spanCols > 1 || spanRows > 1
}
