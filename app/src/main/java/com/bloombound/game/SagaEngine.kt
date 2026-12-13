package com.bloombound.game

import com.bloombound.board.CellCoord
import com.bloombound.entities.FlowerType
import com.bloombound.entities.ObstacleType
import com.bloombound.entities.SagaCell
import com.bloombound.entities.SpecialTileType
import kotlin.math.abs
import kotlin.random.Random

enum class GoalType {
    COLLECT_FLOWER, CLEAR_WEEDS, BREAK_POTS, REACH_SCORE
}

data class SagaGoal(
    val type: GoalType,
    val flowerType: FlowerType? = null,
    val target: Int,
    var current: Int = 0
)

data class SagaObstacleSpec(
    val col: Int,
    val row: Int,
    val type: ObstacleType,
    val hp: Int = if (type == ObstacleType.POT) 2 else 1
)

data class SagaLevel(
    val id: Int,
    val world: Int,
    val chapter: String,
    val title: String,
    val cols: Int = 6,
    val rows: Int = 6,
    val moves: Int = 18,
    val targetScore: Int = 4000,
    val starScores: Triple<Int, Int, Int> = Triple(2500, 4500, 7000),
    val availableColors: List<FlowerType> = listOf(FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.POPPY),
    val goals: List<SagaGoal>,
    val initialObstacles: List<SagaObstacleSpec> = emptyList(),
    val hint: String = "",
    val unlockNote: String = ""
)

data class BloomEvent(
    val coords: List<CellCoord>,
    val color: FlowerType,
    val isLoop: Boolean,
    val enclosedCoords: List<CellCoord>,
    val comboMultiplier: Int,
    val pointsEarned: Int
)

class SagaSession(
    val level: SagaLevel,
    val board: Array<Array<SagaCell>>,
    var movesLeft: Int,
    var score: Int = 0,
    var starsEarned: Int = 0,
    val goals: List<SagaGoal>,
    var activePath: MutableList<CellCoord> = mutableListOf(),
    var isLoop: Boolean = false,
    var enclosedCoords: List<CellCoord> = emptyList(),
    var currentCombo: Int = 1,
    var status: SessionStatus = SessionStatus.PLAYING,
    var lastBloomEvent: BloomEvent? = null
) {
    enum class SessionStatus {
        PLAYING, VICTORY, OUT_OF_MOVES
    }
}

object SagaEngine {

    private var nextCellId = 1

    fun getRandomFlower(available: List<FlowerType>): FlowerType {
        if (Random.nextFloat() < 0.035f) {
            return FlowerType.PRISMATIC
        }
        return available[Random.nextInt(available.size)]
    }

    fun createSession(level: SagaLevel): SagaSession {
        val obstacleMap = HashMap<String, SagaObstacleSpec>()
        for (obs in level.initialObstacles) {
            if (obs.type != ObstacleType.NONE) {
                obstacleMap["${obs.col},${obs.row}"] = obs
            }
        }

        val board = Array(level.rows) { r ->
            Array(level.cols) { c ->
                val obs = obstacleMap["$c,$r"]
                val fType = if (obs?.type == ObstacleType.STONE) FlowerType.PEONY else getRandomFlower(level.availableColors)
                SagaCell(
                    id = "cell_${nextCellId++}",
                    col = c,
                    row = r,
                    flowerType = fType,
                    special = SpecialTileType.NONE,
                    obstacle = obs?.type ?: ObstacleType.NONE,
                    obstacleHp = obs?.hp ?: 0,
                    scale = 1f,
                    offsetY = 0f,
                    wobble = if ((c + r) % 2 == 0) 0.05f else -0.05f
                )
            }
        }

        val copyGoals = level.goals.map { it.copy(current = 0) }

        return SagaSession(
            level = level,
            board = board,
            movesLeft = level.moves,
            goals = copyGoals
        )
    }

    fun areAdjacent(a: CellCoord, b: CellCoord): Boolean {
        val dc = abs(a.col - b.col)
        val dr = abs(a.row - b.row)
        return (dc <= 1 && dr <= 1) && !(dc == 0 && dr == 0)
    }

