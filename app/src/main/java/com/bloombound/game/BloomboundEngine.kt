package com.bloombound.game

import com.bloombound.board.CellCoord
import com.bloombound.board.GridPoint
import com.bloombound.entities.FlowerType
import com.bloombound.entities.ObstacleType
import kotlin.math.abs
import kotlin.random.Random

enum class BloomboundCellKind {
    FLOWER, DEWDROP, POLLINATOR, BRAMBLE, ROCK
}

data class BloomboundCell(
    val id: String,
    val col: Int,
    val row: Int,
    var kind: BloomboundCellKind,
    var species: FlowerType,
    var isBloomed: Boolean = false,
    var bloomProgress: Float = 0f,
    var hp: Int = 0,
    var armor: Int = 0,
    var wobble: Float = 0f
)

data class BloomboundSynergy(
    val type: String,
    val title: String,
    val bonusPoints: Int,
    val affectedCoords: List<CellCoord>
)

data class BeeFlightPath(
    val from: CellCoord,
    val to: CellCoord
)

data class BloomboundEvent(
    val loopPath: List<GridPoint>,
    val edgeCount: Int,
    val enclosedCells: List<CellCoord>,
    val newlyBloomed: List<CellCoord>,
    val cascadeBloomed: List<CellCoord> = emptyList(),
    val synergies: List<BloomboundSynergy>,
    val pointsEarned: Int,
    val vineBonusGained: Int,
    val reachBonusGained: Int = 0,
    val comboMultiplier: Int = 1,
    val beeFlightPaths: List<BeeFlightPath> = emptyList(),
    val waterSplashes: List<CellCoord> = emptyList(),
    val resproutedCoords: List<CellCoord> = emptyList(),
    val jubilationWord: String? = null,
    val boosterEvent: Boolean = false
)

data class BloomboundLevel(
    val id: Int,
    val world: Int,
    val chapter: String,
    val title: String,
    val cols: Int = 5,
    val rows: Int = 5,
    val loopBudget: Int = 6,
    val vineBudget: Int = 44,
    val maxLoopSpan: Int = 8,
    val targetScore: Int = 3500,
    val starScores: Triple<Int, Int, Int> = Triple(2000, 3500, 5000),
    val availableSpecies: List<FlowerType> = listOf(FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.POPPY),
    val goals: List<SagaGoal>,
    val initialObstacles: List<SagaObstacleSpec> = emptyList(),
    val hint: String = "",
    val unlockNote: String = ""
)

data class PathStepResult(
    val valid: Boolean,
    val isBacktrack: Boolean = false,
    val isClosingLoop: Boolean = false,
    val reason: String? = null
)

class BloomboundSession(
    val level: BloomboundLevel,
    val board: Array<Array<BloomboundCell>>,
    var loopsRemaining: Int,
    var vineRemaining: Int,
    var maxVineBudget: Int,
    val maxLoopSpan: Int,
    var bonusReachNextLoop: Int = 0,
    var score: Int = 0,
    var starsEarned: Int = 0,
    val goals: List<SagaGoal>,
    val activePath: MutableList<GridPoint> = mutableListOf(),
    var isClosedLoop: Boolean = false,
    var enclosedCells: List<CellCoord> = emptyList(),
    var status: SessionStatus = SessionStatus.PLAYING,
    var lastEvent: BloomboundEvent? = null,
    var lastError: String? = null
) {
    enum class SessionStatus {
        PLAYING, VICTORY, OUT_OF_RESOURCES
    }
}

object BloomboundEngine {

    private var nextCellId = 1

    fun getRandomSpecies(available: List<FlowerType>): FlowerType {
        if (available.isEmpty()) return FlowerType.PEONY
        if (Random.nextFloat() < 0.04f) return FlowerType.PRISMATIC
        return available[Random.nextInt(available.size)]
    }

    fun getEffectiveMaxLoopSpan(session: BloomboundSession): Int {
        val perimeter = session.level.cols * 2 + session.level.rows * 2
        return minOf(
            session.vineRemaining,
            minOf(session.maxLoopSpan + session.bonusReachNextLoop, perimeter - 4)
        )
    }

