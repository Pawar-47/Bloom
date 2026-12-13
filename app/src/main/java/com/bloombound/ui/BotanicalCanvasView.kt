package com.bloombound.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Shader
import android.view.MotionEvent
import android.view.View
import com.bloombound.R
import com.bloombound.audio.SoundManager
import com.bloombound.board.CellCoord
import com.bloombound.board.GridPoint
import com.bloombound.entities.FlowerType
import com.bloombound.game.BloomboundCellKind
import com.bloombound.game.BloomboundEngine
import com.bloombound.game.BloomboundEvent
import com.bloombound.game.BloomboundSession
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.roundToInt
import kotlin.math.sin

class BotanicalCanvasView(
    context: Context,
    private val soundManager: SoundManager
) : View(context) {

    var onLoopSubmitted: ((List<GridPoint>) -> Unit)? = null
    var onPathUpdated: ((List<GridPoint>, Boolean) -> Unit)? = null
    var onTargetSelected: ((CellCoord) -> Unit)? = null
    var activeBoosterMode: String? = null
    var hapticsEnabled: Boolean = true

    private var session: BloomboundSession? = null
    private val activePath = mutableListOf<GridPoint>()
    private var isDragging = false
    private var animTime = 0f

    // Reusable Paints
    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val vineBarkPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val vineCambiumPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val vineSapPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        color = Color.parseColor("#FEF08A")
        textSize = 34f
        isFakeBoldText = true
    }

    private val reusableRect = RectF()
    private val soilSrcRect = Rect()
    private val soilDstRect = RectF()
    private val reusablePath = Path()
    private val soilBedBitmap: Bitmap? = runCatching {
        val opts = BitmapFactory.Options().apply { inSampleSize = 2 }
        BitmapFactory.decodeResource(resources, R.drawable.img_soil_bed_hd, opts)
    }.getOrNull()
    private val soilBitmapPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

    private val particles = mutableListOf<BotanicalParticle>()
    private val shockwaves = mutableListOf<NectarShockwave>()
    private val flyingBees = mutableListOf<FlyingBee>()
    private val banners = mutableListOf<FloatingBanner>()
    private val bloomStates = HashMap<String, BloomAnimState>()
    private var screenTrauma = 0f

    data class BloomAnimState(
        var progress: Float = 0f,
        var scaleX: Float = 1f,
        var scaleY: Float = 1f
    )

    data class NectarShockwave(
        val x: Float,
        val y: Float,
        val startRadius: Float,
        val maxRadius: Float,
        val color: Int,
        var life: Int = 0,
        val maxLife: Int = 28
    )

    data class FlyingBee(
        val startX: Float,
        val startY: Float,
        val targetX: Float,
        val targetY: Float,
        var progress: Float = 0f,
        val speed: Float = 0.038f,
        val curveOffset: Float
    )

    data class FloatingBanner(
        val x: Float,
        var y: Float,
        val text: String,
        val color: Int,
        var life: Int = 0,
        val maxLife: Int = 60,
        val isJubilation: Boolean = false
    )

    data class BotanicalParticle(
        var x: Float,
        var y: Float,
        var vx: Float,
        var vy: Float,
        var radius: Float,
        var color: Int,
        var alpha: Float = 1f,
        var life: Int = 0,
        val maxLife: Int = 38,
        val isPollen: Boolean = false
    )

    fun bindSession(bloomboundSession: BloomboundSession) {
        this.session = bloomboundSession
        activePath.clear()
        isDragging = false
        for (r in 0 until bloomboundSession.level.rows) {
            for (c in 0 until bloomboundSession.level.cols) {
                val cell = bloomboundSession.board[r][c]
                val key = "$c,$r"
                val cur = bloomStates[key]
                if (cell.isBloomed) {
                    if (cur == null || cur.progress < 0.1f) {
                        bloomStates[key] = BloomAnimState(progress = 0.05f, scaleX = 1.15f, scaleY = 0.85f)
                    }
                } else {
                    bloomStates[key] = BloomAnimState(progress = 0f, scaleX = 1f, scaleY = 1f)
                }
            }
        }
        invalidate()
    }

    fun triggerRuleError(message: String) {
        if (width <= 0 || height <= 0) return
        screenTrauma = 0.25f
        banners.add(
            FloatingBanner(
                x = width * 0.5f,
                y = height * 0.16f,
                text = message,
                color = Color.parseColor("#FDA4AF"),
                maxLife = 75
            )
        )
        invalidate()
    }

    fun triggerBloomEffects(event: BloomboundEvent) {
        val s = session ?: return
        val cellW = width.toFloat() / s.level.cols
        val cellH = height.toFloat() / s.level.rows
        val plotSize = minOf(cellW, cellH)

        val allBloomed = event.newlyBloomed + event.cascadeBloomed
        screenTrauma = (0.25f + allBloomed.size * 0.10f).coerceAtMost(1.0f)

        for (coord in allBloomed) {
            val cx = (coord.col + 0.5f) * cellW
            val cy = (coord.row + 0.5f) * cellH
            val cell = s.board[coord.row][coord.col]
            bloomStates["${coord.col},${coord.row}"] = BloomAnimState(progress = 0.05f, scaleX = 1.15f, scaleY = 0.85f)

            // Nectar shockwave
            shockwaves.add(
                NectarShockwave(
                    x = cx,
                    y = cy,
                    startRadius = plotSize * 0.2f,
                    maxRadius = plotSize * 0.95f,
                    color = cell.species.primaryColor
                )
            )

            // Petal particles
            for (i in 0 until 14) {
                val angle = (Math.random() * PI * 2).toFloat()
                val speed = (2.2f + Math.random() * 4.8f).toFloat()
                particles.add(
                    BotanicalParticle(
                        x = cx,
                        y = cy,
                        vx = cos(angle) * speed,
                        vy = sin(angle) * speed - 1.5f,
                        radius = (5f + Math.random() * 4.5f).toFloat(),
                        color = cell.species.primaryColor,
                        isPollen = false
                    )
                )
            }

            // Golden pollen spores
            for (i in 0 until 10) {
                val angle = (Math.random() * PI * 2).toFloat()
                val speed = (1f + Math.random() * 2.8f).toFloat()
                particles.add(
                    BotanicalParticle(
                        x = cx,
                        y = cy,
                        vx = cos(angle) * speed,
                        vy = sin(angle) * speed - 1.2f,
                        radius = (2f + Math.random() * 2.2f).toFloat(),
                        color = Color.parseColor("#FDE047"),
                        isPollen = true
                    )
                )
            }
        }

        // Flying bumblebees
        for (flight in event.beeFlightPaths) {
            flyingBees.add(
                FlyingBee(
                    startX = (flight.from.col + 0.5f) * cellW,
                    startY = (flight.from.row + 0.5f) * cellH,
                    targetX = (flight.to.col + 0.5f) * cellW,
                    targetY = (flight.to.row + 0.5f) * cellH,
                    curveOffset = ((Math.random() - 0.5) * plotSize * 1.5).toFloat()
                )
            )
        }

        // Water splashes
        for (splash in event.waterSplashes) {
            val sx = (splash.col + 0.5f) * cellW
            val sy = (splash.row + 0.5f) * cellH
            shockwaves.add(
                NectarShockwave(
                    x = sx,
                    y = sy,
                    startRadius = plotSize * 0.15f,
                    maxRadius = plotSize * 0.8f,
                    color = Color.parseColor("#38BDF8"),
                    maxLife = 24
                )
            )
        }

        // Combo & synergy banners
        for (syn in event.synergies) {
            val anchor = syn.affectedCoords.firstOrNull() ?: CellCoord(s.level.cols / 2, s.level.rows / 2)
            val label = if (event.comboMultiplier > 1) {
                "${syn.title} [x${event.comboMultiplier}]"
            } else {
                "${syn.title} +${syn.bonusPoints}"
            }
            banners.add(
                FloatingBanner(
                    x = ((anchor.col + 0.5f) * cellW).coerceIn(plotSize, width - plotSize),
                    y = (anchor.row + 0.4f) * cellH,
                    text = label,
                    color = Color.parseColor("#FBBF24")
                )
            )
        }

        // Centered celebration voice banner ("Nice!", "Lovely!", "Radiant!", "Magnificent!")
        event.jubilationWord?.let { word ->
            banners.add(
                FloatingBanner(
                    x = width * 0.5f,
                    y = height * 0.42f,
                    text = word,
                    color = Color.parseColor("#FEF08A"),
                    maxLife = 76,
                    isJubilation = true
                )
            )
        }

        invalidate()
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        val s = session ?: return false
        if (s.status != BloomboundSession.SessionStatus.PLAYING) return false
        val cellW = width.toFloat() / s.level.cols
        val cellH = height.toFloat() / s.level.rows
        val plotSize = minOf(cellW, cellH)

        val px = event.x
        val py = event.y

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                if (activeBoosterMode != null) {
                    val c = (px / cellW).toInt().coerceIn(0, s.level.cols - 1)
                    val r = (py / cellH).toInt().coerceIn(0, s.level.rows - 1)
                    onTargetSelected?.invoke(CellCoord(c, r))
                    return true
                }

                // Snap to nearest intersection
                val ix = (px / cellW).roundToInt().coerceIn(0, s.level.cols)
                val iy = (py / cellH).roundToInt().coerceIn(0, s.level.rows)
                val dist = hypot(px - ix * cellW, py - iy * cellH)

                if (dist <= plotSize * 0.5f) {
                    isDragging = true
                    activePath.clear()
                    val startPt = GridPoint(ix, iy)
                    activePath.add(startPt)
                    s.activePath.clear()
                    s.activePath.add(startPt)
                    s.isClosedLoop = false
                    soundManager.playStartVine()
                    soundManager.playDrawSegment(0)
                    onPathUpdated?.invoke(activePath, false)
                    invalidate()
                    return true
                }
                return false
            }

            MotionEvent.ACTION_MOVE -> {
                if (!isDragging || activePath.isEmpty()) return false

                val ix = (px / cellW).roundToInt().coerceIn(0, s.level.cols)
                val iy = (py / cellH).roundToInt().coerceIn(0, s.level.rows)
                val candidate = GridPoint(ix, iy)
                val last = activePath.last()

                if (candidate == last) return true

                // Backtrack
                if (activePath.size >= 2 && candidate == activePath[activePath.size - 2]) {
                    activePath.removeAt(activePath.size - 1)
                    s.activePath.clear()
                    s.activePath.addAll(activePath)
                    s.isClosedLoop = false
                    soundManager.playDrawSegment(activePath.size - 1)
                    onPathUpdated?.invoke(activePath, false)
                    invalidate()
                    return true
                }

                val remainingSpan = BloomboundEngine.getEffectiveMaxLoopSpan(s) - (activePath.size - 1)
                val validation = BloomboundEngine.isValidNextPoint(
                    activePath,
                    candidate,
                    s.level.cols,
                    s.level.rows,
                    remainingSpan
                )

                if (validation.valid) {
                    activePath.add(candidate)
                    s.activePath.clear()
                    s.activePath.addAll(activePath)

                    if (validation.isClosingLoop) {
                        soundManager.playCloseLoop()
                        s.isClosedLoop = true
                        val enclosed = BloomboundEngine.findEnclosedCells(
                            s.level.cols,
                            s.level.rows,
                            activePath
                        )
                        s.enclosedCells = enclosed
                        onPathUpdated?.invoke(activePath, true)
                    } else {
                        s.isClosedLoop = false
                        soundManager.playDrawSegment(activePath.size - 1)
                        onPathUpdated?.invoke(activePath, false)
                    }
                    invalidate()
                }
                return true
            }

            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                if (!isDragging) return false
                isDragging = false

                if (s.isClosedLoop && activePath.size >= 4) {
                    val finalPath = activePath.toList()
                    onLoopSubmitted?.invoke(finalPath)
                } else if (activePath.size > 1) {
                    soundManager.playInvalidPath()
                }
                activePath.clear()
                s.activePath.clear()
                s.isClosedLoop = false
                s.enclosedCells = emptyList()
                onPathUpdated?.invoke(emptyList(), false)
                invalidate()
                return true
            }
        }
        return super.onTouchEvent(event)
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val s = session ?: return

        animTime += 0.04f
        val t = animTime
        val pulse = sin(t)

        val w = width.toFloat()
        val h = height.toFloat()
        val cols = s.level.cols
        val rows = s.level.rows
        val cellW = w / cols
        val cellH = h / rows
        val plotSize = minOf(cellW, cellH)

        canvas.save()
        if (screenTrauma > 0f) {
            val angle = (Math.random() * PI * 2).toFloat()
            val mag = screenTrauma * 12f
            canvas.translate(cos(angle) * mag, sin(angle) * mag)
            screenTrauma = (screenTrauma - 0.05f).coerceAtLeast(0f)
        }

        // Advance squash-and-stretch bloom physics
        for (r in 0 until rows) {
            for (c in 0 until cols) {
                val cell = s.board[r][c]
                val st = bloomStates.getOrPut("$c,$r") {
                    BloomAnimState(progress = if (cell.isBloomed) 1f else 0f)
                }
                if (cell.isBloomed) {
                    if (st.progress < 1f) {
                        st.progress = (st.progress + 0.045f).coerceAtMost(1f)
                        when {
                            st.progress < 0.25f -> {
                                st.scaleX = 1.15f
                                st.scaleY = 0.85f
                            }
                            st.progress < 0.65f -> {
                                val u = (st.progress - 0.25f) / 0.4f
                                st.scaleX = 1.15f + (1.32f - 1.15f) * u
                                st.scaleY = 0.85f + (1.32f - 0.85f) * u
                            }
                            else -> {
                                val u = (st.progress - 0.65f) / 0.35f
                                st.scaleX = 1.32f + (1f - 1.32f) * u
                                st.scaleY = 1.32f + (1f - 1.32f) * u
                            }
                        }
                    } else {
                        st.scaleX = 1f
                        st.scaleY = 1f
                    }
                } else {
                    st.progress = 0f
                    st.scaleX = 1f
                    st.scaleY = 1f
                }
            }
        }

        // 1. Biome Garden Bed & Raised 3D Sculpted Flower Pots
        drawSoilBed(canvas, cols, rows, cellW, cellH, plotSize, s.level.world, s.level.id, t)

        // 2. Loop Sunlight Radiance (if closed loop)
        if (s.isClosedLoop && s.enclosedCells.isNotEmpty()) {
            drawEnclosedSunlight(canvas, s.enclosedCells, cellW, cellH, t)
        }

        // 3. Biome Trellis Lattice & Brass Rivets
        drawCedarTrellis(canvas, cols, rows, cellW, cellH, s.level.world)

        // 4. Ultra-Realistic Living Vine Path
        if (activePath.size > 1) {
            drawRealisticLivingVine(canvas, activePath, cellW, cellH, plotSize, s.isClosedLoop, t, BloomboundEngine.getEffectiveMaxLoopSpan(s), cols)
        }

        // 5. Botanical Cells: Sleeping Buds, Radiant Blossoms, Obstacles
        val enclosedSet = s.enclosedCells.toSet()

        for (r in 0 until rows) {
            for (c in 0 until cols) {
                val cell = s.board[r][c]
                val cx = (c + 0.5f) * cellW
                val cy = (r + 0.5f) * cellH
                val isEnclosed = CellCoord(c, r) in enclosedSet
                val st = bloomStates["$c,$r"] ?: BloomAnimState(progress = if (cell.isBloomed) 1f else 0f)

                canvas.save()
                canvas.translate(cx, cy)

                // Botanical canopy breeze sway (stationary for boulders)
                val sway = if (cell.kind == BloomboundCellKind.ROCK) 0f else sin(t * 1.2f + c * 0.8f + r * 0.6f) * 2.2f
                canvas.rotate(sway)
                canvas.scale(st.scaleX, st.scaleY)

                if (isEnclosed) {
                    val scale = 1.05f + sin(t * 3.5f) * 0.03f
                    canvas.scale(scale, scale)
                }

                when (cell.kind) {
                    BloomboundCellKind.ROCK -> drawFieldstoneRock(canvas, plotSize * 0.43f, c * 7 + r * 13)
                    BloomboundCellKind.BRAMBLE -> drawThornyBramble(canvas, plotSize * 0.44f, cell.hp)
                    BloomboundCellKind.DEWDROP -> drawMorningDewdrop(canvas, plotSize * 0.44f, pulse, t)
                    BloomboundCellKind.POLLINATOR -> drawBumblebee(canvas, plotSize * 0.41f, t)
                    BloomboundCellKind.FLOWER -> {
                        drawSoilPlotShadowAndRosette(canvas, plotSize * 0.43f)
                        if (st.progress <= 0.02f) {
                            drawBotanicalSleepingBud(canvas, cell.species, plotSize * 0.38f, 0f)
                            if (cell.armor > 0) {
                                strokePaint.color = Color.parseColor("#D9941E")
                                strokePaint.strokeWidth = 5f
                                canvas.drawCircle(0f, -plotSize * 0.02f, plotSize * 0.31f, strokePaint)
                            }
                        } else if (st.progress >= 0.98f) {
                            drawRadiantSpeciesBlossom(canvas, cell.species, plotSize * 0.45f, pulse)
                        } else {
                            val peel = (st.progress * 1.4f).coerceAtMost(1f)
                            if (peel < 0.95f) {
                                drawBotanicalSleepingBud(canvas, cell.species, plotSize * 0.38f, peel)
                            }
                            val unfurl = 0.28f + 0.72f * sin(st.progress * PI.toFloat() / 2f)
                            drawRadiantSpeciesBlossom(canvas, cell.species, plotSize * 0.45f * unfurl, pulse)
                        }
                    }
                }

                canvas.restore()
            }
        }

        // 6. Ambient Biome Motes, Flying Bumblebees, Nectar Shockwaves, Particles & Banners
        drawBiomeAmbientMotes(canvas, w, h, s.level.world, t)
        drawFlyingBees(canvas, plotSize, t)
        drawShockwaves(canvas)
        drawParticles(canvas)
        drawFloatingBanners(canvas)

        canvas.restore()
        postInvalidateOnAnimation()
    }

    private data class BiomePalette(
        val bedTop: Int,
        val bedBot: Int,
        val potRimTop: Int,
        val potRimBot: Int,
        val potEdge: Int,
        val soilFill: Int,
        val soilStroke: Int,
        val trellisDark: Int,
        val trellisLight: Int,
        val studAccent: Int,
        val accentMoss: Int,
        val isPond: Boolean = false,
        val isCrystal: Boolean = false
    )

    private fun getBiomePalette(world: Int, levelId: Int): BiomePalette {
        val alt = levelId % 2 == 0
        return when (world) {
            2 -> BiomePalette(
                bedTop = Color.parseColor("#4B3619"),
                bedBot = Color.parseColor("#3C2A12"),
                potRimTop = Color.parseColor("#E4AC59"),
                potRimBot = Color.parseColor("#B4792B"),
                potEdge = Color.parseColor("#6E4511"),
                soilFill = Color.parseColor(if (alt) "#644225" else "#5A3A20"),
                soilStroke = Color.parseColor("#26160A"),
                trellisDark = Color.parseColor("#6A461C"),
                trellisLight = Color.parseColor("#C58A3E"),
                studAccent = Color.parseColor("#FDE047"),
                accentMoss = Color.parseColor("#84A93C")
            )
            3 -> BiomePalette(
                bedTop = Color.parseColor("#3E1E1D"),
                bedBot = Color.parseColor("#2D1414"),
                potRimTop = Color.parseColor("#C96356"),
                potRimBot = Color.parseColor("#8D352B"),
                potEdge = Color.parseColor("#521A14"),
                soilFill = Color.parseColor(if (alt) "#562E22" else "#4A261C"),
                soilStroke = Color.parseColor("#1E0D09"),
                trellisDark = Color.parseColor("#5D2921"),
                trellisLight = Color.parseColor("#A85749"),
                studAccent = Color.parseColor("#FDA4AF"),
                accentMoss = Color.parseColor("#6F9F46")
            )
            4 -> BiomePalette(
                bedTop = Color.parseColor("#0F363B"),
                bedBot = Color.parseColor("#092328"),
                potRimTop = Color.parseColor("#56A998"),
                potRimBot = Color.parseColor("#2A7164"),
                potEdge = Color.parseColor("#15443C"),
                soilFill = Color.parseColor(if (alt) "#4A3E30" else "#41362A"),
                soilStroke = Color.parseColor("#1A150F"),
                trellisDark = Color.parseColor("#1D544D"),
                trellisLight = Color.parseColor("#59A699"),
                studAccent = Color.parseColor("#7DD3FC"),
                accentMoss = Color.parseColor("#34D399"),
                isPond = true
            )
            5 -> BiomePalette(
                bedTop = Color.parseColor("#162C34"),
                bedBot = Color.parseColor("#0E1D24"),
                potRimTop = Color.parseColor("#4DA67B"),
                potRimBot = Color.parseColor("#25694B"),
                potEdge = Color.parseColor("#E5AF41"),
                soilFill = Color.parseColor(if (alt) "#423745" else "#382E3B"),
                soilStroke = Color.parseColor("#18131A"),
                trellisDark = Color.parseColor("#23594A"),
                trellisLight = Color.parseColor("#EAB34B"),
                studAccent = Color.parseColor("#FEF08A"),
                accentMoss = Color.parseColor("#A7F3D0"),
                isCrystal = true
            )
            else -> BiomePalette(
                bedTop = Color.parseColor("#4E3422"),
                bedBot = Color.parseColor("#3A2315"),
                potRimTop = Color.parseColor("#CF7A4E"),
                potRimBot = Color.parseColor("#9B4C27"),
                potEdge = Color.parseColor("#5D2811"),
                soilFill = Color.parseColor(if (alt) "#64422A" else "#5A3A24"),
                soilStroke = Color.parseColor("#25140A"),
                trellisDark = Color.parseColor("#6E4120"),
                trellisLight = Color.parseColor("#A86B3B"),
                studAccent = Color.parseColor("#F9A8D4"),
                accentMoss = Color.parseColor("#5F9E47")
            )
        }
    }

    private fun drawSoilBed(
        canvas: Canvas,
        cols: Int,
        rows: Int,
        cellW: Float,
        cellH: Float,
        plotSize: Float,
        world: Int,
        levelId: Int,
        t: Float
    ) {
        val totalW = cols * cellW
        val totalH = rows * cellH
        val pal = getBiomePalette(world, levelId)

        fillPaint.shader = LinearGradient(
            0f, 0f, totalW, totalH,
            pal.bedTop, pal.bedBot,
            Shader.TileMode.CLAMP
        )
        canvas.drawRect(0f, 0f, totalW, totalH, fillPaint)
        fillPaint.shader = null

        soilBedBitmap?.let { bmp ->
            soilSrcRect.set(0, 0, bmp.width, bmp.height)
            soilDstRect.set(0f, 0f, totalW, totalH)
            soilBitmapPaint.alpha = when {
                pal.isPond -> 58
                pal.isCrystal -> 78
                else -> 165
            }
            canvas.drawBitmap(bmp, soilSrcRect, soilDstRect, soilBitmapPaint)
        }

        // Lagoon ripple rings for World 4
        if (pal.isPond) {
            strokePaint.color = Color.argb(44, 125, 211, 252)
            strokePaint.strokeWidth = 2.4f
            for (wIdx in 0 until 4) {
                val rx = (wIdx * 0.27f + 0.12f) * totalW + sin(t * 0.5f + wIdx) * 20f
                val ry = (wIdx * 0.22f + 0.18f) * totalH + cos(t * 0.4f + wIdx) * 14f
                val rr = ((t * 18f + wIdx * 28f) % 66f) + 16f
                reusableRect.set(rx - rr, ry - rr * 0.55f, rx + rr, ry + rr * 0.55f)
                canvas.drawOval(reusableRect, strokePaint)
            }
        }

        // Sculpted 3D Raised Flower Pots filling every cell
        val pad = 5f
        val innerPad = pad + maxOf(7f, plotSize * 0.085f)
        val radius = minOf(24f, plotSize * 0.24f)
        val innerR = maxOf(10f, radius - 6f)

        for (r in 0 until rows) {
            for (c in 0 until cols) {
                val x = c * cellW
                val y = r * cellH

                // Outer pot drop shadow
                reusableRect.set(x + pad + 2f, y + pad + 5f, x + cellW - pad + 2f, y + cellH - pad + 5f)
                fillPaint.color = Color.argb(135, 6, 8, 5)
                canvas.drawRoundRect(reusableRect, radius, radius, fillPaint)

                // Sculpted 3D pot rim
                reusableRect.set(x + pad, y + pad, x + cellW - pad, y + cellH - pad)
                fillPaint.shader = LinearGradient(
                    x + pad, y + pad, x + pad, y + cellH - pad,
                    intArrayOf(pal.potRimTop, pal.potRimBot, pal.potEdge),
                    floatArrayOf(0f, 0.55f, 1f),
                    Shader.TileMode.CLAMP
                )
                canvas.drawRoundRect(reusableRect, radius, radius, fillPaint)
                fillPaint.shader = null

                strokePaint.color = if (pal.isCrystal) Color.argb(215, 253, 224, 71) else Color.argb(115, 255, 245, 225)
                strokePaint.strokeWidth = if (pal.isCrystal) 3f else 2f
                canvas.drawRoundRect(reusableRect, radius, radius, strokePaint)

                // Recessed soil basin inside pot
                reusableRect.set(x + innerPad, y + innerPad, x + cellW - innerPad, y + cellH - innerPad)
                fillPaint.color = pal.soilFill
                canvas.drawRoundRect(reusableRect, innerR, innerR, fillPaint)

                strokePaint.color = pal.soilStroke
                strokePaint.strokeWidth = 3f
                canvas.drawRoundRect(reusableRect, innerR, innerR, strokePaint)

                // Subtle potting soil furrows
                strokePaint.color = Color.argb(72, 20, 10, 5)
                strokePaint.strokeWidth = 2f
                val innerH = cellH - innerPad * 2f
                for (f in -1..1) {
                    val fy = y + cellH * 0.54f + f * (innerH * 0.18f)
                    canvas.drawLine(x + innerPad + 10f, fy, x + cellW - innerPad - 10f, fy, strokePaint)
                }

                // Per-level pot moss/pebble detail
                if ((c + r + levelId) % 3 == 0) {
                    fillPaint.color = pal.accentMoss
                    canvas.drawCircle(x + cellW - innerPad - 7f, y + innerPad + 7f, 4.8f, fillPaint)
                }
            }
        }
    }

    private fun drawEnclosedSunlight(canvas: Canvas, enclosed: List<CellCoord>, cellW: Float, cellH: Float, t: Float) {
        val pad = 4f
        fillPaint.color = Color.argb(85, 251, 191, 36)
        strokePaint.color = Color.argb(140, 253, 224, 71)
        strokePaint.strokeWidth = 2.5f

        for (cell in enclosed) {
            val x = cell.col * cellW
            val y = cell.row * cellH
            reusableRect.set(x + pad, y + pad, x + cellW - pad, y + cellH - pad)
            canvas.drawRoundRect(reusableRect, 18f, 18f, fillPaint)
            canvas.drawRoundRect(reusableRect, 18f, 18f, strokePaint)
        }
    }

    private fun drawCedarTrellis(canvas: Canvas, cols: Int, rows: Int, cellW: Float, cellH: Float, world: Int) {
        val totalW = cols * cellW
        val totalH = rows * cellH
        val pal = getBiomePalette(world, 1)

        // Cedar shadow
        strokePaint.color = Color.parseColor("#110A06")
        strokePaint.strokeWidth = 12f
        for (r in 0..rows) canvas.drawLine(0f, r * cellH + 3f, totalW, r * cellH + 3f, strokePaint)
        for (c in 0..cols) canvas.drawLine(c * cellW + 3f, 0f, c * cellW + 3f, totalH, strokePaint)

        // Biome trellis body
        strokePaint.color = pal.trellisDark
        strokePaint.strokeWidth = 8.5f
        for (r in 0..rows) canvas.drawLine(0f, r * cellH, totalW, r * cellH, strokePaint)
        for (c in 0..cols) canvas.drawLine(c * cellW, 0f, c * cellW, totalH, strokePaint)

        // Sunlit rim
        strokePaint.color = pal.trellisLight
        strokePaint.strokeWidth = 2.6f
        for (r in 0..rows) canvas.drawLine(0f, r * cellH - 1.8f, totalW, r * cellH - 1.8f, strokePaint)
        for (c in 0..cols) canvas.drawLine(c * cellW - 1.8f, 0f, c * cellW - 1.8f, totalH, strokePaint)

        // Brass corner rivets
        for (r in 0..rows) {
            for (c in 0..cols) {
                val sx = c * cellW
                val sy = r * cellH
                fillPaint.color = Color.parseColor("#5A3210")
                canvas.drawCircle(sx, sy, 7.5f, fillPaint)
                fillPaint.color = pal.studAccent
                canvas.drawCircle(sx - 1f, sy - 1f, 5.5f, fillPaint)
                fillPaint.color = Color.parseColor("#FFFBEB")
                canvas.drawCircle(sx - 2f, sy - 2f, 2.2f, fillPaint)
            }
        }
    }

    private fun drawBiomeAmbientMotes(canvas: Canvas, w: Float, h: Float, world: Int, t: Float) {
        for (i in 0 until 8) {
            val seed = i * 1.71f
            val px = ((seed * 290f + t * (20f + (i % 3) * 6f)) % (w + 30f)) - 15f
            val py = ((seed * 210f + sin(t * 0.8f + i) * 32f + t * 14f) % (h + 30f)) - 15f
            canvas.save()
            canvas.translate(px, py)
            canvas.rotate(t * 40f + i * 25f)
            when (world) {
                1, 3 -> {
                    fillPaint.color = if (world == 1) Color.argb(150, 249, 168, 212) else Color.argb(145, 253, 164, 175)
                    reusableRect.set(-6f, -3.2f, 6f, 3.2f)
                    canvas.drawOval(reusableRect, fillPaint)
                }
                4 -> {
                    fillPaint.color = Color.argb(170, 125, 211, 252)
                    canvas.drawCircle(0f, 0f, 3.8f + sin(t * 4f + i) * 1.2f, fillPaint)
                }
                5 -> {
                    fillPaint.color = if (i % 2 == 0) Color.argb(180, 196, 181, 253) else Color.argb(180, 254, 240, 138)
                    canvas.drawCircle(0f, 0f, 3.8f + sin(t * 4.5f + i) * 1.4f, fillPaint)
                }
                else -> {
                    fillPaint.color = Color.argb(145, 253, 224, 71)
                    canvas.drawCircle(0f, 0f, 3.5f, fillPaint)
                }
            }
            canvas.restore()
        }
    }

    private fun drawRealisticLivingVine(
        canvas: Canvas,
        path: List<GridPoint>,
        cellW: Float,
        cellH: Float,
        plotSize: Float,
        isLoop: Boolean,
        t: Float,
        maxSpan: Int,
        cols: Int
    ) {
        if (path.size < 2) return

        // 1. Sample smooth rounded quadratic path around every corner (no blocky 90-degree bends)
        val pts = path.map { Pair(it.x * cellW, it.y * cellH) }
        val sampled = mutableListOf<Triple<Float, Float, Float>>()
        val cornerR = plotSize * 0.28f

        fun addLineSamples(ax: Float, ay: Float, bx: Float, by: Float, steps: Int, startP: Float, endP: Float) {
            for (s in 0 until steps) {
                val u = s.toFloat() / steps
                sampled.add(Triple(ax + (bx - ax) * u, ay + (by - ay) * u, startP + (endP - startP) * u))
            }
        }

        fun addQuadSamples(
            ax: Float, ay: Float, cx: Float, cy: Float, bx: Float, by: Float,
            steps: Int, startP: Float, endP: Float
        ) {
            for (s in 0 until steps) {
                val u = s.toFloat() / steps
                val inv = 1f - u
                val qx = inv * inv * ax + 2f * inv * u * cx + u * u * bx
                val qy = inv * inv * ay + 2f * inv * u * cy + u * u * by
                sampled.add(Triple(qx, qy, startP + (endP - startP) * u))
            }
        }

        var cursorX = pts[0].first
        var cursorY = pts[0].second
        val n = pts.size
        for (i in 1 until n) {
            val pCurr = pts[i]
            val pNext = if (i < n - 1) pts[i + 1] else null
            val segStartP = (i - 1).toFloat() / (n - 1)
            val segEndP = i.toFloat() / (n - 1)

            if (pNext != null) {
                val dx1 = pCurr.first - pts[i - 1].first
                val dy1 = pCurr.second - pts[i - 1].second
                val len1 = hypot(dx1, dy1).coerceAtLeast(1f)
                val ux1 = dx1 / len1
                val uy1 = dy1 / len1

                val dx2 = pNext.first - pCurr.first
                val dy2 = pNext.second - pCurr.second
                val len2 = hypot(dx2, dy2).coerceAtLeast(1f)
                val ux2 = dx2 / len2
                val uy2 = dy2 / len2

                val isCorner = kotlin.math.abs(ux1 - ux2) > 0.05f || kotlin.math.abs(uy1 - uy2) > 0.05f
                if (isCorner) {
                    val entryX = pCurr.first - ux1 * cornerR
                    val entryY = pCurr.second - uy1 * cornerR
                    val exitX = pCurr.first + ux2 * cornerR
                    val exitY = pCurr.second + uy2 * cornerR
                    val midP = segStartP + (segEndP - segStartP) * 0.7f
                    addLineSamples(cursorX, cursorY, entryX, entryY, 7, segStartP, midP)
                    addQuadSamples(entryX, entryY, pCurr.first, pCurr.second, exitX, exitY, 7, midP, segEndP)
                    cursorX = exitX
                    cursorY = exitY
                } else {
                    addLineSamples(cursorX, cursorY, pCurr.first, pCurr.second, 10, segStartP, segEndP)
                    cursorX = pCurr.first
                    cursorY = pCurr.second
                }
            } else {
                addLineSamples(cursorX, cursorY, pCurr.first, pCurr.second, 10, segStartP, segEndP)
            }
        }
        sampled.add(Triple(pts.last().first, pts.last().second, 1f))
        if (sampled.size < 2) return

        // 2. Drop shadow onto damp soil
        reusablePath.reset()
        reusablePath.moveTo(sampled[0].first + 5f, sampled[0].second + 5f)
        for (i in 1 until sampled.size) {
            reusablePath.lineTo(sampled[i].first + 5f, sampled[i].second + 5f)
        }
        vineBarkPaint.strokeWidth = if (isLoop) 26f else 22f
        vineBarkPaint.color = Color.argb(120, 10, 18, 9)
        canvas.drawPath(reusablePath, vineBarkPaint)

        // 3. Radiant emerald/golden aura
        reusablePath.reset()
        reusablePath.moveTo(sampled[0].first, sampled[0].second)
        for (i in 1 until sampled.size) {
            reusablePath.lineTo(sampled[i].first, sampled[i].second)
        }
        vineBarkPaint.strokeWidth = if (isLoop) 30f else 25f
        vineBarkPaint.color = if (isLoop) Color.argb(120, 245, 180, 40) else Color.argb(80, 56, 178, 86)
        canvas.drawPath(reusablePath, vineBarkPaint)

        // 4. Woody fibrous primary vine stem (tapered root to tip)
        for (i in 0 until sampled.size - 1) {
            val pA = sampled[i]
            val pB = sampled[i + 1]
            val taper = 1f - pA.third * 0.42f
            vineBarkPaint.strokeWidth = (if (isLoop) 19f else 16f) * taper
            vineBarkPaint.color = if (isLoop) Color.parseColor("#8E4B10") else Color.parseColor("#184A24")
            canvas.drawLine(pA.first, pA.second, pB.first, pB.second, vineBarkPaint)
        }

        // 5. Braided twin-strand botanical coil wrapping the stem
        reusablePath.reset()
        for (i in sampled.indices) {
            val curr = sampled[i]
            val next = sampled[minOf(sampled.size - 1, i + 1)]
            val prev = sampled[maxOf(0, i - 1)]
            val tx = next.first - prev.first
            val ty = next.second - prev.second
            val len = hypot(tx, ty).coerceAtLeast(1f)
            val nx = -ty / len
            val ny = tx / len
            val coil = sin(i * 0.42f - t * 2.2f) * 5.2f * (1f - curr.third * 0.35f)
            val px = curr.first + nx * coil
            val py = curr.second + ny * coil
            if (i == 0) reusablePath.moveTo(px, py) else reusablePath.lineTo(px, py)
        }
        vineCambiumPaint.strokeWidth = 6f
        vineCambiumPaint.color = if (isLoop) Color.parseColor("#F5B841") else Color.parseColor("#52B459")
        canvas.drawPath(reusablePath, vineCambiumPaint)

        // 6. Flowing sap pearls along the vine
        val pulseOffset = (t * 0.45f) % 1f
        fillPaint.color = if (isLoop) Color.parseColor("#FEF9C3") else Color.parseColor("#DCFCE7")
        for (k in 0 until 5) {
            val targetProg = (pulseOffset + k * 0.2f) % 1f
            val idx = (targetProg * (sampled.size - 1)).toInt().coerceIn(0, sampled.size - 1)
            val sp = sampled[idx]
            canvas.drawCircle(sp.first, sp.second, 4f, fillPaint)
        }

        // 7. Veined leaflets, curling spiral tendrils, and cream-gold loop florets
        var i = 0
        while (i < sampled.size - 10) {
            val a = sampled[i]
            val b = sampled[minOf(sampled.size - 1, i + 3)]
            val angle = atan2(b.second - a.second, b.first - a.first)
            val side = if ((i / 9) % 2 == 0) 1f else -1f

            drawLeaflet(
                canvas,
                a.first + sin(angle) * side * 6f,
                a.second - cos(angle) * side * 6f,
                (angle + side * PI * 0.42f).toFloat(),
                24f * (1f - a.third * 0.22f)
            )
            if ((i / 9) % 2 == 1) {
                drawCurlingTendril(
                    canvas,
                    a.first - sin(angle) * side * 6f,
                    a.second + cos(angle) * side * 6f,
                    (angle - side * PI * 0.5f).toFloat()
                )
            }
            if (isLoop && (i / 9) % 2 == 0) {
                drawTinyVineBlossom(canvas, a.first, a.second, t + i)
            }
            i += 9
        }

        // 8. Apical growth sprout bud at tip + live reach badge
        val tip = sampled.last()
        canvas.save()
        canvas.translate(tip.first, tip.second)
        fillPaint.color = if (isLoop) Color.argb(140, 254, 240, 138) else Color.argb(120, 134, 239, 172)
        canvas.drawCircle(0f, 0f, 15f + sin(t * 5.5f) * 3f, fillPaint)
        fillPaint.color = if (isLoop) Color.parseColor("#FEF08A") else Color.parseColor("#84CC16")
        canvas.drawCircle(0f, 0f, 7.5f, fillPaint)
        fillPaint.color = Color.WHITE
        canvas.drawCircle(-2f, -2f, 2.5f, fillPaint)
        canvas.restore()

        val usedEdges = path.size - 1
        val badgeText = if (isLoop) "Ready" else "$usedEdges/$maxSpan"
        val bx = tip.first.coerceIn(48f, cols * cellW - 48f)
        val by = if (tip.second > 48f) tip.second - 30f else tip.second + 36f
        reusableRect.set(bx - 36f, by - 16f, bx + 36f, by + 16f)
        fillPaint.color = when {
            isLoop -> Color.parseColor("#D9941E")
            usedEdges >= maxSpan - 1 -> Color.parseColor("#B45309")
            else -> Color.parseColor("#254C30")
        }
        canvas.drawRoundRect(reusableRect, 10f, 10f, fillPaint)
        textPaint.color = Color.parseColor("#FAF5E9")
        textPaint.textSize = 22f
        canvas.drawText(badgeText, bx, by + 8f, textPaint)
        textPaint.textSize = 34f
        textPaint.color = Color.parseColor("#FEF08A")
    }

    private fun drawCurlingTendril(canvas: Canvas, x: Float, y: Float, angle: Float) {
        canvas.save()
        canvas.translate(x, y)
        canvas.rotate((angle * 180f / PI).toFloat())
        reusablePath.reset()
        reusablePath.moveTo(0f, 0f)
        reusablePath.cubicTo(10f, -7f, 18f, 3f, 13f, 10f)
        reusablePath.cubicTo(8f, 14f, 6f, 7f, 10.5f, 5f)
        strokePaint.color = Color.parseColor("#65A30D")
        strokePaint.strokeWidth = 2.4f
        canvas.drawPath(reusablePath, strokePaint)
        canvas.restore()
    }

    private fun drawTinyVineBlossom(canvas: Canvas, x: Float, y: Float, phase: Float) {
        canvas.save()
        canvas.translate(x, y)
        canvas.rotate(phase * 18f)
        fillPaint.color = Color.parseColor("#FFFDF5")
        for (p in 0 until 5) {
            canvas.save()
            canvas.rotate(p * 72f)
            reusableRect.set(-2.5f, -8f, 2.5f, -2f)
            canvas.drawOval(reusableRect, fillPaint)
            canvas.restore()
        }
        fillPaint.color = Color.parseColor("#F59E0B")
        canvas.drawCircle(0f, 0f, 3.4f, fillPaint)
        canvas.restore()
    }

    private fun drawLeaflet(canvas: Canvas, x: Float, y: Float, angle: Float, len: Float) {
        canvas.save()
        canvas.translate(x, y)
        canvas.rotate((angle * 180f / PI).toFloat())

        // Soil shadow
        fillPaint.color = Color.argb(76, 10, 14, 7)
        canvas.drawOval(len * 0.25f, -len * 0.15f + 3f, len * 1.02f, len * 0.25f + 3f, fillPaint)

        reusablePath.reset()
        reusablePath.moveTo(0f, 0f)
        reusablePath.cubicTo(len * 0.35f, -len * 0.45f, len * 0.75f, -len * 0.35f, len, 0f)
        reusablePath.cubicTo(len * 0.75f, len * 0.35f, len * 0.35f, len * 0.45f, 0f, 0f)
        fillPaint.color = Color.parseColor("#22C55E")
        canvas.drawPath(reusablePath, fillPaint)
        strokePaint.color = Color.parseColor("#0D3318")
        strokePaint.strokeWidth = 1.4f
        canvas.drawPath(reusablePath, strokePaint)

        strokePaint.color = Color.parseColor("#BBF7D0")
        strokePaint.strokeWidth = 1.6f
        canvas.drawLine(0f, 0f, len * 0.9f, 0f, strokePaint)

        canvas.restore()
    }

    private fun drawSoilPlotShadowAndRosette(canvas: Canvas, radius: Float) {
        fillPaint.color = Color.argb(110, 14, 7, 3)
        canvas.drawOval(-radius * 0.85f + 3f, -radius * 0.7f + 6f, radius * 0.85f + 3f, radius * 0.75f + 6f, fillPaint)

        val leafAngles = floatArrayOf(32f, 124f, 212f, 302f)
        for (a in leafAngles) {
            canvas.save()
            canvas.rotate(a)
            reusablePath.reset()
            reusablePath.moveTo(0f, 0f)
            reusablePath.cubicTo(-radius * 0.24f, -radius * 0.45f, -radius * 0.20f, -radius * 0.88f, 0f, -radius * 0.96f)
            reusablePath.cubicTo(radius * 0.20f, -radius * 0.88f, radius * 0.24f, -radius * 0.45f, 0f, 0f)
            fillPaint.color = Color.parseColor("#2E7D3E")
            canvas.drawPath(reusablePath, fillPaint)

            strokePaint.color = Color.argb(120, 187, 247, 208)
            strokePaint.strokeWidth = 1.5f
            canvas.drawLine(0f, -radius * 0.12f, 0f, -radius * 0.82f, strokePaint)
            canvas.restore()
        }
    }

    private fun drawCompactCalyxCup(
        canvas: Canvas,
        radius: Float,
        yOffset: Float,
        widthScale: Float,
        peelProgress: Float,
        darkGreen: Int = Color.parseColor("#184A24"),
        midGreen: Int = Color.parseColor("#2E7D3E")
    ) {
        canvas.save()
        canvas.translate(0f, yOffset)
        fillPaint.color = darkGreen
        reusableRect.set(-radius * 0.28f * widthScale, -radius * 0.13f, radius * 0.28f * widthScale, radius * 0.13f)
        canvas.drawOval(reusableRect, fillPaint)

        val peelDeg = peelProgress * 32f
        for (dir in intArrayOf(-1, 1)) {
            canvas.save()
            canvas.rotate(dir * (12f + peelDeg))
            reusablePath.reset()
            reusablePath.moveTo(0f, 0f)
            reusablePath.quadTo(
                dir * radius * 0.32f * widthScale, -radius * 0.08f,
                dir * radius * 0.36f * widthScale, -radius * 0.28f
            )
            reusablePath.quadTo(
                dir * radius * 0.16f * widthScale, -radius * 0.04f,
                0f, radius * 0.08f
            )
            reusablePath.close()
            fillPaint.color = midGreen
            canvas.drawPath(reusablePath, fillPaint)
            canvas.restore()
        }
        canvas.restore()
    }

    /**
     * Distinct Strictly Closed Botanical Green Buds:
     * Every unbloomed bud is tightly closed in distinct shapes, shades of green, and sizes.
     */
    private fun drawBotanicalSleepingBud(canvas: Canvas, species: FlowerType, radius: Float, peelProgress: Float) {
        canvas.save()

        when (species) {
            FlowerType.SUNFLOWER -> {
                // 1. LARGEST (1.14f): Broad scaly artichoke-dome involucre bud in warm olive-chartreuse green
                val r = radius * 1.14f
                drawCompactCalyxCup(
                    canvas, r, r * 0.34f, 1.2f, peelProgress,
                    Color.parseColor("#2A3F0D"), Color.parseColor("#4D7C0F")
                )
                reusableRect.set(-r * 0.54f, -r * 0.08f - r * 0.44f, r * 0.54f, -r * 0.08f + r * 0.44f)
                fillPaint.shader = RadialGradient(
                    -r * 0.16f, -r * 0.22f, r * 0.55f,
                    intArrayOf(Color.parseColor("#BEF264"), Color.parseColor("#65A30D"), Color.parseColor("#365314")),
                    floatArrayOf(0f, 0.48f, 1f),
                    Shader.TileMode.CLAMP
                )
                canvas.drawOval(reusableRect, fillPaint)
                fillPaint.shader = null
                strokePaint.color = Color.parseColor("#1A2E05")
                strokePaint.strokeWidth = 1.6f
                canvas.drawOval(reusableRect, strokePaint)

                for (i in -2..2) {
                    canvas.save()
                    canvas.translate(i * r * 0.15f, r * 0.06f)
                    canvas.rotate(i * 9.5f)
                    reusablePath.reset()
                    reusablePath.moveTo(-r * 0.15f, r * 0.14f)
                    reusablePath.quadTo(0f, -r * 0.44f + abs(i) * r * 0.06f, r * 0.15f, r * 0.14f)
                    reusablePath.close()
                    fillPaint.color = if (i % 2 == 0) Color.parseColor("#84CC16") else Color.parseColor("#4D7C0F")
                    canvas.drawPath(reusablePath, fillPaint)
                    strokePaint.color = Color.parseColor("#365314")
                    strokePaint.strokeWidth = 1.2f
                    canvas.drawPath(reusablePath, strokePaint)
                    canvas.restore()
                }
            }

            FlowerType.POPPY -> {
                // 2. MEDIUM-TALL (0.92f): Nodding ribbed ovoid calyx pod on curved stem in deep viridian-emerald green
                val r = radius * 0.92f
                strokePaint.color = Color.parseColor("#14532D")
                strokePaint.strokeWidth = 4f
                reusablePath.reset()
                reusablePath.moveTo(0f, r * 0.58f)
                reusablePath.quadTo(r * 0.18f, r * 0.34f, 0f, r * 0.22f)
                canvas.drawPath(reusablePath, strokePaint)

                reusablePath.reset()
                reusablePath.moveTo(0f, -r * 0.78f)
                reusablePath.cubicTo(-r * 0.56f, -r * 0.42f, -r * 0.50f, r * 0.34f, 0f, r * 0.38f)
                reusablePath.cubicTo(r * 0.50f, r * 0.34f, r * 0.56f, -r * 0.42f, 0f, -r * 0.78f)
                fillPaint.shader = RadialGradient(
                    -r * 0.14f, -r * 0.28f, r * 0.68f,
                    intArrayOf(Color.parseColor("#6EE7B7"), Color.parseColor("#15803D"), Color.parseColor("#052E16")),
                    floatArrayOf(0f, 0.45f, 1f),
                    Shader.TileMode.CLAMP
                )
                canvas.drawPath(reusablePath, fillPaint)
                fillPaint.shader = null
                strokePaint.color = Color.parseColor("#052E16")
                strokePaint.strokeWidth = 1.5f
                canvas.drawPath(reusablePath, strokePaint)

                strokePaint.color = Color.argb(190, 5, 46, 22)
                strokePaint.strokeWidth = 1.8f
                reusablePath.reset()
                reusablePath.moveTo(0f, -r * 0.72f)
                reusablePath.quadTo(-r * 0.08f, -r * 0.12f, 0f, r * 0.34f)
                canvas.drawPath(reusablePath, strokePaint)
                drawCompactCalyxCup(
                    canvas, r, r * 0.38f, 0.78f, peelProgress,
                    Color.parseColor("#052E16"), Color.parseColor("#166534")
                )
            }

            FlowerType.ORCHID -> {
                // 3. SLENDER (0.86f): Elongated faceted lance/spindle bud in cool jade-teal green
                val r = radius * 0.86f
                drawCompactCalyxCup(
                    canvas, r, r * 0.42f, 0.72f, peelProgress,
                    Color.parseColor("#0F3E3A"), Color.parseColor("#0F766E")
                )
                reusablePath.reset()
                reusablePath.moveTo(0f, -r * 1.0f)
                reusablePath.cubicTo(-r * 0.34f, -r * 0.46f, -r * 0.32f, r * 0.20f, 0f, r * 0.44f)
                reusablePath.cubicTo(r * 0.32f, r * 0.20f, r * 0.34f, -r * 0.46f, 0f, -r * 1.0f)
                fillPaint.shader = LinearGradient(
                    -r * 0.28f, -r * 0.8f, r * 0.28f, r * 0.4f,
                    intArrayOf(Color.parseColor("#5EEAD4"), Color.parseColor("#0F766E"), Color.parseColor("#134E4A")),
                    floatArrayOf(0f, 0.5f, 1f),
                    Shader.TileMode.CLAMP
                )
                canvas.drawPath(reusablePath, fillPaint)
                fillPaint.shader = null
                strokePaint.color = Color.parseColor("#042F2E")
                strokePaint.strokeWidth = 1.4f
                canvas.drawPath(reusablePath, strokePaint)

                strokePaint.color = Color.argb(150, 153, 246, 228)
                strokePaint.strokeWidth = 1.6f
                canvas.drawLine(0f, -r * 0.94f, 0f, r * 0.38f, strokePaint)
            }

            FlowerType.BLUEBELL -> {
                // 4. PETITE CLUSTER (0.78f): Graceful arched stalk with 3 tiny tightly pinched spring-lime tear budlets
                val r = radius * 0.78f
                reusablePath.reset()
                reusablePath.moveTo(-r * 0.24f, r * 0.58f)
                reusablePath.cubicTo(-r * 0.52f, -r * 0.42f, r * 0.08f, -r * 0.88f, r * 0.48f, -r * 0.42f)
                strokePaint.color = Color.parseColor("#3F6212")
                strokePaint.strokeWidth = 3.4f
                canvas.drawPath(reusablePath, strokePaint)

                val budlets = listOf(
                    floatArrayOf(-r * 0.26f, -r * 0.14f, 15f, 0.84f),
                    floatArrayOf(r * 0.08f, -r * 0.32f, 3f, 0.94f),
                    floatArrayOf(r * 0.38f, -r * 0.08f, -14f, 0.86f)
                )
                for (b in budlets) {
                    canvas.save()
                    canvas.translate(b[0], b[1])
                    canvas.rotate(b[2])
                    canvas.scale(b[3], b[3])
                    reusablePath.reset()
                    reusablePath.moveTo(0f, -r * 0.30f)
                    reusablePath.cubicTo(-r * 0.22f, -r * 0.12f, -r * 0.22f, r * 0.22f, 0f, r * 0.40f)
                    reusablePath.cubicTo(r * 0.22f, r * 0.22f, r * 0.22f, -r * 0.12f, 0f, -r * 0.30f)
                    fillPaint.shader = LinearGradient(
                        0f, -r * 0.30f, 0f, r * 0.40f,
                        intArrayOf(Color.parseColor("#4D7C0F"), Color.parseColor("#84CC16"), Color.parseColor("#ECFCCB")),
                        floatArrayOf(0f, 0.55f, 1f),
                        Shader.TileMode.CLAMP
                    )
                    canvas.drawPath(reusablePath, fillPaint)
                    fillPaint.shader = null
                    strokePaint.color = Color.parseColor("#365314")
                    strokePaint.strokeWidth = 1.3f
                    canvas.drawPath(reusablePath, strokePaint)
                    canvas.restore()
                }
            }

            FlowerType.CLOVER -> {
                // 5. COMPACT SMALL (0.80f): Trefoil leaf cup cradling tightly packed shamrock-kelly green bud beads
                val r = radius * 0.80f
                for (i in 0 until 3) {
                    canvas.save()
                    canvas.rotate(i * 120f + 180f)
                    reusableRect.set(-r * 0.24f, -r * 0.64f, r * 0.24f, -r * 0.04f)
                    fillPaint.shader = LinearGradient(
                        0f, 0f, 0f, -r * 0.64f,
                        Color.parseColor("#064E3B"), Color.parseColor("#10B981"),
                        Shader.TileMode.CLAMP
                    )
                    canvas.drawOval(reusableRect, fillPaint)
                    fillPaint.shader = null
                    canvas.restore()
                }
                for (f in 0 until 6) {
                    val fa = f * (PI.toFloat() * 2f / 6f)
                    fillPaint.color = if (f % 2 == 0) Color.parseColor("#059669") else Color.parseColor("#34D399")
                    canvas.drawCircle(cos(fa) * r * 0.17f, sin(fa) * r * 0.17f, r * 0.17f, fillPaint)
                }
                fillPaint.color = Color.parseColor("#A7F3D0")
                canvas.drawCircle(0f, 0f, r * 0.20f, fillPaint)
                strokePaint.color = Color.parseColor("#064E3B")
                strokePaint.strokeWidth = 1.2f
                canvas.drawCircle(0f, 0f, r * 0.20f, strokePaint)
            }

            FlowerType.PRISMATIC -> {
                // 6. TALL CONICAL (1.02f): Upright fluted lotus cone wrapped in silvery celadon-mint bracts
                val r = radius * 1.02f
                drawCompactCalyxCup(
                    canvas, r, r * 0.38f, 0.96f, peelProgress,
                    Color.parseColor("#0F766E"), Color.parseColor("#10B981")
                )
                for (dir in intArrayOf(-1, 1)) {
                    reusablePath.reset()
                    reusablePath.moveTo(0f, r * 0.30f)
                    reusablePath.cubicTo(
                        dir * r * 0.48f, r * 0.04f,
                        dir * r * 0.40f, -r * 0.54f,
                        dir * r * 0.10f, -r * 0.78f
                    )
                    reusablePath.close()
                    fillPaint.color = if (dir == -1) Color.parseColor("#34D399") else Color.parseColor("#6EE7B7")
                    canvas.drawPath(reusablePath, fillPaint)
                }
                reusablePath.reset()
                reusablePath.moveTo(0f, -r * 0.94f)
                reusablePath.cubicTo(-r * 0.34f, -r * 0.42f, -r * 0.30f, r * 0.20f, 0f, r * 0.32f)
                reusablePath.cubicTo(r * 0.30f, r * 0.20f, r * 0.34f, -r * 0.42f, 0f, -r * 0.94f)
                fillPaint.shader = LinearGradient(
                    0f, -r * 0.94f, 0f, r * 0.32f,
                    intArrayOf(Color.parseColor("#D1FAE5"), Color.parseColor("#34D399"), Color.parseColor("#0F766E")),
                    floatArrayOf(0f, 0.5f, 1f),
                    Shader.TileMode.CLAMP
                )
                canvas.drawPath(reusablePath, fillPaint)
                fillPaint.shader = null
                strokePaint.color = Color.parseColor("#064E3B")
                strokePaint.strokeWidth = 1.4f
                canvas.drawPath(reusablePath, strokePaint)
            }

            FlowerType.PEONY -> {
                // 7. PLUMP GLOBE (0.98f): Tightly swirled spherical cabbage-bud in deep forest-moss green
                val r = radius * 0.98f
                drawCompactCalyxCup(
                    canvas, r, r * 0.38f, 0.95f, peelProgress,
                    Color.parseColor("#0F3D1F"), Color.parseColor("#15803D")
                )
                fillPaint.shader = RadialGradient(
                    -r * 0.14f, -r * 0.28f, r * 0.48f,
                    intArrayOf(Color.parseColor("#86EFAC"), Color.parseColor("#16A34A"), Color.parseColor("#14532D")),
                    floatArrayOf(0f, 0.45f, 1f),
                    Shader.TileMode.CLAMP
                )
                canvas.drawCircle(0f, -r * 0.10f, r * 0.46f, fillPaint)
                fillPaint.shader = null
                strokePaint.color = Color.parseColor("#052E16")
                strokePaint.strokeWidth = 1.5f
                canvas.drawCircle(0f, -r * 0.10f, r * 0.46f, strokePaint)

                strokePaint.color = Color.parseColor("#052E16")
                strokePaint.strokeWidth = 1.7f
                reusableRect.set(-r * 0.30f, -r * 0.42f, r * 0.22f, r * 0.10f)
                canvas.drawArc(reusableRect, 18f, 175f, false, strokePaint)
                reusableRect.set(-r * 0.14f, -r * 0.34f, r * 0.30f, r * 0.10f)
                canvas.drawArc(reusableRect, -155f, 175f, false, strokePaint)
            }
        }

        // Crisp morning dew highlight on closed bud
        fillPaint.color = Color.argb(200, 255, 255, 255)
        canvas.drawCircle(-radius * 0.12f, -radius * 0.28f, 3.0f, fillPaint)

        canvas.restore()
    }

    /**
     * Multi-Flower Botanical Bouquet Cluster:
     * Every bloomed plot opens into 3 companion blossoms nestled around a raised hero blossom.
     */
    private fun drawRadiantSpeciesBlossom(canvas: Canvas, species: FlowerType, radius: Float, pulse: Float) {
        canvas.save()

        val auraRad = radius * (1.22f + pulse * 0.05f)
        fillPaint.color = Color.argb(46, 253, 224, 71)
        canvas.drawCircle(0f, 0f, auraRad, fillPaint)

        // Companion mini-blossoms around the primary bloom
        val companions = listOf(
            floatArrayOf(-radius * 0.44f, radius * 0.34f, 0.46f, -20f),
            floatArrayOf(radius * 0.46f, radius * 0.28f, 0.43f, 24f),
            floatArrayOf(radius * 0.36f, -radius * 0.42f, 0.39f, 10f)
        )
        for (comp in companions) {
            canvas.save()
            canvas.translate(comp[0], comp[1])
            canvas.rotate(comp[3])
            drawSingleSpeciesBlossom(canvas, species, radius * comp[2])
            canvas.restore()
        }

        // Primary hero blossom slightly offset
        canvas.save()
        canvas.translate(-radius * 0.07f, -radius * 0.06f)
        drawSingleSpeciesBlossom(canvas, species, radius * 0.84f)
        canvas.restore()

        canvas.restore()
    }

    private fun drawSingleSpeciesBlossom(canvas: Canvas, species: FlowerType, radius: Float) {
        canvas.save()
        when (species) {
            FlowerType.SUNFLOWER -> {
                for (i in 0 until 14) {
                    canvas.save()
                    canvas.rotate(i * (360f / 14f))
                    fillPaint.color = if (i % 2 == 0) Color.parseColor("#F59E0B") else Color.parseColor("#FDE047")
                    reusablePath.reset()
                    reusablePath.moveTo(0f, 0f)
                    reusablePath.cubicTo(-radius * 0.16f, -radius * 0.46f, -radius * 0.13f, -radius * 0.88f, 0f, -radius * 0.98f)
                    reusablePath.cubicTo(radius * 0.13f, -radius * 0.88f, radius * 0.16f, -radius * 0.46f, 0f, 0f)
                    canvas.drawPath(reusablePath, fillPaint)
                    canvas.restore()
                }
                fillPaint.color = Color.parseColor("#451A03")
                canvas.drawCircle(0f, 0f, radius * 0.42f, fillPaint)
                fillPaint.color = Color.parseColor("#FBBF24")
                for (i in 0 until 8) {
                    val a = i * (PI.toFloat() * 2f / 8f)
                    canvas.drawCircle(cos(a) * radius * 0.24f, sin(a) * radius * 0.24f, (radius * 0.06f).coerceAtLeast(1.4f), fillPaint)
                }
            }

            FlowerType.POPPY -> {
                for (i in 0 until 4) {
                    canvas.save()
                    canvas.rotate(i * 90f)
                    fillPaint.color = Color.parseColor("#EF4444")
                    reusableRect.set(-radius * 0.62f, -radius * 0.90f, radius * 0.62f, 0f)
                    canvas.drawOval(reusableRect, fillPaint)
                    fillPaint.color = Color.parseColor("#B91C1C")
                    reusableRect.set(-radius * 0.40f, -radius * 0.62f, radius * 0.40f, 0f)
                    canvas.drawOval(reusableRect, fillPaint)
                    fillPaint.color = Color.parseColor("#0F172A")
                    canvas.drawCircle(0f, -radius * 0.22f, radius * 0.15f, fillPaint)
                    canvas.restore()
                }
                fillPaint.color = Color.parseColor("#10B981")
                canvas.drawCircle(0f, 0f, radius * 0.21f, fillPaint)
            }

            FlowerType.ORCHID -> {
                for (i in 0 until 3) {
                    canvas.save()
                    canvas.rotate(i * 120f)
                    fillPaint.color = Color.parseColor("#E9D5FF")
                    reusableRect.set(-radius * 0.22f, -radius * 0.78f, radius * 0.22f, 0f)
                    canvas.drawOval(reusableRect, fillPaint)
                    canvas.restore()
                }
                fillPaint.color = Color.parseColor("#C084FC")
                canvas.drawOval(-radius * 0.82f, -radius * 0.30f, 0f, radius * 0.30f, fillPaint)
                canvas.drawOval(0f, -radius * 0.30f, radius * 0.82f, radius * 0.30f, fillPaint)
                fillPaint.color = Color.parseColor("#7E22CE")
                canvas.drawCircle(0f, radius * 0.24f, radius * 0.26f, fillPaint)
                fillPaint.color = Color.parseColor("#FBBF24")
                canvas.drawCircle(0f, 0f, radius * 0.15f, fillPaint)
            }

            FlowerType.BLUEBELL -> {
                for (i in 0 until 6) {
                    canvas.save()
                    canvas.rotate(i * 60f)
                    fillPaint.color = if (i % 2 == 0) Color.parseColor("#38BDF8") else Color.parseColor("#7DD3FC")
                    reusablePath.reset()
                    reusablePath.moveTo(0f, 0f)
                    reusablePath.cubicTo(-radius * 0.24f, -radius * 0.45f, -radius * 0.18f, -radius * 0.85f, 0f, -radius * 0.92f)
                    reusablePath.cubicTo(radius * 0.18f, -radius * 0.85f, radius * 0.24f, -radius * 0.45f, 0f, 0f)
                    canvas.drawPath(reusablePath, fillPaint)
                    canvas.restore()
                }
                fillPaint.color = Color.parseColor("#F0F9FF")
                canvas.drawCircle(0f, 0f, radius * 0.22f, fillPaint)
                fillPaint.color = Color.parseColor("#0284C7")
                canvas.drawCircle(0f, 0f, radius * 0.10f, fillPaint)
            }

            FlowerType.CLOVER -> {
                for (i in 0 until 3) {
                    canvas.save()
                    canvas.rotate(i * 120f - 90f)
                    fillPaint.color = Color.parseColor("#10B981")
                    reusableRect.set(-radius * 0.34f, -radius * 0.78f, radius * 0.34f, 0f)
                    canvas.drawOval(reusableRect, fillPaint)
                    canvas.restore()
                }
                for (f in 0 until 6) {
                    val fa = f * (PI.toFloat() * 2f / 6f)
                    fillPaint.color = if (f % 2 == 0) Color.parseColor("#EC4899") else Color.parseColor("#F472B6")
                    canvas.drawCircle(cos(fa) * radius * 0.22f, sin(fa) * radius * 0.22f, radius * 0.18f, fillPaint)
                }
                fillPaint.color = Color.parseColor("#FCE7F3")
                canvas.drawCircle(0f, 0f, radius * 0.22f, fillPaint)
            }

            FlowerType.PRISMATIC -> {
                for (i in 0 until 10) {
                    canvas.save()
                    canvas.rotate(i * 36f)
                    fillPaint.color = if (i % 2 == 0) Color.parseColor("#F472B6") else Color.parseColor("#93C5FD")
                    reusablePath.reset()
                    reusablePath.moveTo(0f, 0f)
                    reusablePath.cubicTo(-radius * 0.22f, -radius * 0.45f, -radius * 0.18f, -radius * 0.85f, 0f, -radius * 0.94f)
                    reusablePath.cubicTo(radius * 0.18f, -radius * 0.85f, radius * 0.22f, -radius * 0.45f, 0f, 0f)
                    canvas.drawPath(reusablePath, fillPaint)
                    canvas.restore()
                }
                fillPaint.color = Color.parseColor("#10B981")
                canvas.drawCircle(0f, 0f, radius * 0.30f, fillPaint)
                fillPaint.color = Color.parseColor("#FEF08A")
                canvas.drawCircle(0f, 0f, radius * 0.15f, fillPaint)
            }

            FlowerType.PEONY -> {
                for (i in 0 until 6) {
                    canvas.save()
                    canvas.rotate(i * 60f)
                    fillPaint.color = Color.parseColor("#F43F5E")
                    reusablePath.reset()
                    reusablePath.moveTo(0f, 0f)
                    reusablePath.cubicTo(-radius * 0.48f, -radius * 0.42f, -radius * 0.36f, -radius * 0.92f, 0f, -radius * 0.92f)
                    reusablePath.cubicTo(radius * 0.36f, -radius * 0.92f, radius * 0.48f, -radius * 0.42f, 0f, 0f)
                    canvas.drawPath(reusablePath, fillPaint)
                    canvas.restore()
                }
                for (i in 0 until 6) {
                    canvas.save()
                    canvas.rotate(i * 60f + 30f)
                    fillPaint.color = Color.parseColor("#FDA4AF")
                    reusableRect.set(-radius * 0.26f, -radius * 0.68f, radius * 0.26f, 0f)
                    canvas.drawOval(reusableRect, fillPaint)
                    canvas.restore()
                }
                fillPaint.color = Color.parseColor("#FDE047")
                canvas.drawCircle(0f, 0f, radius * 0.26f, fillPaint)
                fillPaint.color = Color.parseColor("#B45309")
                canvas.drawCircle(0f, 0f, radius * 0.12f, fillPaint)
            }
        }
        canvas.restore()
    }

    private fun drawFieldstoneRock(canvas: Canvas, radius: Float, seed: Int) {
        canvas.save()

        // 1. Soil shadow beneath boulder
        fillPaint.color = Color.argb(165, 14, 7, 3)
        canvas.drawOval(-radius * 0.92f + 4f, -radius * 0.24f + 8f, radius * 0.92f + 4f, radius * 0.88f + 8f, fillPaint)

        // 2. Irregular craggy 9-vertex granite boulder silhouette
        reusablePath.reset()
        reusablePath.moveTo(-radius * 0.88f, radius * 0.14f)
        reusablePath.lineTo(-radius * 0.82f, -radius * 0.38f)
        reusablePath.lineTo(-radius * 0.34f, -radius * 0.78f)
        reusablePath.lineTo(radius * 0.26f, -radius * 0.82f)
        reusablePath.lineTo(radius * 0.78f, -radius * 0.44f)
        reusablePath.lineTo(radius * 0.92f, radius * 0.12f)
        reusablePath.lineTo(radius * 0.62f, radius * 0.58f)
        reusablePath.lineTo(-radius * 0.18f, radius * 0.68f)
        reusablePath.lineTo(-radius * 0.72f, radius * 0.48f)
        reusablePath.close()

        fillPaint.shader = LinearGradient(
            -radius * 0.6f, -radius * 0.8f, radius * 0.7f, radius * 0.7f,
            intArrayOf(Color.parseColor("#C7BFB0"), Color.parseColor("#8F877A"), Color.parseColor("#4A443B")),
            floatArrayOf(0f, 0.45f, 1f),
            Shader.TileMode.CLAMP
        )
        canvas.drawPath(reusablePath, fillPaint)
        fillPaint.shader = null

        strokePaint.color = Color.parseColor("#363029")
        strokePaint.strokeWidth = 3f
        canvas.drawPath(reusablePath, strokePaint)

        // 3. Chiseled sunlit upper-left facet
        reusablePath.reset()
        reusablePath.moveTo(-radius * 0.78f, -radius * 0.32f)
        reusablePath.lineTo(-radius * 0.34f, -radius * 0.76f)
        reusablePath.lineTo(radius * 0.22f, -radius * 0.78f)
        reusablePath.lineTo(radius * 0.08f, -radius * 0.22f)
        reusablePath.lineTo(-radius * 0.48f, -radius * 0.05f)
        reusablePath.close()
        fillPaint.color = Color.argb(108, 236, 229, 214)
        canvas.drawPath(reusablePath, fillPaint)

        // 4. Shaded steep right/bottom rock face
        reusablePath.reset()
        reusablePath.moveTo(radius * 0.08f, -radius * 0.22f)
        reusablePath.lineTo(radius * 0.74f, -radius * 0.40f)
        reusablePath.lineTo(radius * 0.88f, radius * 0.12f)
        reusablePath.lineTo(radius * 0.58f, radius * 0.54f)
        reusablePath.lineTo(-radius * 0.16f, radius * 0.64f)
        reusablePath.lineTo(-radius * 0.18f, radius * 0.12f)
        reusablePath.close()
        fillPaint.color = Color.argb(110, 44, 39, 34)
        canvas.drawPath(reusablePath, fillPaint)

        // 5. Fissure cracks & quartz mineral flecks
        strokePaint.color = Color.argb(185, 40, 34, 28)
        strokePaint.strokeWidth = 2.6f
        canvas.drawLine(-radius * 0.35f, -radius * 0.20f, -radius * 0.02f, -radius * 0.04f, strokePaint)
        canvas.drawLine(-radius * 0.02f, -radius * 0.04f, radius * 0.36f, -radius * 0.28f, strokePaint)
        canvas.drawLine(-radius * 0.02f, -radius * 0.04f, radius * 0.14f, radius * 0.38f, strokePaint)

        for (s in 0 until 5) {
            val fx = (((seed + s * 17) % 11) - 5) * radius * 0.11f
            val fy = (((seed + s * 23) % 9) - 4) * radius * 0.11f
            fillPaint.color = if (s % 2 == 0) Color.argb(130, 255, 250, 240) else Color.argb(115, 35, 30, 26)
            canvas.drawCircle(fx, fy, 2.4f, fillPaint)
        }

        // 6. Velvety moss cushion on upper-left shoulder
        fillPaint.shader = RadialGradient(
            -radius * 0.38f, -radius * 0.40f, radius * 0.35f,
            Color.parseColor("#84CC5C"), Color.parseColor("#3D6E2E"), Shader.TileMode.CLAMP
        )
        canvas.drawCircle(-radius * 0.44f, -radius * 0.36f, radius * 0.24f, fillPaint)
        canvas.drawCircle(-radius * 0.22f, -radius * 0.48f, radius * 0.18f, fillPaint)
        canvas.drawCircle(-radius * 0.58f, -radius * 0.18f, radius * 0.15f, fillPaint)
        fillPaint.shader = null

        // 7. Companion river cobble at lower-right corner
        canvas.save()
        canvas.translate(radius * 0.64f, radius * 0.44f)
        canvas.rotate(-20f)
        reusableRect.set(-radius * 0.28f, -radius * 0.20f, radius * 0.28f, radius * 0.20f)
        fillPaint.color = Color.parseColor("#9C9486")
        canvas.drawOval(reusableRect, fillPaint)
        strokePaint.color = Color.parseColor("#363029")
        strokePaint.strokeWidth = 2f
        canvas.drawOval(reusableRect, strokePaint)
        canvas.restore()

        canvas.restore()
    }

    private fun drawThornyBramble(canvas: Canvas, radius: Float, hp: Int) {
        strokePaint.color = Color.parseColor("#3F2E18")
        strokePaint.strokeWidth = 8f
        reusableRect.set(-radius * 0.7f, -radius * 0.7f, radius * 0.7f, radius * 0.7f)
        canvas.drawArc(reusableRect, 0f, 320f, false, strokePaint)

        fillPaint.color = Color.parseColor("#451A03")
        canvas.drawCircle(0f, 0f, radius * 0.36f, fillPaint)
        canvas.drawText("$hp", 0f, 12f, textPaint)
    }

    private fun drawMorningDewdrop(canvas: Canvas, radius: Float, pulse: Float, t: Float) {
        canvas.save()

        // 1. Fresh Curved Emerald Leaf Cradle
        canvas.save()
        canvas.rotate(-20f)
        fillPaint.color = Color.argb(115, 10, 18, 8)
        canvas.drawOval(-radius * 0.90f + 3f, -radius * 0.60f + 6f, radius * 0.90f + 3f, radius * 0.60f + 6f, fillPaint)

        reusablePath.reset()
        reusablePath.moveTo(-radius * 0.95f, 0f)
        reusablePath.cubicTo(-radius * 0.42f, -radius * 0.78f, radius * 0.45f, -radius * 0.72f, radius * 0.96f, 0f)
        reusablePath.cubicTo(radius * 0.45f, radius * 0.72f, -radius * 0.42f, radius * 0.78f, -radius * 0.95f, 0f)
        reusablePath.close()

        fillPaint.shader = LinearGradient(
            -radius, -radius * 0.5f, radius, radius * 0.5f,
            intArrayOf(Color.parseColor("#14532D"), Color.parseColor("#22C55E"), Color.parseColor("#86EFAC")),
            floatArrayOf(0f, 0.5f, 1f),
            Shader.TileMode.CLAMP
        )
        canvas.drawPath(reusablePath, fillPaint)
        fillPaint.shader = null
        strokePaint.color = Color.parseColor("#0F3D1F")
        strokePaint.strokeWidth = 2.4f
        canvas.drawPath(reusablePath, strokePaint)

        strokePaint.color = Color.argb(145, 187, 247, 208)
        strokePaint.strokeWidth = 2f
        canvas.drawLine(-radius * 0.85f, 0f, radius * 0.85f, 0f, strokePaint)
        canvas.restore()

        // 2. Real Liquid Crystal Pointed Water Teardrop
        val wob = 1f + sin(t * 3.4f) * 0.03f + pulse * 0.02f
        val dr = radius * 0.66f

        canvas.save()
        canvas.scale(wob, 2f - wob * 0.98f)

        // Shadow under droplet
        fillPaint.color = Color.argb(122, 4, 34, 28)
        canvas.drawOval(-dr * 0.58f, dr * 0.03f, dr * 0.86f, dr * 0.87f, fillPaint)

        reusablePath.reset()
        reusablePath.moveTo(0f, -dr * 1.12f)
        reusablePath.cubicTo(dr * 0.56f, -dr * 0.42f, dr * 0.88f, dr * 0.16f, dr * 0.74f, dr * 0.54f)
        reusablePath.cubicTo(dr * 0.56f, dr * 0.98f, -dr * 0.56f, dr * 0.98f, -dr * 0.74f, dr * 0.54f)
        reusablePath.cubicTo(-dr * 0.88f, dr * 0.16f, -dr * 0.56f, -dr * 0.42f, 0f, -dr * 1.12f)
        reusablePath.close()

        fillPaint.shader = RadialGradient(
            dr * 0.15f, dr * 0.48f, dr * 1.05f,
            intArrayOf(
                Color.argb(242, 224, 248, 255),
                Color.argb(175, 103, 232, 249),
                Color.argb(200, 14, 165, 233),
                Color.argb(235, 7, 89, 133)
            ),
            floatArrayOf(0f, 0.45f, 0.82f, 1f),
            Shader.TileMode.CLAMP
        )
        canvas.drawPath(reusablePath, fillPaint)
        fillPaint.shader = null

        strokePaint.color = Color.argb(225, 224, 242, 254)
        strokePaint.strokeWidth = 2.6f
        canvas.drawPath(reusablePath, strokePaint)

        // Bright lower-right refracted sunlight caustic arc
        reusableRect.set(dr * 0.14f - dr * 0.44f, dr * 0.45f - dr * 0.44f, dr * 0.14f + dr * 0.44f, dr * 0.45f + dr * 0.44f)
        strokePaint.color = Color.argb(225, 255, 255, 255)
        strokePaint.strokeWidth = 4.2f
        canvas.drawArc(reusableRect, 10f, 125f, false, strokePaint)

        // Sharp upper-left specular reflection
        canvas.save()
        canvas.translate(-dr * 0.25f, -dr * 0.24f)
        canvas.rotate(-25f)
        fillPaint.color = Color.argb(245, 255, 255, 255)
        reusableRect.set(-dr * 0.15f, -dr * 0.26f, dr * 0.15f, dr * 0.26f)
        canvas.drawOval(reusableRect, fillPaint)
        canvas.restore()

        fillPaint.color = Color.WHITE
        canvas.drawCircle(-dr * 0.08f, -dr * 0.64f, dr * 0.09f, fillPaint)

        canvas.restore()
        canvas.restore()
    }

    private fun drawBumblebee(canvas: Canvas, radius: Float, t: Float) {
        canvas.save()
        canvas.translate(0f, sin(t * 8f) * 4f)

        // Wings
        fillPaint.color = Color.argb(190, 240, 249, 255)
        canvas.drawOval(-radius * 0.7f, -radius * 0.4f, 0f, radius * 0.2f, fillPaint)
        canvas.drawOval(0f, -radius * 0.4f, radius * 0.7f, radius * 0.2f, fillPaint)

        // Body
        fillPaint.color = Color.parseColor("#F59E0B")
        canvas.drawOval(-radius * 0.45f, -radius * 0.3f, radius * 0.45f, radius * 0.3f, fillPaint)

        // Stripes
        strokePaint.color = Color.parseColor("#1F2937")
        strokePaint.strokeWidth = 6f
        canvas.drawLine(-radius * 0.15f, -radius * 0.3f, -radius * 0.15f, radius * 0.3f, strokePaint)
        canvas.drawLine(radius * 0.15f, -radius * 0.3f, radius * 0.15f, radius * 0.3f, strokePaint)

        canvas.restore()
    }

    private fun drawFlyingBees(canvas: Canvas, cellSize: Float, t: Float) {
        val it = flyingBees.iterator()
        while (it.hasNext()) {
            val bee = it.next()
            bee.progress += bee.speed
            val u = bee.progress.coerceAtMost(1f)
            val lx = bee.startX + (bee.targetX - bee.startX) * u
            val ly = bee.startY + (bee.targetY - bee.startY) * u
            val arc = sin(u * PI).toFloat() * bee.curveOffset
            val bx = lx + arc * 0.5f
            val by = ly - kotlin.math.abs(arc)

            if (Math.random() < 0.55) {
                particles.add(
                    BotanicalParticle(
                        x = bx,
                        y = by,
                        vx = (Math.random().toFloat() - 0.5f) * 1.4f,
                        vy = (Math.random().toFloat() - 0.5f) * 1.4f,
                        radius = 3f,
                        color = Color.parseColor("#FDE047"),
                        maxLife = 20,
                        isPollen = true
                    )
                )
            }

            canvas.save()
            canvas.translate(bx, by)
            drawBumblebee(canvas, cellSize * 0.3f, t)
            canvas.restore()

            if (bee.progress >= 1f) {
                shockwaves.add(
                    NectarShockwave(
                        x = bee.targetX,
                        y = bee.targetY,
                        startRadius = cellSize * 0.15f,
                        maxRadius = cellSize * 0.72f,
                        color = Color.parseColor("#FEF08A"),
                        maxLife = 22
                    )
                )
                it.remove()
            }
        }
    }

    private fun drawShockwaves(canvas: Canvas) {
        val it = shockwaves.iterator()
        while (it.hasNext()) {
            val sw = it.next()
            sw.life++
            val u = sw.life.toFloat() / sw.maxLife
            val rad = sw.startRadius + (sw.maxRadius - sw.startRadius) * u
            strokePaint.color = sw.color
            strokePaint.alpha = ((1f - u) * 220).toInt().coerceIn(0, 255)
            strokePaint.strokeWidth = 5f * (1f - u)
            canvas.drawCircle(sw.x, sw.y, rad, strokePaint)
            if (sw.life >= sw.maxLife) it.remove()
        }
        strokePaint.alpha = 255
    }

    private fun drawParticles(canvas: Canvas) {
        val it = particles.iterator()
        while (it.hasNext()) {
            val p = it.next()
            p.life++
            p.x += p.vx
            p.y += p.vy
            p.vy += if (p.isPollen) 0.04f else 0.12f

            fillPaint.color = p.color
            fillPaint.alpha = ((1f - p.life.toFloat() / p.maxLife) * 255).toInt().coerceIn(0, 255)
            canvas.drawCircle(p.x, p.y, p.radius, fillPaint)

            if (p.life >= p.maxLife) it.remove()
        }
        fillPaint.alpha = 255
    }

    private fun drawFloatingBanners(canvas: Canvas) {
        val it = banners.iterator()
        while (it.hasNext()) {
            val b = it.next()
            b.life++
            b.y -= if (b.isJubilation) 0.9f else 1.4f
            val u = b.life.toFloat() / b.maxLife
            val alpha = if (u > 0.72f) ((1f - u) / 0.28f * 255f).toInt().coerceIn(0, 255) else 255

            if (b.isJubilation) {
                val pop = if (u < 0.16f) 0.65f + (u / 0.16f) * 0.45f else 1.1f
                canvas.save()
                canvas.translate(b.x, b.y)
                canvas.scale(pop, pop)
                textPaint.textSize = 64f
                textPaint.alpha = alpha
                strokePaint.color = Color.parseColor("#3B220B")
                strokePaint.strokeWidth = 10f
                strokePaint.style = Paint.Style.FILL_AND_STROKE
                strokePaint.textAlign = Paint.Align.CENTER
                strokePaint.textSize = 64f
                strokePaint.isFakeBoldText = true
                strokePaint.alpha = alpha
                canvas.drawText(b.text, 0f, 0f, strokePaint)
                strokePaint.style = Paint.Style.STROKE
                strokePaint.alpha = 255

                textPaint.color = b.color
                textPaint.alpha = alpha
                canvas.drawText(b.text, 0f, 0f, textPaint)
                canvas.restore()
            } else {
                textPaint.textSize = 34f
                textPaint.color = b.color
                textPaint.alpha = alpha
                canvas.drawText(b.text, b.x, b.y, textPaint)
            }

            if (b.life >= b.maxLife) it.remove()
        }
        textPaint.alpha = 255
        textPaint.textSize = 34f
        textPaint.color = Color.parseColor("#FEF08A")
    }
}
