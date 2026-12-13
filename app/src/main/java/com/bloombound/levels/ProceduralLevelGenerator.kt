package com.bloombound.levels

import com.bloombound.board.CellCoord
import com.bloombound.board.GridPoint
import com.bloombound.drawing.PolygonGeometry
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.Random

enum class EndlessPreset {
    SPROUT_5X5,
    CONSERVATORY_6X6,
    GIANT_BLOOM
}

object ProceduralLevelGenerator {

    private val ENDLESS_TITLES = listOf(
        "Sunlit Trellis",
        "Verdant Courtyard",
        "Peony Arbor",
        "Dewdrop Glade",
        "Clover Lattice",
        "Botanist's Alcove",
        "Mossy Terrace",
        "Glasshouse Bloom"
    )

    fun getTodayDateKey(): String {
        val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        return fmt.format(Date())
    }

    private fun hashString(str: String): Long {
        var h = 2166136261L
        for (ch in str) {
            h = h xor ch.code.toLong()
            h = (h * 16777619L) and 0xFFFFFFFFL
        }
        return h
    }

    private data class RegionTemplate(val w: Int, val h: Int, val trimCorner: Boolean)

    private data class RegionShape(
        val cells: List<CellCoord>,
        val hasGiantSlot: Boolean,
        val giantAnchor: CellCoord?
    )

    private data class LoopSpec(
        val points: List<GridPoint>,
        val hasDew: Boolean,
        val edgeCount: Int
    )

    private fun traceRegionBoundary(cells: List<CellCoord>): List<GridPoint> {
        val directed = LinkedHashMap<String, Pair<GridPoint, GridPoint>>()
        val counts = HashMap<String, Int>()

        fun addDirected(from: GridPoint, to: GridPoint) {
            val ek = PolygonGeometry.edgeKey(from, to)
            counts[ek] = (counts[ek] ?: 0) + 1
            directed["${from.x},${from.y}->${to.x},${to.y}"] = from to to
        }

        for (c in cells) {
            val tl = GridPoint(c.col, c.row)
            val tr = GridPoint(c.col + 1, c.row)
            val br = GridPoint(c.col + 1, c.row + 1)
            val bl = GridPoint(c.col, c.row + 1)
            addDirected(tl, tr)
            addDirected(tr, br)
            addDirected(br, bl)
            addDirected(bl, tl)
        }

        val boundaryByStart = HashMap<String, GridPoint>()
        for ((from, to) in directed.values) {
            val ek = PolygonGeometry.edgeKey(from, to)
            if (counts[ek] == 1) {
                boundaryByStart["${from.x},${from.y}"] = to
            }
        }

        var start: GridPoint? = null
        for (c in cells) {
            val key = "${c.col},${c.row}"
            if (boundaryByStart.containsKey(key)) {
                if (start == null || c.row < start.y || (c.row == start.y && c.col < start.x)) {
                    start = GridPoint(c.col, c.row)
                }
            }
        }
        val startPt = start ?: return emptyList()

        val points = mutableListOf(startPt)
        var curr = boundaryByStart["${startPt.x},${startPt.y}"]
        var guard = 0
        while (curr != null && curr != startPt && guard < 100) {
            points.add(curr)
            curr = boundaryByStart["${curr.x},${curr.y}"]
            guard++
        }
        points.add(startPt)
        return points
    }

    private fun buildCandidateRegion(
        cols: Int,
        rows: Int,
        occupied: Set<String>,
        rng: Random,
        preferGiant: Boolean
    ): RegionShape? {
        val templates = if (preferGiant) {
            listOf(
                RegionTemplate(3, 2, false),
                RegionTemplate(2, 3, false),
                RegionTemplate(2, 2, false),
                RegionTemplate(3, 2, true),
                RegionTemplate(2, 3, true)
            )
        } else {
            listOf(
                RegionTemplate(3, 2, true),
                RegionTemplate(2, 3, true),
                RegionTemplate(2, 2, true),
                RegionTemplate(3, 1, false),
                RegionTemplate(1, 3, false),
                RegionTemplate(2, 2, false),
                RegionTemplate(2, 1, false),
                RegionTemplate(1, 2, false)
            )
        }

        for (attempt in 0 until 40) {
            val tmpl = templates[rng.nextInt(templates.size)]
            if (tmpl.w > cols || tmpl.h > rows) continue
            val x0 = rng.nextInt(cols - tmpl.w + 1)
            val y0 = rng.nextInt(rows - tmpl.h + 1)

            val cells = mutableListOf<CellCoord>()
            val cornerIdx = if (tmpl.trimCorner) rng.nextInt(4) else -1
            val dropX = if (cornerIdx == 0 || cornerIdx == 2) x0 else x0 + tmpl.w - 1
            val dropY = if (cornerIdx == 0 || cornerIdx == 1) y0 else y0 + tmpl.h - 1

            var blocked = false
            for (dx in 0 until tmpl.w) {
                for (dy in 0 until tmpl.h) {
                    val cx = x0 + dx
                    val cy = y0 + dy
                    if (tmpl.trimCorner && cx == dropX && cy == dropY) continue
                    if (occupied.contains("$cx,$cy")) {
                        blocked = true
                        break
                    }
                    cells.add(CellCoord(cx, cy))
                }
                if (blocked) break
            }

            if (blocked || cells.isEmpty()) continue

            val cellSet = cells.map { it.key() }.toSet()
            var giantAnchor: CellCoord? = null
            for (c in cells) {
                if (
                    cellSet.contains("${c.col + 1},${c.row}") &&
                    cellSet.contains("${c.col},${c.row + 1}") &&
                    cellSet.contains("${c.col + 1},${c.row + 1}")
                ) {
                    giantAnchor = c
                    break
                }
            }

            return RegionShape(cells, giantAnchor != null, giantAnchor)
        }
        return null
    }