    fun createSession(level: BloomboundLevel): BloomboundSession {
        val obstacleMap = HashMap<String, Pair<BloomboundCellKind, Int>>()
        for (obs in level.initialObstacles) {
            val kind = when (obs.type) {
                ObstacleType.STONE -> BloomboundCellKind.ROCK
                ObstacleType.WEED, ObstacleType.POT -> BloomboundCellKind.BRAMBLE
                ObstacleType.NONE -> continue
            }
            val hp = if (kind == BloomboundCellKind.ROCK) 99 else obs.hp.coerceAtLeast(1)
            obstacleMap["${obs.col},${obs.row}"] = Pair(kind, hp)
        }

        // Reserve special Dewdrop & Pollinator coordinates FIRST so they never overwrite seeded goal flowers
        val openCoords = mutableListOf<CellCoord>()
        for (r in 0 until level.rows) {
            for (c in 0 until level.cols) {
                if (!obstacleMap.containsKey("$c,$r")) {
                    openCoords.add(CellCoord(c, r))
                }
            }
        }
        openCoords.shuffle()

        val specialMap = HashMap<String, BloomboundCellKind>()
        val maxSpecials = maxOf(0, (openCoords.size * 0.14f).toInt())
        var cursor = 0
        if (level.id >= 6 && openCoords.isNotEmpty() && Random.nextFloat() < 0.78f) {
            val pt = openCoords[cursor++]
            specialMap["${pt.col},${pt.row}"] = BloomboundCellKind.POLLINATOR
        }
        if (level.id >= 3) {
            val dewTarget = if (level.cols <= 5) 2 else 3
            val cap = maxOf(2, maxSpecials)
            while (cursor < minOf(openCoords.size, cap) && specialMap.size < dewTarget + (if (level.id >= 6) 1 else 0)) {
                val pt = openCoords[cursor++]
                specialMap["${pt.col},${pt.row}"] = BloomboundCellKind.DEWDROP
            }
        }

        val flowerCoords = openCoords.drop(cursor).toMutableList()
        flowerCoords.shuffle()

        val seededSpecies = mutableListOf<FlowerType>()
        val goalSpeciesSet = HashSet<FlowerType>()
        for (g in level.goals) {
            if (g.type == GoalType.COLLECT_FLOWER && g.flowerType != null) {
                goalSpeciesSet.add(g.flowerType)
                repeat(g.target) { seededSpecies.add(g.flowerType) }
            }
        }
        val nonGoalSpecies = level.availableSpecies.filter { it !in goalSpeciesSet }
        val maxGoalSeed = (flowerCoords.size - nonGoalSpecies.size).coerceAtLeast(0)
        val trimmedGoals = if (seededSpecies.size > maxGoalSeed) seededSpecies.take(maxGoalSeed) else seededSpecies
        val finalFlowerPool = (trimmedGoals + nonGoalSpecies).toMutableList()
        finalFlowerPool.shuffle()

        val seededMap = HashMap<String, FlowerType>()
        for (i in 0 until minOf(flowerCoords.size, finalFlowerPool.size)) {
            val pt = flowerCoords[i]
            seededMap["${pt.col},${pt.row}"] = finalFlowerPool[i]
        }

        val board = Array(level.rows) { r ->
            Array(level.cols) { c ->
                val obs = obstacleMap["$c,$r"]
                val spec = specialMap["$c,$r"]
                var kind = BloomboundCellKind.FLOWER
                var hp = 0
                var armor = 0
                if (obs != null) {
                    kind = obs.first
                    hp = obs.second
                } else if (spec != null) {
                    kind = spec
                }

                if (kind == BloomboundCellKind.FLOWER && level.world >= 3 && Random.nextFloat() < 0.18f) {
                    armor = 1
                }

                val species = seededMap["$c,$r"] ?: getRandomSpecies(level.availableSpecies)

                BloomboundCell(
                    id = "cell_${nextCellId++}",
                    col = c,
                    row = r,
                    kind = kind,
                    species = species,
                    isBloomed = false,
                    bloomProgress = 0f,
                    hp = hp,
                    armor = armor,
                    wobble = if ((c + r) % 2 == 0) 0.04f else -0.04f
                )
            }
        }

        val copyGoals = level.goals.map { it.copy(current = 0) }
        val perimeter = level.cols * 2 + level.rows * 2
        val safeMaxSpan = level.maxLoopSpan.coerceIn(4, (perimeter - 6).coerceAtLeast(4))

        return BloomboundSession(
            level = level,
            board = board,
            loopsRemaining = level.loopBudget,
            vineRemaining = level.vineBudget,
            maxVineBudget = level.vineBudget,
            maxLoopSpan = safeMaxSpan,
            goals = copyGoals
        )
    }