    fun getEffectivePathColor(board: Array<Array<SagaCell>>, path: List<CellCoord>): FlowerType? {
        for (pt in path) {
            val f = board[pt.row][pt.col].flowerType
            if (f != FlowerType.PRISMATIC) return f
        }
        return if (path.isNotEmpty()) board[path[0].row][path[0].col].flowerType else null
    }

    data class StepValidation(
        val valid: Boolean,
        val isBacktrack: Boolean,
        val isClosingLoop: Boolean
    )

    fun isValidNextStep(
        board: Array<Array<SagaCell>>,
        path: List<CellCoord>,
        candidate: CellCoord,
        cols: Int,
        rows: Int
    ): StepValidation {
        if (candidate.col < 0 || candidate.col >= cols || candidate.row < 0 || candidate.row >= rows) {
            return StepValidation(false, false, false)
        }

        val targetCell = board[candidate.row][candidate.col]
        if (targetCell.obstacle == ObstacleType.STONE) {
            return StepValidation(false, false, false)
        }

        if (path.isEmpty()) {
            return StepValidation(true, false, false)
        }

        val lastPt = path.last()
        if (!areAdjacent(lastPt, candidate)) {
            return StepValidation(false, false, false)
        }

        // Backtrack detection
        if (path.size >= 2) {
            val prevPt = path[path.size - 2]
            if (candidate == prevPt) {
                return StepValidation(true, isBacktrack = true, isClosingLoop = false)
            }
        }

        // Loop detection
        val existingIndex = path.indexOf(candidate)
        if (existingIndex != -1) {
            if (path.size >= 4 && existingIndex == 0) {
                return StepValidation(true, isBacktrack = false, isClosingLoop = true)
            }
            return StepValidation(false, false, false)
        }

        // Color match
        val pathColor = getEffectivePathColor(board, path)
        val targetColor = targetCell.flowerType

        if (targetColor == FlowerType.PRISMATIC || pathColor == FlowerType.PRISMATIC || pathColor == null || targetColor == pathColor) {
            return StepValidation(true, false, false)
        }

        return StepValidation(false, false, false)
    }