    fun generateProceduralLevel(
        id: Int,
        title: String,
        chapter: String,
        mode: GameMode,
        cols: Int,
        rows: Int,
        regionCount: Int,
        includeGiant: Boolean,
        seed: Long
    ): LevelData {
        for (retry in 0 until 30) {
            val rng = Random(seed + retry * 9973L)
            val occupied = HashSet<String>()
            val regions = mutableListOf<RegionShape>()

            for (i in 0 until regionCount) {
                val wantGiant = includeGiant && i == 0
                val reg = buildCandidateRegion(cols, rows, occupied, rng, wantGiant) ?: continue
                for (c in reg.cells) {
                    occupied.add(c.key())
                }
                regions.add(reg)
            }

            if (regions.size < 2) continue

            val flowers = mutableListOf<FlowerSpec>()
            val dewdrops = mutableListOf<DewdropSpec>()
            val solutionLoops = mutableListOf<LoopSpec>()
            var giantPlaced = false

            regions.forEachIndexed { idx, reg ->
                val points = traceRegionBoundary(reg.cells)
                val edgeCount = (points.size - 1).coerceAtLeast(0)
                val regFlowers = mutableListOf<FlowerSpec>()
                var regHasDew = false
                val skipSet = HashSet<String>()

                if (includeGiant && !giantPlaced && reg.hasGiantSlot && reg.giantAnchor != null) {
                    val ga = reg.giantAnchor
                    skipSet.add("${ga.col},${ga.row}")
                    skipSet.add("${ga.col + 1},${ga.row}")
                    skipSet.add("${ga.col},${ga.row + 1}")
                    skipSet.add("${ga.col + 1},${ga.row + 1}")
                    regFlowers.add(FlowerSpec(ga, null, 2, 2))
                    giantPlaced = true
                }

                val remaining = reg.cells.filter { !skipSet.contains(it.key()) }.toMutableList()
                if (idx == 0 && remaining.isNotEmpty() && regFlowers.isNotEmpty() && rng.nextDouble() > 0.35) {
                    val dewCell = remaining.removeAt(0)
                    dewdrops.add(DewdropSpec(dewCell, 4))
                    regHasDew = true
                }

                for (c in remaining) {
                    if (regFlowers.size >= 2 && rng.nextDouble() < 0.2) continue
                    regFlowers.add(FlowerSpec(c, null))
                }

                if (regFlowers.isEmpty() && remaining.isNotEmpty()) {
                    regFlowers.add(FlowerSpec(remaining[0], null))
                }

                if (regFlowers.isNotEmpty() && (rng.nextDouble() < 0.78 || regions.size <= 3)) {
                    val first = regFlowers[0]
                    regFlowers[0] = first.copy(requiredGroupSize = regFlowers.size)
                }

                flowers.addAll(regFlowers)
                solutionLoops.add(LoopSpec(points, regHasDew, edgeCount))
            }

            if (includeGiant && !giantPlaced) continue
            if (flowers.size < 3) continue

            val freeCells = mutableListOf<CellCoord>()
            for (r in 0 until rows) {
                for (c in 0 until cols) {
                    if (!occupied.contains("$c,$r")) {
                        freeCells.add(CellCoord(c, r))
                    }
                }
            }
            val obstacles = mutableListOf<CellCoord>()
            val rockTarget = minOf(3, freeCells.size / 3)
            for (r in 0 until rockTarget) {
                if (freeCells.isEmpty()) break
                obstacles.add(freeCells.removeAt(rng.nextInt(freeCells.size)))
            }

            val ordered = solutionLoops.sortedByDescending { if (it.hasDew) 1 else 0 }
            val totalEdges = ordered.sumOf { it.edgeCount }
            val totalDew = dewdrops.sumOf { it.vineBonus }
            val minBudgetNeeded = (totalEdges - totalDew).coerceAtLeast(4)

            val candidate = LevelData(
                id = id,
                title = title,
                chapter = chapter,
                hint = if (includeGiant) {
                    "Enclose any 2×2 giant flower completely and match each Harmony number."
                } else {
                    "Plan your loop partitions carefully to match every Harmony bud within the vine budget."
                },
                cols = cols,
                rows = rows,
                flowers = flowers,
                dewdrops = dewdrops,
                obstacles = obstacles,
                requiredFlowerCount = flowers.size,
                maxLoops = ordered.size,
                vineBudget = minBudgetNeeded,
                threeStarMinLoopsRemaining = 0,
                threeStarMinVineRemaining = 0,
                expectedSolution = ordered.map { LevelSolutionLoop(it.points) },
                mode = mode
            )

            if (LevelValidator.validateLevel(candidate).valid) {
                return candidate
            }
        }

        // Deterministic fallback guaranteed valid
        return LevelData(
            id = id,
            title = title,
            chapter = chapter,
            hint = "Enclose the giant bud with its companion and separate the solitary bud.",
            cols = 5,
            rows = 5,
            flowers = listOf(
                FlowerSpec(CellCoord(1, 1), 2, 2, 2),
                FlowerSpec(CellCoord(3, 2), 2),
                FlowerSpec(CellCoord(1, 3), 1)
            ),
            dewdrops = emptyList(),
            obstacles = listOf(CellCoord(3, 1)),
            requiredFlowerCount = 3,
            maxLoops = 2,
            vineBudget = 14,
            threeStarMinLoopsRemaining = 0,
            threeStarMinVineRemaining = 0,
            expectedSolution = listOf(
                LevelSolutionLoop(
                    listOf(
                        GridPoint(1, 1), GridPoint(2, 1), GridPoint(3, 1),
                        GridPoint(3, 2), GridPoint(4, 2), GridPoint(4, 3),
                        GridPoint(3, 3), GridPoint(2, 3), GridPoint(1, 3),
                        GridPoint(1, 2), GridPoint(1, 1)
                    )
                ),
                LevelSolutionLoop(
                    listOf(
                        GridPoint(1, 3), GridPoint(2, 3), GridPoint(2, 4),
                        GridPoint(1, 4), GridPoint(1, 3)
                    )
                )
            ),
            mode = mode
        )
    }