    fun areAdjacent(a: GridPoint, b: GridPoint): Boolean {
        val dx = abs(a.x - b.x)
        val dy = abs(a.y - b.y)
        return (dx == 1 && dy == 0) || (dx == 0 && dy == 1)
    }

    fun isValidNextPoint(
        path: List<GridPoint>,
        candidate: GridPoint,
        cols: Int,
        rows: Int,
        remainingSpanEdges: Int
    ): PathStepResult {
        if (candidate.x < 0 || candidate.x > cols || candidate.y < 0 || candidate.y > rows) {
            return PathStepResult(valid = false, reason = "Out of trellis bounds")
        }
        if (path.isEmpty()) {
            return PathStepResult(valid = true)
        }

        val last = path.last()
        if (!areAdjacent(last, candidate)) {
            return PathStepResult(valid = false, reason = "Must follow adjacent trellis")
        }

        if (path.size >= 2 && candidate == path[path.size - 2]) {
            return PathStepResult(valid = true, isBacktrack = true)
        }

        if (remainingSpanEdges <= 0) {
            return PathStepResult(valid = false, reason = "Max vine reach reached")
        }

        val existingIdx = path.indexOf(candidate)
        if (existingIdx != -1) {
            if (path.size >= 4 && existingIdx == 0) {
                return PathStepResult(valid = true, isClosingLoop = true)
            }
            return PathStepResult(valid = false, reason = "Self-intersection")
        }

        return PathStepResult(valid = true)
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

    fun findEnclosedCells(cols: Int, rows: Int, polygon: List<GridPoint>): List<CellCoord> {
        if (polygon.size < 4) return emptyList()
        val poly = polygon.map { Pair(it.x.toFloat(), it.y.toFloat()) }
        val enclosed = mutableListOf<CellCoord>()

        for (r in 0 until rows) {
            for (c in 0 until cols) {
                if (isPointInsidePolygon(c + 0.5f, r + 0.5f, poly)) {
                    enclosed.add(CellCoord(c, r))
                }
            }
        }
        return enclosed
    }

    fun executeVineLoop(session: BloomboundSession, path: List<GridPoint>): BloomboundEvent? {
        session.lastError = null
        if (session.status != BloomboundSession.SessionStatus.PLAYING) {
            session.lastError = "Garden level already finished."
            return null
        }
        if (path.size < 4) {
            session.lastError = "Loop must have at least 4 edges."
            return null
        }
        val edgeCount = path.size - 1
        val maxSpan = getEffectiveMaxLoopSpan(session)
        if (edgeCount > maxSpan) {
            session.lastError = "Vine can stretch at most $maxSpan edges per loop."
            return null
        }
        if (session.vineRemaining < edgeCount || session.loopsRemaining <= 0) {
            session.lastError = "Not enough vine length or loops remaining."
            return null
        }

        val enclosed = findEnclosedCells(session.level.cols, session.level.rows, path)
        if (enclosed.isEmpty()) {
            session.lastError = "Loop must enclose at least one soil plot."
            return null
        }
        val enclosedSet = enclosed.toHashSet()

        var brambleCount = 0
        var radiantCleanseCount = 0
        var actionableTargets = 0
        for (coord in enclosed) {
            val cell = session.board[coord.row][coord.col]
            if (cell.kind == BloomboundCellKind.ROCK) {
                session.lastError = "Living vines cannot enclose garden boulders."
                return null
            }
            if (cell.kind == BloomboundCellKind.BRAMBLE) {
                brambleCount++
                actionableTargets++
            } else if (cell.kind == BloomboundCellKind.DEWDROP || cell.kind == BloomboundCellKind.POLLINATOR) {
                actionableTargets++
            } else if (cell.kind == BloomboundCellKind.FLOWER) {
                if (!cell.isBloomed) actionableTargets++
                if (cell.species == FlowerType.SUNFLOWER || cell.species == FlowerType.CLOVER) {
                    radiantCleanseCount++
                }
            }
        }

        if (brambleCount > 0 && radiantCleanseCount < brambleCount * 2) {
            session.lastError = "Brambles require 2+ Sunflowers or Clovers in the loop to cleanse."
            return null
        }

        if (actionableTargets == 0) {
            session.lastError = "Include at least one sleeping bud or item inside the loop."
            return null
        }

        val newlyBloomed = mutableListOf<CellCoord>()
        val cascadeBloomed = mutableListOf<CellCoord>()
        val beeFlightPaths = mutableListOf<BeeFlightPath>()
        val waterSplashes = mutableListOf<CellCoord>()
        val resproutedCoords = mutableListOf<CellCoord>()
        val synergies = mutableListOf<BloomboundSynergy>()
        var pointsGained = 0
        var vineBonus = 0
        var reachBonus = 0

        val speciesMap = HashMap<FlowerType, Int>()

        // 1. Process Enclosed Cells & Trigger Cascades
        for (coord in enclosed) {
            val cell = session.board[coord.row][coord.col]
            if (cell.kind == BloomboundCellKind.FLOWER) {
                speciesMap[cell.species] = (speciesMap[cell.species] ?: 0) + 1
                if (!cell.isBloomed) {
                    if (cell.armor > 0) {
                        cell.armor--
                        pointsGained += 90
                        resproutedCoords.add(coord)
                    } else {
                        cell.isBloomed = true
                        cell.bloomProgress = 1f
                        newlyBloomed.add(coord)
                        pointsGained += 160
                    }
                } else {
                    // Already-bloomed flowers stay open as Grafted Conduits
                    pointsGained += 75
                    resproutedCoords.add(coord)
                }
            } else if (cell.kind == BloomboundCellKind.DEWDROP) {
                vineBonus += 6
                reachBonus += 2
                pointsGained += 350
                cell.kind = BloomboundCellKind.FLOWER
                cell.species = getRandomSpecies(session.level.availableSpecies)
                cell.isBloomed = true
                cell.bloomProgress = 1f
                newlyBloomed.add(coord)

                val splashesHere = mutableListOf<CellCoord>()
                val dirs = arrayOf(-1 to 0, 1 to 0, 0 to -1, 0 to 1)
                for ((dr, dc) in dirs) {
                    val nr = coord.row + dr
                    val nc = coord.col + dc
                    if (nr in 0 until session.level.rows && nc in 0 until session.level.cols) {
                        val adjCoord = CellCoord(nc, nr)
                        waterSplashes.add(adjCoord)
                        splashesHere.add(adjCoord)
                        val adj = session.board[nr][nc]
                        if (adj.kind == BloomboundCellKind.BRAMBLE) {
                            adj.hp = (adj.hp - 1).coerceAtLeast(0)
                            if (adj.hp == 0) {
                                adj.kind = BloomboundCellKind.FLOWER
                                adj.species = FlowerType.CLOVER
                                adj.isBloomed = true
                                adj.bloomProgress = 1f
                                cascadeBloomed.add(adjCoord)
                                pointsGained += 300
                                synergies.add(
                                    BloomboundSynergy("BRAMBLE_PURIFIED", "Splash Cleansed Briar!", 300, listOf(adjCoord))
                                )
                            }
                        } else if (adj.kind == BloomboundCellKind.FLOWER && !adj.isBloomed && adj.armor > 0) {
                            adj.armor = 0
                        }
                    }
                }

                synergies.add(
                    BloomboundSynergy(
                        "DEWDROP_COLLECTED",
                        "Spring Dew (+6 Vine · +2 Reach)",
                        350,
                        listOf(coord) + splashesHere
                    )
                )
            } else if (cell.kind == BloomboundCellKind.POLLINATOR) {
                pointsGained += 550
                cell.kind = BloomboundCellKind.FLOWER
                cell.species = FlowerType.PRISMATIC
                cell.isBloomed = true
                cell.bloomProgress = 1f
                newlyBloomed.add(coord)

                val outsideUnbloomed = mutableListOf<CellCoord>()
                val fallbackUnbloomed = mutableListOf<CellCoord>()
                for (r in 0 until session.level.rows) {
                    for (c in 0 until session.level.cols) {
                        val candidate = session.board[r][c]
                        if (candidate.kind == BloomboundCellKind.FLOWER && !candidate.isBloomed) {
                            val pt = CellCoord(c, r)
                            if (pt !in enclosedSet) {
                                outsideUnbloomed.add(pt)
                            } else {
                                fallbackUnbloomed.add(pt)
                            }
                        }
                    }
                }
                val unbloomed = outsideUnbloomed.ifEmpty { fallbackUnbloomed }

                val pollinated = mutableListOf<CellCoord>()
                val count = minOf(3, unbloomed.size)
                for (i in 0 until count) {
                    val idx = Random.nextInt(unbloomed.size)
                    val target = unbloomed.removeAt(idx)
                    val tCell = session.board[target.row][target.col]
                    tCell.armor = 0
                    tCell.isBloomed = true
                    tCell.bloomProgress = 1f
                    cascadeBloomed.add(target)
                    pollinated.add(target)
                    beeFlightPaths.add(BeeFlightPath(coord, target))
                    pointsGained += 200
                }

                synergies.add(
                    BloomboundSynergy(
                        "POLLINATOR_FREED",
                        "Bumblebee Cross-Pollination!",
                        550,
                        pollinated.ifEmpty { listOf(coord) }
                    )
                )
            } else if (cell.kind == BloomboundCellKind.BRAMBLE) {
                cell.hp = (cell.hp - 1).coerceAtLeast(0)
                if (cell.hp == 0) {
                    cell.kind = BloomboundCellKind.FLOWER
                    cell.species = FlowerType.CLOVER
                    cell.isBloomed = true
                    cell.bloomProgress = 1f
                    newlyBloomed.add(coord)
                    pointsGained += 450
                    synergies.add(
                        BloomboundSynergy("BRAMBLE_PURIFIED", "Thorny Briar Cleansed!", 450, listOf(coord))
                    )
                } else {
                    pointsGained += 200
                    resproutedCoords.add(coord)
                }
            }
        }

        // 2. Monoculture Solar Surge -> awakens adjacent matching buds outside the loop
        for ((species, count) in speciesMap) {
            if (count >= 3 && species != FlowerType.PRISMATIC) {
                val surgeCoords = mutableListOf<CellCoord>()
                for (enc in enclosed) {
                    for (dr in -1..1) {
                        for (dc in -1..1) {
                            val nr = enc.row + dr
                            val nc = enc.col + dc
                            if (nr in 0 until session.level.rows && nc in 0 until session.level.cols) {
                                val adjCell = session.board[nr][nc]
                                if (adjCell.kind == BloomboundCellKind.FLOWER &&
                                    adjCell.species == species &&
                                    !adjCell.isBloomed
                                ) {
                                    adjCell.armor = 0
                                    adjCell.isBloomed = true
                                    adjCell.bloomProgress = 1f
                                    val cCoord = CellCoord(nc, nr)
                                    cascadeBloomed.add(cCoord)
                                    surgeCoords.add(cCoord)
                                    pointsGained += 220
                                }
                            }
                        }
                    }
                }
                pointsGained += 750
                synergies.add(
                    BloomboundSynergy(
                        "MONOCULTURE",
                        "${species.displayName} Solar Surge!",
                        750,
                        surgeCoords.ifEmpty { enclosed }
                    )
                )
            }
        }

        // 3. Harmonic Triad: 3+ distinct species enclosed
        if (speciesMap.size >= 3) {
            pointsGained += 900
            synergies.add(
                BloomboundSynergy("HARMONIC_TRIAD", "Sacred Floral Harmony!", 900, enclosed)
            )
        }

        // 4. Full Row / Full Column Botanical Sweep Check!
        val bloomedRows = (newlyBloomed + cascadeBloomed).map { it.row }.toSet()
        val bloomedCols = (newlyBloomed + cascadeBloomed).map { it.col }.toSet()
        var hasLineSweep = false

        for (r in bloomedRows) {
            var rowComplete = true
            var nonRockCount = 0
            val rowCoords = mutableListOf<CellCoord>()
            for (c in 0 until session.level.cols) {
                val cell = session.board[r][c]
                if (cell.kind == BloomboundCellKind.ROCK) continue
                nonRockCount++
                rowCoords.add(CellCoord(c, r))
                if (cell.kind != BloomboundCellKind.FLOWER || !cell.isBloomed) {
                    rowComplete = false
                    break
                }
            }
            if (rowComplete && nonRockCount >= 3) {
                hasLineSweep = true
                pointsGained += 450
                synergies.add(BloomboundSynergy("ROW_SWEEP", "Sunlit Row Sweep!", 450, rowCoords))
            }
        }

        for (c in bloomedCols) {
            var colComplete = true
            var nonRockCount = 0
            val colCoords = mutableListOf<CellCoord>()
            for (r in 0 until session.level.rows) {
                val cell = session.board[r][c]
                if (cell.kind == BloomboundCellKind.ROCK) continue
                nonRockCount++
                colCoords.add(CellCoord(c, r))
                if (cell.kind != BloomboundCellKind.FLOWER || !cell.isBloomed) {
                    colComplete = false
                    break
                }
            }
            if (colComplete && nonRockCount >= 3) {
                hasLineSweep = true
                pointsGained += 450
                synergies.add(BloomboundSynergy("COLUMN_SWEEP", "Verdant Column Sweep!", 450, colCoords))
            }
        }

        // 5. Dynamic combo multiplier & jubilation voice callout
        val totalBloomed = newlyBloomed.size + cascadeBloomed.size
        val comboMultiplier = if (totalBloomed >= 6 || synergies.size >= 2 || hasLineSweep) {
            3
        } else if (totalBloomed >= 3 || synergies.isNotEmpty()) {
            2
        } else {
            1
        }
        pointsGained *= comboMultiplier

        val jubilationWord = when {
            totalBloomed >= 8 || synergies.size >= 3 -> "Magnificent!"
            totalBloomed >= 6 || hasLineSweep || synergies.size >= 2 -> "Radiant!"
            totalBloomed >= 4 || synergies.isNotEmpty() -> "Lovely!"
            totalBloomed >= 3 -> "Nice!"
            else -> null
        }

        // 6. Update Goals
        val allNewlyBloomed = newlyBloomed + cascadeBloomed
        for (coord in allNewlyBloomed) {
            val cell = session.board[coord.row][coord.col]
            for (goal in session.goals) {
                if (goal.type == GoalType.COLLECT_FLOWER) {
                    if (goal.flowerType == cell.species || cell.species == FlowerType.PRISMATIC) {
                        goal.current = minOf(goal.target, goal.current + 1)
                    }
                }
            }
        }

        for (syn in synergies) {
            if (syn.type == "BRAMBLE_PURIFIED") {
                for (goal in session.goals) {
                    if (goal.type == GoalType.CLEAR_WEEDS || goal.type == GoalType.BREAK_POTS) {
                        goal.current = minOf(goal.target, goal.current + 1)
                    }
                }
            }
        }

        session.loopsRemaining--
        session.vineRemaining = minOf(session.maxVineBudget, session.vineRemaining - edgeCount + vineBonus)
        session.bonusReachNextLoop = reachBonus
        session.score += pointsGained

        for (goal in session.goals) {
            if (goal.type == GoalType.REACH_SCORE) {
                goal.current = minOf(goal.target, session.score)
            }
        }

        val allGoalsDone = session.goals.all { it.current >= it.target }
        if (allGoalsDone) {
            session.status = BloomboundSession.SessionStatus.VICTORY
            val s = session.level.starScores
            session.starsEarned = if (session.score >= s.third) 3 else if (session.score >= s.second) 2 else 1
        } else if (session.loopsRemaining <= 0 || session.vineRemaining < 4) {
            session.status = BloomboundSession.SessionStatus.OUT_OF_RESOURCES
        }

        val event = BloomboundEvent(
            loopPath = path,
            edgeCount = edgeCount,
            enclosedCells = enclosed,
            newlyBloomed = newlyBloomed,
            cascadeBloomed = cascadeBloomed,
            synergies = synergies,
            pointsEarned = pointsGained,
            vineBonusGained = vineBonus,
            reachBonusGained = reachBonus,
            comboMultiplier = comboMultiplier,
            beeFlightPaths = beeFlightPaths,
            waterSplashes = waterSplashes,
            resproutedCoords = resproutedCoords,
            jubilationWord = jubilationWord,
            boosterEvent = false
        )

        session.lastEvent = event
        session.activePath.clear()
        session.isClosedLoop = false
        session.enclosedCells = emptyList()

        return event
    }

    private fun finalizeBoosterSession(
        session: BloomboundSession,
        bloomedCoords: List<CellCoord>,
        clearedBrambleCoords: List<CellCoord>,
        bonusScore: Int,
        synergies: List<BloomboundSynergy>,
        jubilationWord: String?,
        beeFlightPaths: List<BeeFlightPath> = emptyList()
    ) {
        for (coord in bloomedCoords) {
            val cell = session.board[coord.row][coord.col]
            for (goal in session.goals) {
                if (goal.type == GoalType.COLLECT_FLOWER) {
                    if (goal.flowerType == cell.species || cell.species == FlowerType.PRISMATIC) {
                        goal.current = minOf(goal.target, goal.current + 1)
                    }
                }
            }
        }
        repeat(clearedBrambleCoords.size) {
            for (goal in session.goals) {
                if (goal.type == GoalType.CLEAR_WEEDS || goal.type == GoalType.BREAK_POTS) {
                    goal.current = minOf(goal.target, goal.current + 1)
                }
            }
        }

        session.score += bonusScore
        for (goal in session.goals) {
            if (goal.type == GoalType.REACH_SCORE) {
                goal.current = minOf(goal.target, session.score)
            }
        }

        if (session.goals.all { it.current >= it.target }) {
            session.status = BloomboundSession.SessionStatus.VICTORY
            val s = session.level.starScores
            session.starsEarned = if (session.score >= s.third) 3 else if (session.score >= s.second) 2 else 1
        }

        session.lastEvent = BloomboundEvent(
            loopPath = emptyList(),
            edgeCount = 0,
            enclosedCells = bloomedCoords,
            newlyBloomed = bloomedCoords,
            cascadeBloomed = emptyList(),
            synergies = synergies,
            pointsEarned = bonusScore,
            vineBonusGained = 0,
            comboMultiplier = 1,
            beeFlightPaths = beeFlightPaths,
            jubilationWord = jubilationWord,
            boosterEvent = true
        )
    }

    fun applyShears(session: BloomboundSession, target: CellCoord): Boolean {
        session.lastError = null
        if (session.status != BloomboundSession.SessionStatus.PLAYING) return false
        val cell = session.board.getOrNull(target.row)?.getOrNull(target.col) ?: return false
        if (cell.kind == BloomboundCellKind.ROCK || (cell.kind == BloomboundCellKind.FLOWER && cell.isBloomed)) {
            session.lastError = "Tap a sleeping bud, thorny briar, or item."
            return false
        }

        val clearedBrambles = if (cell.kind == BloomboundCellKind.BRAMBLE) listOf(target) else emptyList()
        when (cell.kind) {
            BloomboundCellKind.BRAMBLE -> cell.species = FlowerType.CLOVER
            BloomboundCellKind.DEWDROP -> {
                session.vineRemaining = minOf(session.maxVineBudget, session.vineRemaining + 6)
                session.bonusReachNextLoop += 2
                cell.species = getRandomSpecies(session.level.availableSpecies)
            }
            BloomboundCellKind.POLLINATOR -> cell.species = FlowerType.PRISMATIC
            else -> Unit
        }

        cell.kind = BloomboundCellKind.FLOWER
        cell.armor = 0
        cell.hp = 0
        cell.isBloomed = true
        cell.bloomProgress = 1f
        finalizeBoosterSession(
            session = session,
            bloomedCoords = listOf(target),
            clearedBrambleCoords = clearedBrambles,
            bonusScore = 250,
            synergies = emptyList(),
            jubilationWord = null
        )
        return true
    }

    fun applySunbeamFlute(session: BloomboundSession, row: Int): Boolean {
        session.lastError = null
        if (session.status != BloomboundSession.SessionStatus.PLAYING) return false
        if (row !in 0 until session.level.rows) return false

        val bloomedCoords = mutableListOf<CellCoord>()
        val clearedBrambles = mutableListOf<CellCoord>()
        for (c in 0 until session.level.cols) {
            val cell = session.board[row][c]
            if (cell.kind == BloomboundCellKind.FLOWER && !cell.isBloomed) {
                cell.armor = 0
                cell.isBloomed = true
                cell.bloomProgress = 1f
                bloomedCoords.add(CellCoord(c, row))
            } else if (cell.kind == BloomboundCellKind.BRAMBLE) {
                cell.hp = 0
                cell.kind = BloomboundCellKind.FLOWER
                cell.species = FlowerType.CLOVER
                cell.isBloomed = true
                cell.bloomProgress = 1f
                val pt = CellCoord(c, row)
                bloomedCoords.add(pt)
                clearedBrambles.add(pt)
            }
        }
        if (bloomedCoords.isEmpty()) {
            session.lastError = "Tap a row with sleeping buds or briars."
            return false
        }
        finalizeBoosterSession(
            session = session,
            bloomedCoords = bloomedCoords,
            clearedBrambleCoords = clearedBrambles,
            bonusScore = 600,
            synergies = listOf(BloomboundSynergy("ROW_SWEEP", "Sunbeam Row Sweep!", 600, bloomedCoords)),
            jubilationWord = if (bloomedCoords.size >= 4) "Radiant!" else "Nice!"
        )
        return true
    }

    fun applyPollinatorHive(session: BloomboundSession): Boolean {
        session.lastError = null
        if (session.status != BloomboundSession.SessionStatus.PLAYING) return false
        val origin = CellCoord(session.level.cols / 2, session.level.rows / 2)
        var bees = 4
        val bloomedCoords = mutableListOf<CellCoord>()
        val beeFlights = mutableListOf<BeeFlightPath>()
        for (r in 0 until session.level.rows) {
            for (c in 0 until session.level.cols) {
                if (bees <= 0) break
                val cell = session.board[r][c]
                if (cell.kind == BloomboundCellKind.FLOWER && !cell.isBloomed) {
                    cell.armor = 0
                    cell.isBloomed = true
                    cell.bloomProgress = 1f
                    val pt = CellCoord(c, r)
                    bloomedCoords.add(pt)
                    beeFlights.add(BeeFlightPath(origin, pt))
                    bees--
                }
            }
        }
        if (bloomedCoords.isEmpty()) {
            session.lastError = "All flower buds are already in bloom!"
            return false
        }
        finalizeBoosterSession(
            session = session,
            bloomedCoords = bloomedCoords,
            clearedBrambleCoords = emptyList(),
            bonusScore = 500,
            synergies = emptyList(),
            jubilationWord = if (bloomedCoords.size >= 4) "Lovely!" else "Nice!",
            beeFlightPaths = beeFlights
        )
        return true
    }

    fun applySpringDew(session: BloomboundSession): Boolean {
        session.lastError = null
        if (session.status != BloomboundSession.SessionStatus.PLAYING) return false
        session.vineRemaining += 8
        session.maxVineBudget = maxOf(session.maxVineBudget, session.vineRemaining)
        session.bonusReachNextLoop += 4
        session.lastEvent = null
        return true
    }
}