    fun isPointInsidePolygon(px: Float, py: Float, poly: List<Pair<Float, Float>>): Boolean {
        var inside = false
        var j = poly.size - 1
        for (i in poly.indices) {
            val xi = poly[i].first
            val yi = poly[i].second
            val xj = poly[j].first
            val yj = poly[j].second

            val intersect = (yi > py) != (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi
            if (intersect) inside = !inside
            j = i
        }
        return inside
    }

    fun findEnclosedCells(cols: Int, rows: Int, polygonPath: List<CellCoord>): List<CellCoord> {
        if (polygonPath.size < 4) return emptyList()

        val poly = polygonPath.map { Pair(it.col + 0.5f, it.row + 0.5f) }
        val pathSet = polygonPath.toSet()
        val enclosed = mutableListOf<CellCoord>()

        for (r in 0 until rows) {
            for (c in 0 until cols) {
                val coord = CellCoord(c, r)
                if (coord !in pathSet) {
                    if (isPointInsidePolygon(c + 0.5f, r + 0.5f, poly)) {
                        enclosed.add(coord)
                    }
                }
            }
        }
        return enclosed
    }

    fun executeBloom(session: SagaSession, path: List<CellCoord>): BloomEvent? {
        if (path.size < 3) return null

        val isLoop = session.isLoop && path.size >= 4
        val enclosed = if (isLoop) findEnclosedCells(session.level.cols, session.level.rows, path) else emptyList()
        val effectiveColor = getEffectivePathColor(session.board, path) ?: FlowerType.PEONY

        val cellsToClear = mutableSetOf<CellCoord>()
        val pathSet = path.toSet()
        cellsToClear.addAll(path)

        if (isLoop) {
            cellsToClear.addAll(enclosed)
            // Color wave: bloom all flowers of effectiveColor across board!
            for (r in 0 until session.level.rows) {
                for (c in 0 until session.level.cols) {
                    val cell = session.board[r][c]
                    if (cell.flowerType == effectiveColor && cell.obstacle != ObstacleType.STONE) {
                        cellsToClear.add(CellCoord(c, r))
                    }
                }
            }
        }

        // Damage adjacent obstacles
        val obstacleDamageMap = HashMap<CellCoord, Int>()
        for (coord in cellsToClear) {
            for (dr in -1..1) {
                for (dc in -1..1) {
                    if (dc == 0 && dr == 0) continue
                    val nc = coord.col + dc
                    val nr = coord.row + dr
                    if (nc in 0 until session.level.cols && nr in 0 until session.level.rows) {
                        val adj = session.board[nr][nc]
                        if (adj.obstacle == ObstacleType.WEED || adj.obstacle == ObstacleType.POT) {
                            val target = CellCoord(nc, nr)
                            obstacleDamageMap[target] = (obstacleDamageMap[target] ?: 0) + 1
                        }
                    }
                }
            }
        }

        val combo = if (isLoop) session.currentCombo + 2 else session.currentCombo
        var pointsGained = 0
        var weedsCleared = 0
        var potsBroken = 0

        // Bloom cleared flowers & goals
        for (coord in cellsToClear) {
            val cell = session.board[coord.row][coord.col]
            val isEnclosed = coord !in pathSet && isLoop
            val cellPoints = (if (isEnclosed) 250 else 120) * combo
            pointsGained += cellPoints

            // Goals: Flower collection
            for (goal in session.goals) {
                if (goal.type == GoalType.COLLECT_FLOWER) {
                    if (goal.flowerType == cell.flowerType || cell.flowerType == FlowerType.PRISMATIC) {
                        goal.current = minOf(goal.target, goal.current + 1)
                    }
                }
            }

            if (cell.obstacle == ObstacleType.WEED) {
                weedsCleared++
                cell.obstacle = ObstacleType.NONE
                cell.obstacleHp = 0
            } else if (cell.obstacle == ObstacleType.POT) {
                cell.obstacleHp--
                if (cell.obstacleHp <= 0) {
                    potsBroken++
                    cell.obstacle = ObstacleType.NONE
                }
            }
        }

        // Apply obstacle splash damage
        for ((target, dmg) in obstacleDamageMap) {
            val cell = session.board[target.row][target.col]
            if (cell.obstacle == ObstacleType.WEED) {
                weedsCleared++
                cell.obstacle = ObstacleType.NONE
                cell.obstacleHp = 0
                pointsGained += 200 * combo
            } else if (cell.obstacle == ObstacleType.POT) {
                cell.obstacleHp -= dmg
                if (cell.obstacleHp <= 0) {
                    potsBroken++
                    cell.obstacle = ObstacleType.NONE
                    pointsGained += 300 * combo
                }
            }
        }

        for (goal in session.goals) {
            if (goal.type == GoalType.CLEAR_WEEDS) {
                goal.current = minOf(goal.target, goal.current + weedsCleared)
            } else if (goal.type == GoalType.BREAK_POTS) {
                goal.current = minOf(goal.target, goal.current + potsBroken)
            }
        }

        // Special spawn on path end
        var specialCoord: CellCoord? = null
        var specialType = SpecialTileType.NONE
        if (path.size >= 7 || isLoop) {
            specialCoord = path.last()
            specialType = if (isLoop) SpecialTileType.SUNBURST_BOMB else SpecialTileType.BEE
        } else if (path.size >= 5) {
            specialCoord = path.last()
            specialType = SpecialTileType.DEWDROP
        }

        // Gravity Cascade & Refill
        for (c in 0 until session.level.cols) {
            val survivors = mutableListOf<SagaCell>()
            for (r in session.level.rows - 1 downTo 0) {
                val cell = session.board[r][c]
                if (cell.obstacle == ObstacleType.STONE) {
                    survivors.add(cell)
                } else if (CellCoord(c, r) !in cellsToClear) {
                    survivors.add(cell)
                }
            }

            var survIdx = 0
            for (r in session.level.rows - 1 downTo 0) {
                val existing = session.board[r][c]
                if (existing.obstacle == ObstacleType.STONE) continue

                if (survIdx < survivors.size) {
                    val moved = survivors[survIdx++]
                    val dist = r - moved.row
                    session.board[r][c] = moved.apply {
                        row = r
                        offsetY = if (dist > 0) -dist * 60f else 0f
                    }
                } else {
                    val isSpecial = specialCoord?.col == c && specialCoord.row == r
                    session.board[r][c] = SagaCell(
                        id = "cell_${nextCellId++}",
                        col = c,
                        row = r,
                        flowerType = if (isSpecial && specialType == SpecialTileType.SUNBURST_BOMB) FlowerType.PRISMATIC else getRandomFlower(session.level.availableColors),
                        special = if (isSpecial) specialType else SpecialTileType.NONE,
                        obstacle = ObstacleType.NONE,
                        scale = 0.2f,
                        offsetY = -(r + 1) * 70f,
                        wobble = if ((c + r) % 2 == 0) 0.05f else -0.05f
                    )
                }
            }
        }

        session.movesLeft--
        session.score += pointsGained

        for (goal in session.goals) {
            if (goal.type == GoalType.REACH_SCORE) {
                goal.current = minOf(goal.target, session.score)
            }
        }

        val allGoalsDone = session.goals.all { it.current >= it.target }
        if (allGoalsDone) {
            session.status = SagaSession.SessionStatus.VICTORY
            val stars = session.level.starScores
            session.starsEarned = if (session.score >= stars.third) 3 else if (session.score >= stars.second) 2 else 1
        } else if (session.movesLeft <= 0) {
            session.status = SagaSession.SessionStatus.OUT_OF_MOVES
        }

        val event = BloomEvent(
            coords = cellsToClear.toList(),
            color = effectiveColor,
            isLoop = isLoop,
            enclosedCoords = enclosed,
            comboMultiplier = combo,
            pointsEarned = pointsGained
        )
        session.lastBloomEvent = event
        session.activePath.clear()
        session.isLoop = false
        session.enclosedCoords = emptyList()
        session.currentCombo = minOf(5, session.currentCombo + 1)

        return event
    }

    // Boosters
    fun applyShears(session: SagaSession, target: CellCoord) {
        val cell = session.board[target.row][target.col]
        if (cell.obstacle == ObstacleType.STONE) return
        if (cell.obstacle != ObstacleType.NONE) {
            cell.obstacle = ObstacleType.NONE
            cell.obstacleHp = 0
        } else {
            cell.flowerType = FlowerType.PRISMATIC
            cell.special = SpecialTileType.SUNBURST_BOMB
        }
        session.score += 250
    }

    fun applyBeeSwarm(session: SagaSession) {
        var bees = 5
        for (r in 0 until session.level.rows) {
            for (c in 0 until session.level.cols) {
                if (bees <= 0) break
                val cell = session.board[r][c]
                if (cell.obstacle == ObstacleType.WEED || cell.obstacle == ObstacleType.POT) {
                    cell.obstacle = ObstacleType.NONE
                    cell.obstacleHp = 0
                    bees--
                }
            }
        }
        session.score += 600
    }

    fun applyPrismaticNectar(session: SagaSession, target: CellCoord) {
        val cell = session.board[target.row][target.col]
        if (cell.obstacle == ObstacleType.STONE) return
        cell.flowerType = FlowerType.PRISMATIC
        cell.obstacle = ObstacleType.NONE
        cell.special = SpecialTileType.SUNBURST_BOMB
        session.score += 350
    }

    fun applyDewSplash(session: SagaSession, center: CellCoord) {
        for (dr in -1..1) {
            for (dc in -1..1) {
                val r = center.row + dr
                val c = center.col + dc
                if (r in 0 until session.level.rows && c in 0 until session.level.cols) {
                    val cell = session.board[r][c]
                    if (cell.obstacle != ObstacleType.STONE) {
                        cell.obstacle = ObstacleType.NONE
                        cell.flowerType = getRandomFlower(session.level.availableColors)
                        session.score += 150
                    }
                }
            }
        }
    }
}