    fun generateDailyGarden(dateKey: String = getTodayDateKey()): LevelData {
        val seed = hashString("bloombound-daily-$dateKey")
        return generateProceduralLevel(
            id = 301,
            title = "Daily Garden · $dateKey",
            chapter = "Daily Seed",
            mode = GameMode.DAILY_SEED,
            cols = 6,
            rows = 6,
            regionCount = 4,
            includeGiant = true,
            seed = seed
        )
    }

    fun generateEndlessGarden(
        preset: EndlessPreset,
        customSeed: Long? = null
    ): LevelData {
        val seed = customSeed ?: ((Math.random() * 9000000).toLong() + 100000L)
        val title = ENDLESS_TITLES[((seed % ENDLESS_TITLES.size).toInt() + ENDLESS_TITLES.size) % ENDLESS_TITLES.size]
        val levelId = 400 + ((seed % 900).toInt())

        return when (preset) {
            EndlessPreset.SPROUT_5X5 -> generateProceduralLevel(
                id = levelId,
                title = title,
                chapter = "Endless 5×5",
                mode = GameMode.ENDLESS,
                cols = 5,
                rows = 5,
                regionCount = 3,
                includeGiant = false,
                seed = seed
            )
            EndlessPreset.GIANT_BLOOM -> generateProceduralLevel(
                id = levelId,
                title = title,
                chapter = "Giant Endless 6×6",
                mode = GameMode.ENDLESS,
                cols = 6,
                rows = 6,
                regionCount = 4,
                includeGiant = true,
                seed = seed
            )
            EndlessPreset.CONSERVATORY_6X6 -> generateProceduralLevel(
                id = levelId,
                title = title,
                chapter = "Endless 6×6",
                mode = GameMode.ENDLESS,
                cols = 6,
                rows = 6,
                regionCount = 4,
                includeGiant = false,
                seed = seed
            )
        }
    }
}
