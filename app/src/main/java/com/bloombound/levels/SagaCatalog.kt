package com.bloombound.levels

import com.bloombound.entities.FlowerType
import com.bloombound.entities.ObstacleType
import com.bloombound.game.GoalType
import com.bloombound.game.SagaGoal
import com.bloombound.game.SagaLevel
import com.bloombound.game.SagaObstacleSpec

object SagaCatalog {

    val levels: List<SagaLevel> = listOf(
        // World 1: Sakura Glen (1-5)
        SagaLevel(
            id = 1, world = 1, chapter = "Sakura Glen", title = "First Bud Enclosure",
            cols = 4, rows = 4, moves = 6, targetScore = 2200,
            starScores = Triple(1500, 2200, 3400),
            availableColors = listOf(FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.BLUEBELL),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.PEONY, 4),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.SUNFLOWER, 4)
            ),
            hint = "Trace a 2x2 vine loop around Peonies and Sunflowers to bloom them!",
            unlockNote = "Starter Trio · 4x4 Terracotta Pots"
        ),
        SagaLevel(
            id = 2, world = 1, chapter = "Sakura Glen", title = "Solar Monoculture",
            cols = 5, rows = 5, moves = 6, targetScore = 3400,
            starScores = Triple(2300, 3400, 5000),
            availableColors = listOf(FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.POPPY, FlowerType.BLUEBELL),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.SUNFLOWER, 6),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.POPPY, 5)
            ),
            initialObstacles = listOf(SagaObstacleSpec(2, 2, ObstacleType.STONE)),
            hint = "Weave around the center boulder! Enclose 3+ matching flowers in one loop to trigger a Solar Surge.",
            unlockNote = "5x5 Expansion · Scarlet Poppy & Boulders"
        ),
        SagaLevel(
            id = 3, world = 1, chapter = "Sakura Glen", title = "Sacred Floral Harmony",
            cols = 5, rows = 5, moves = 6, targetScore = 4400,
            starScores = Triple(3000, 4400, 6400),
            availableColors = listOf(FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.POPPY, FlowerType.ORCHID, FlowerType.BLUEBELL),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.ORCHID, 5),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.BLUEBELL, 5)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(1, 3, ObstacleType.STONE),
                SagaObstacleSpec(3, 1, ObstacleType.STONE)
            ),
            hint = "Enclose 3 distinct species for a Sacred Triad bonus—and capture Dewdrops to boost vine reach!",
            unlockNote = "Unlocked Royal Orchid & Spring Dewdrops"
        ),
        SagaLevel(
            id = 4, world = 1, chapter = "Sakura Glen", title = "Bramble Cleansing",
            cols = 5, rows = 6, moves = 7, targetScore = 5400,
            starScores = Triple(3600, 5400, 8000),
            availableColors = listOf(FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.POPPY, FlowerType.ORCHID, FlowerType.BLUEBELL, FlowerType.CLOVER),
            goals = listOf(
                SagaGoal(GoalType.CLEAR_WEEDS, target = 2),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.CLOVER, 6),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.PEONY, 5)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(1, 1, ObstacleType.WEED, 1),
                SagaObstacleSpec(3, 4, ObstacleType.WEED, 1),
                SagaObstacleSpec(2, 3, ObstacleType.STONE)
            ),
            hint = "Encircle wild briars alongside 2+ Sunflowers or Clovers to cleanse them!",
            unlockNote = "5x6 Layout · Jade Clover & Wild Briars"
        ),
        SagaLevel(
            id = 5, world = 1, chapter = "Sakura Glen", title = "Sakura Sanctuary",
            cols = 6, rows = 6, moves = 7, targetScore = 7800,
            starScores = Triple(5200, 7800, 11200),
            availableColors = listOf(FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.ORCHID, FlowerType.BLUEBELL, FlowerType.CLOVER, FlowerType.POPPY),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.PEONY, 8),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.POPPY, 6),
                SagaGoal(GoalType.CLEAR_WEEDS, target = 2)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(2, 2, ObstacleType.WEED, 1),
                SagaObstacleSpec(3, 3, ObstacleType.WEED, 1),
                SagaObstacleSpec(1, 4, ObstacleType.STONE),
                SagaObstacleSpec(4, 1, ObstacleType.STONE)
            ),
            hint = "Use already-bloomed Peonies as Grafted Conduits inside new loops to chain Solar Surges!",
            unlockNote = "Full 6x6 Sakura Courtyard Finale"
        ),

        // World 2: Golden Terraces (6-10)
        SagaLevel(
            id = 6, world = 2, chapter = "Golden Terraces", title = "Terrace Pollinators",
            cols = 6, rows = 6, moves = 7, targetScore = 6400,
            starScores = Triple(4300, 6400, 9400),
            availableColors = listOf(FlowerType.SUNFLOWER, FlowerType.POPPY, FlowerType.CLOVER, FlowerType.BLUEBELL, FlowerType.PEONY),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.SUNFLOWER, 8),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.BLUEBELL, 6)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(2, 2, ObstacleType.STONE),
                SagaObstacleSpec(3, 3, ObstacleType.STONE)
            ),
            hint = "Shape concave L-loops around sandstone boulders and free Bumblebees to pollinate distant buds!",
            unlockNote = "New Biome: Golden Terraces · Bumblebees"
        ),
        SagaLevel(
            id = 7, world = 2, chapter = "Golden Terraces", title = "Dewdrop Oasis",
            cols = 6, rows = 6, moves = 7, targetScore = 7000,
            starScores = Triple(4600, 7000, 10200),
            availableColors = listOf(FlowerType.SUNFLOWER, FlowerType.PEONY, FlowerType.ORCHID, FlowerType.CLOVER, FlowerType.POPPY),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.ORCHID, 8),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.CLOVER, 8)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(1, 2, ObstacleType.STONE),
                SagaObstacleSpec(4, 3, ObstacleType.STONE)
            ),
            hint = "Enclosing a Dewdrop restores +6 vine and adds +2 Vine Reach to your very next loop!",
            unlockNote = "Dewdrop Oasis Hydration Cascades"
        ),
        SagaLevel(
            id = 8, world = 2, chapter = "Golden Terraces", title = "Pollinator Symphony",
            cols = 6, rows = 6, moves = 7, targetScore = 8400,
            starScores = Triple(5600, 8400, 12000),
            availableColors = listOf(FlowerType.SUNFLOWER, FlowerType.POPPY, FlowerType.BLUEBELL, FlowerType.ORCHID, FlowerType.CLOVER),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.POPPY, 9),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.BLUEBELL, 8)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(2, 1, ObstacleType.STONE),
                SagaObstacleSpec(3, 4, ObstacleType.STONE)
            ),
            hint = "Free bumblebees inside your loop so they fly across boulders to awaken distant buds!",
            unlockNote = "Prismatic Lotus Cross-Pollination"
        ),
        SagaLevel(
            id = 9, world = 2, chapter = "Golden Terraces", title = "Terrace Labyrinths",
            cols = 6, rows = 6, moves = 8, targetScore = 9500,
            starScores = Triple(6400, 9500, 13400),
            availableColors = listOf(FlowerType.SUNFLOWER, FlowerType.PEONY, FlowerType.CLOVER, FlowerType.POPPY, FlowerType.BLUEBELL),
            goals = listOf(
                SagaGoal(GoalType.CLEAR_WEEDS, target = 2),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.SUNFLOWER, 10),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.CLOVER, 6)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(1, 2, ObstacleType.STONE),
                SagaObstacleSpec(4, 3, ObstacleType.STONE),
                SagaObstacleSpec(2, 4, ObstacleType.WEED, 1),
                SagaObstacleSpec(3, 1, ObstacleType.WEED, 1)
            ),
            hint = "Carve stepped U-loops around boulders and splash briars with nearby dewdrops.",
            unlockNote = "Stepped Sandstone Rock Channels"
        ),
        SagaLevel(
            id = 10, world = 2, chapter = "Golden Terraces", title = "The Golden Solstice",
            cols = 6, rows = 6, moves = 8, targetScore = 11000,
            starScores = Triple(7600, 11000, 15200),
            availableColors = listOf(FlowerType.SUNFLOWER, FlowerType.ORCHID, FlowerType.BLUEBELL, FlowerType.PEONY, FlowerType.CLOVER, FlowerType.POPPY),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.SUNFLOWER, 9),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.ORCHID, 8),
                SagaGoal(GoalType.BREAK_POTS, target = 2)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(2, 1, ObstacleType.POT, 2),
                SagaObstacleSpec(3, 4, ObstacleType.POT, 2),
                SagaObstacleSpec(1, 1, ObstacleType.STONE),
                SagaObstacleSpec(4, 4, ObstacleType.STONE)
            ),
            hint = "Thick 2-layer briars take two hits from radiant loops or dewdrop splashes!",
            unlockNote = "Chapter 2 Finale · 2-Layer Thick Briars"
        ),

        // World 3: Crimson Fields (11-15)
        SagaLevel(
            id = 11, world = 3, chapter = "Crimson Fields", title = "Heirloom Husks",
            cols = 6, rows = 6, moves = 7, targetScore = 9800,
            starScores = Triple(6800, 9800, 14000),
            availableColors = listOf(FlowerType.POPPY, FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.CLOVER, FlowerType.ORCHID),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.POPPY, 9),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.PEONY, 8)
            ),
            initialObstacles = listOf(SagaObstacleSpec(1, 4, ObstacleType.STONE)),
            hint = "Heirloom buds wrapped in a golden husk need 2 loops or 1 Solar Surge to burst open!",
            unlockNote = "New Biome: Crimson Fields · Heirloom Husks"
        ),
        SagaLevel(
            id = 12, world = 3, chapter = "Crimson Fields", title = "Scarlet Ridge",
            cols = 6, rows = 6, moves = 8, targetScore = 10500,
            starScores = Triple(7200, 10500, 14800),
            availableColors = listOf(FlowerType.POPPY, FlowerType.ORCHID, FlowerType.SUNFLOWER, FlowerType.BLUEBELL, FlowerType.CLOVER),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.POPPY, 10),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.BLUEBELL, 7),
                SagaGoal(GoalType.CLEAR_WEEDS, target = 2)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(2, 0, ObstacleType.STONE),
                SagaObstacleSpec(3, 5, ObstacleType.STONE),
                SagaObstacleSpec(1, 3, ObstacleType.WEED, 1),
                SagaObstacleSpec(4, 2, ObstacleType.WEED, 1)
            ),
            hint = "Chain Poppies across the ridge to trigger Solar Surges past the boulders.",
            unlockNote = "Crimson Ridge Monocultures"
        ),
        SagaLevel(
            id = 13, world = 3, chapter = "Crimson Fields", title = "Briar Crossroads",
            cols = 6, rows = 6, moves = 8, targetScore = 11200,
            starScores = Triple(7800, 11200, 15800),
            availableColors = listOf(FlowerType.POPPY, FlowerType.CLOVER, FlowerType.SUNFLOWER, FlowerType.PEONY, FlowerType.ORCHID),
            goals = listOf(
                SagaGoal(GoalType.BREAK_POTS, target = 2),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.CLOVER, 10),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.PEONY, 6)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(2, 2, ObstacleType.STONE),
                SagaObstacleSpec(3, 3, ObstacleType.STONE),
                SagaObstacleSpec(3, 2, ObstacleType.POT, 2),
                SagaObstacleSpec(2, 3, ObstacleType.POT, 2)
            ),
            hint = "Pair Sunflowers and Clovers beside center briars to break through.",
            unlockNote = "Crossroads Briar Vault"
        ),
        SagaLevel(
            id = 14, world = 3, chapter = "Crimson Fields", title = "Tuscan Honeycomb",
            cols = 6, rows = 6, moves = 8, targetScore = 12000,
            starScores = Triple(8500, 12000, 16800),
            availableColors = listOf(FlowerType.POPPY, FlowerType.SUNFLOWER, FlowerType.ORCHID, FlowerType.CLOVER, FlowerType.BLUEBELL),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.ORCHID, 9),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.POPPY, 7)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(0, 2, ObstacleType.STONE),
                SagaObstacleSpec(5, 3, ObstacleType.STONE)
            ),
            hint = "Freed bees instantly crack armored heirloom buds anywhere on the board!",
            unlockNote = "Pollinator Husk-Breaker Flights"
        ),
        SagaLevel(
            id = 15, world = 3, chapter = "Crimson Fields", title = "Archway Jubilee",
            cols = 6, rows = 6, moves = 8, targetScore = 13200,
            starScores = Triple(9200, 13200, 18200),
            availableColors = listOf(FlowerType.POPPY, FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.BLUEBELL, FlowerType.CLOVER, FlowerType.ORCHID),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.POPPY, 9),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.PEONY, 9),
                SagaGoal(GoalType.BREAK_POTS, target = 2)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(1, 1, ObstacleType.STONE),
                SagaObstacleSpec(4, 1, ObstacleType.STONE),
                SagaObstacleSpec(2, 3, ObstacleType.POT, 2),
                SagaObstacleSpec(3, 3, ObstacleType.POT, 2)
            ),
            hint = "With 12-edge vine reach, weave serpent loops beneath the twin stone pillars!",
            unlockNote = "Chapter 3 Finale · 12-Edge Serpent Reach"
        ),

        // World 4: Lotus Pond (16-20)
        SagaLevel(
            id = 16, world = 4, chapter = "Lotus Pond", title = "Ripple Reflections",
            cols = 6, rows = 6, moves = 8, targetScore = 12400,
            starScores = Triple(8800, 12400, 17200),
            availableColors = listOf(FlowerType.BLUEBELL, FlowerType.ORCHID, FlowerType.CLOVER, FlowerType.PEONY, FlowerType.SUNFLOWER),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.BLUEBELL, 10),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.CLOVER, 8)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(2, 2, ObstacleType.STONE),
                SagaObstacleSpec(3, 2, ObstacleType.STONE)
            ),
            hint = "Water splashes from dewdrops peel away armored husks on neighboring buds!",
            unlockNote = "New Biome: Lotus Pond · Celadon Stone Pots"
        ),
        SagaLevel(
            id = 17, world = 4, chapter = "Lotus Pond", title = "Stepping Stones",
            cols = 6, rows = 6, moves = 8, targetScore = 13000,
            starScores = Triple(9200, 13000, 18000),
            availableColors = listOf(FlowerType.BLUEBELL, FlowerType.ORCHID, FlowerType.SUNFLOWER, FlowerType.PEONY, FlowerType.POPPY),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.ORCHID, 10),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.PEONY, 7),
                SagaGoal(GoalType.CLEAR_WEEDS, target = 1)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(1, 1, ObstacleType.STONE),
                SagaObstacleSpec(3, 2, ObstacleType.STONE),
                SagaObstacleSpec(4, 4, ObstacleType.STONE),
                SagaObstacleSpec(2, 4, ObstacleType.WEED, 1)
            ),
            hint = "Thread tight figure-hugging loops between the stepping stones of the lagoon.",
            unlockNote = "Diagonal Lagoon Stepping Stones"
        ),
        SagaLevel(
            id = 18, world = 4, chapter = "Lotus Pond", title = "Jade Pavilion",
            cols = 6, rows = 6, moves = 8, targetScore = 13800,
            starScores = Triple(9800, 13800, 19000),
            availableColors = listOf(FlowerType.CLOVER, FlowerType.BLUEBELL, FlowerType.ORCHID, FlowerType.POPPY, FlowerType.SUNFLOWER),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.BLUEBELL, 11),
                SagaGoal(GoalType.BREAK_POTS, target = 2)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(0, 0, ObstacleType.STONE),
                SagaObstacleSpec(5, 5, ObstacleType.STONE),
                SagaObstacleSpec(2, 2, ObstacleType.POT, 2),
                SagaObstacleSpec(3, 3, ObstacleType.POT, 2)
            ),
            hint = "Combine Sacred Triads and Bumblebee flights to multiply every loop score 3x!",
            unlockNote = "Jade Pavilion 3x Synergy Trials"
        ),
        SagaLevel(
            id = 19, world = 4, chapter = "Lotus Pond", title = "Mist Over Water",
            cols = 6, rows = 6, moves = 9, targetScore = 14500,
            starScores = Triple(10400, 14500, 20000),
            availableColors = listOf(FlowerType.BLUEBELL, FlowerType.ORCHID, FlowerType.SUNFLOWER, FlowerType.CLOVER, FlowerType.PEONY),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.CLOVER, 10),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.ORCHID, 9)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(1, 3, ObstacleType.STONE),
                SagaObstacleSpec(4, 2, ObstacleType.STONE),
                SagaObstacleSpec(2, 1, ObstacleType.POT, 2),
                SagaObstacleSpec(3, 4, ObstacleType.POT, 2)
            ),
            hint = "Keep your vine hydrated with dewdrops while expanding along the western bank.",
            unlockNote = "Sunlit Row & Column Sweeps"
        ),
        SagaLevel(
            id = 20, world = 4, chapter = "Lotus Pond", title = "Sanctum of Lotuses",
            cols = 6, rows = 6, moves = 9, targetScore = 15800,
            starScores = Triple(11500, 15800, 22000),
            availableColors = listOf(FlowerType.BLUEBELL, FlowerType.ORCHID, FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.CLOVER, FlowerType.POPPY),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.BLUEBELL, 11),
                SagaGoal(GoalType.BREAK_POTS, target = 2)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(2, 1, ObstacleType.STONE),
                SagaObstacleSpec(3, 4, ObstacleType.STONE),
                SagaObstacleSpec(1, 4, ObstacleType.POT, 2),
                SagaObstacleSpec(4, 1, ObstacleType.POT, 2)
            ),
            hint = "Prismatic Lotuses from freed pollinators count toward EVERY flower goal!",
            unlockNote = "Chapter 4 Finale · Sanctum of Lotuses"
        ),

        // World 5: Crystal Conservatory (21-25)
        SagaLevel(
            id = 21, world = 5, chapter = "Crystal Conservatory", title = "Prism Terrarium",
            cols = 6, rows = 6, moves = 8, targetScore = 15000,
            starScores = Triple(11000, 15000, 21000),
            availableColors = listOf(FlowerType.ORCHID, FlowerType.BLUEBELL, FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.POPPY),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.ORCHID, 10),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.PEONY, 9)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(2, 2, ObstacleType.STONE),
                SagaObstacleSpec(3, 3, ObstacleType.STONE),
                SagaObstacleSpec(1, 4, ObstacleType.STONE)
            ),
            hint = "Trigger Solar Surges to shatter heirloom husks across the terrarium!",
            unlockNote = "Final Biome: Gilded Conservatory Pots"
        ),
        SagaLevel(
            id = 22, world = 5, chapter = "Crystal Conservatory", title = "Glasshouse Pillars",
            cols = 6, rows = 6, moves = 9, targetScore = 16200,
            starScores = Triple(11800, 16200, 22500),
            availableColors = listOf(FlowerType.SUNFLOWER, FlowerType.CLOVER, FlowerType.POPPY, FlowerType.BLUEBELL, FlowerType.ORCHID),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.SUNFLOWER, 10),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.POPPY, 9)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(1, 1, ObstacleType.STONE),
                SagaObstacleSpec(4, 1, ObstacleType.STONE),
                SagaObstacleSpec(1, 4, ObstacleType.STONE),
                SagaObstacleSpec(4, 4, ObstacleType.STONE)
            ),
            hint = "Four corner boulders define a cross-shaped sanctuary—loop down the central aisles!",
            unlockNote = "Four-Pillar Glasshouse Aisles"
        ),
        SagaLevel(
            id = 23, world = 5, chapter = "Crystal Conservatory", title = "Botanical Spire",
            cols = 6, rows = 6, moves = 9, targetScore = 17500,
            starScores = Triple(12800, 17500, 24000),
            availableColors = listOf(FlowerType.PEONY, FlowerType.ORCHID, FlowerType.CLOVER, FlowerType.SUNFLOWER, FlowerType.BLUEBELL),
            goals = listOf(
                SagaGoal(GoalType.BREAK_POTS, target = 2),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.CLOVER, 11)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(2, 0, ObstacleType.STONE),
                SagaObstacleSpec(3, 5, ObstacleType.STONE),
                SagaObstacleSpec(1, 2, ObstacleType.POT, 2),
                SagaObstacleSpec(4, 3, ObstacleType.POT, 2)
            ),
            hint = "Weave high-efficiency loops linking Clovers, dewdrops, and bees across the spire.",
            unlockNote = "Dew, Bees & Briars Spire Mastery"
        ),
        SagaLevel(
            id = 24, world = 5, chapter = "Crystal Conservatory", title = "Solstice Crown",
            cols = 6, rows = 6, moves = 9, targetScore = 18500,
            starScores = Triple(13500, 18500, 26000),
            availableColors = listOf(FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.POPPY, FlowerType.ORCHID, FlowerType.BLUEBELL, FlowerType.CLOVER),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.PEONY, 10),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.BLUEBELL, 10),
                SagaGoal(GoalType.BREAK_POTS, target = 2)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(2, 2, ObstacleType.STONE),
                SagaObstacleSpec(3, 2, ObstacleType.STONE),
                SagaObstacleSpec(2, 3, ObstacleType.POT, 2),
                SagaObstacleSpec(3, 3, ObstacleType.POT, 2)
            ),
            hint = "Harness 3x multiplier combos by pairing Solar Surges with Sacred Triads.",
            unlockNote = "All 6 Species Conservatory Crown"
        ),
        SagaLevel(
            id = 25, world = 5, chapter = "Crystal Conservatory", title = "Grand Conservatory",
            cols = 6, rows = 6, moves = 10, targetScore = 21000,
            starScores = Triple(15000, 21000, 29000),
            availableColors = listOf(FlowerType.PEONY, FlowerType.SUNFLOWER, FlowerType.POPPY, FlowerType.ORCHID, FlowerType.BLUEBELL, FlowerType.CLOVER),
            goals = listOf(
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.SUNFLOWER, 10),
                SagaGoal(GoalType.COLLECT_FLOWER, FlowerType.ORCHID, 10),
                SagaGoal(GoalType.BREAK_POTS, target = 2)
            ),
            initialObstacles = listOf(
                SagaObstacleSpec(1, 2, ObstacleType.STONE),
                SagaObstacleSpec(4, 3, ObstacleType.STONE),
                SagaObstacleSpec(2, 1, ObstacleType.POT, 2),
                SagaObstacleSpec(3, 4, ObstacleType.POT, 2)
            ),
            hint = "Orchestrate bees, dewdrops, solar surges, and triads across the Grand Conservatory!",
            unlockNote = "Grand Conservatory Finale"
        )
    )

    fun getLevel(id: Int): SagaLevel =
        levels.find { it.id == id } ?: levels[0]
}
