package com.bloombound.board

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import com.bloombound.drawing.AppendStepResult
import com.bloombound.drawing.LoopValidator
import com.bloombound.drawing.PolygonGeometry
import com.bloombound.entities.Dewdrop
import com.bloombound.entities.Flower
import com.bloombound.entities.FlowerState
import com.bloombound.entities.FlowerVariety
import com.bloombound.entities.Obstacle
import com.bloombound.game.GameSession
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin

data class BoardMetrics(
    val width: Float,
    val height: Float,
    val boardLeft: Float,
    val boardTop: Float,
    val cellSize: Float
)

data class PollenParticle(
    var x: Float,
    var y: Float,
    var vx: Float,
    var vy: Float,
    var radius: Float,
    var color: Int,
    var life: Float,
    var maxLife: Float
)

data class FloatingBanner(
    val x: Float,
    val y: Float,
    val text: String,
    val color: Int,
    var life: Float = 0f,
    val maxLife: Float = 1.05f
)

data class FlashStroke(
    val points: List<GridPoint>,
    val isValid: Boolean,
    var progress: Float = 0f
)

class BoardRenderer {

    private val frameShadowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#243020")
        alpha = 32
    }
    private val frameFillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#EAE0CC")
        style = Paint.Style.FILL
    }
    private val frameStrokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#C7BA9D")
        style = Paint.Style.STROKE
        strokeWidth = 3f
    }
    private val soilEvenPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#E6DEC9")
    }
    private val soilOddPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#DDD3BA")
    }
    private val gridLinePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.argb(56, 112, 98, 72)
        strokeWidth = 2.2f
    }
    private val meadowFillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.argb(54, 104, 174, 92)
        style = Paint.Style.FILL
    }
    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }
    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        typeface = Typeface.DEFAULT_BOLD
    }
    private val bannerStrokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        typeface = Typeface.DEFAULT_BOLD
        style = Paint.Style.STROKE
        strokeWidth = 6f
        color = Color.argb(240, 250, 246, 238)
    }
    private val dashPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        color = Color.argb(105, 58, 145, 80)
        strokeWidth = 5f
        pathEffect = DashPathEffect(floatArrayOf(10f, 10f), 0f)
    }
    private val reusableRect = RectF()
    private val reusablePath = Path()
    private val vineMainPath = Path()
    private val vineBraidPath = Path()
    private val vineShadowPath = Path()

    fun computeMetrics(viewWidth: Int, viewHeight: Int, cols: Int, rows: Int): BoardMetrics {
        val size = min(viewWidth, viewHeight).toFloat().coerceAtLeast(200f)
        val padding = (size * 0.065f).coerceAtLeast(24f)
        val usable = size - padding * 2f
        val cellSize = usable / maxOf(cols, rows)
        val boardW = cellSize * cols
        val boardH = cellSize * rows
        return BoardMetrics(
            width = viewWidth.toFloat(),
            height = viewHeight.toFloat(),
            boardLeft = (viewWidth - boardW) / 2f,
            boardTop = (viewHeight - boardH) / 2f,
            cellSize = cellSize
        )
    }

    fun render(
        canvas: Canvas,
        metrics: BoardMetrics,
        session: GameSession,
        activePoints: List<GridPoint>,
        pointerX: Float?,
        pointerY: Float?,
        bloomProgressMap: Map<String, Float>,
        particles: List<PollenParticle>,
        banners: List<FloatingBanner>,
        flash: FlashStroke?
    ) {
        val cols = session.board.cols
        val rows = session.board.rows
        val boardW = metrics.cellSize * cols
        val boardH = metrics.cellSize * rows

        // 1. Conservatory Limestone & Oak Planter Tray
        val framePad = (metrics.cellSize * 0.19f).coerceAtLeast(16f)
        val fx = metrics.boardLeft - framePad
        val fy = metrics.boardTop - framePad
        val fw = boardW + framePad * 2f
        val fh = boardH + framePad * 2f

        reusableRect.set(fx, fy + 10f, fx + fw, fy + fh + 10f)
        canvas.drawRoundRect(reusableRect, 32f, 32f, frameShadowPaint)

        reusableRect.set(fx, fy, fx + fw, fy + fh)
        fillPaint.shader = LinearGradient(
            fx, fy, fx + fw, fy + fh,
            intArrayOf(
                Color.parseColor("#F5EFE2"),
                Color.parseColor("#EAE0CA"),
                Color.parseColor("#DCD0B6")
            ),
            floatArrayOf(0f, 0.5f, 1f),
            Shader.TileMode.CLAMP
        )
        canvas.drawRoundRect(reusableRect, 32f, 32f, fillPaint)
        fillPaint.shader = null
        canvas.drawRoundRect(reusableRect, 32f, 32f, frameStrokePaint)

        // Top-left rim highlight
        strokePaint.strokeWidth = 2f
        strokePaint.color = Color.argb(215, 255, 253, 246)
        reusableRect.set(fx + 2f, fy + 2f, fx + fw - 2f, fy + fh - 2f)
        canvas.drawRoundRect(reusableRect, 30f, 30f, strokePaint)

        // Brass corner rivets
        val rivetInset = (framePad * 0.42f).coerceAtLeast(10f)
        val rivets = floatArrayOf(
            fx + rivetInset, fy + rivetInset,
            fx + fw - rivetInset, fy + rivetInset,
            fx + rivetInset, fy + fh - rivetInset,
            fx + fw - rivetInset, fy + fh - rivetInset
        )
        for (idx in 0 until 8 step 2) {
            val rx = rivets[idx]
            val ry = rivets[idx + 1]
            fillPaint.color = Color.argb(108, 138, 122, 92)
            canvas.drawCircle(rx, ry, 4.2f, fillPaint)
            fillPaint.color = Color.argb(185, 255, 250, 236)
            canvas.drawCircle(rx - 1.1f, ry - 1.1f, 1.6f, fillPaint)
        }

        // 2. Clean, artifact-free matte botanical garden loam cells
        canvas.save()
        reusablePath.reset()
        reusableRect.set(
            metrics.boardLeft,
            metrics.boardTop,
            metrics.boardLeft + boardW,
            metrics.boardTop + boardH
        )
        reusablePath.addRoundRect(reusableRect, 18f, 18f, Path.Direction.CW)
        canvas.clipPath(reusablePath)

        canvas.drawRect(
            metrics.boardLeft,
            metrics.boardTop,
            metrics.boardLeft + boardW,
            metrics.boardTop + boardH,
            soilEvenPaint
        )

        for (r in 0 until rows) {
            for (c in 0 until cols) {
                if ((c + r) % 2 == 1) {
                    val cx = metrics.boardLeft + c * metrics.cellSize
                    val cy = metrics.boardTop + r * metrics.cellSize
                    canvas.drawRect(cx, cy, cx + metrics.cellSize, cy + metrics.cellSize, soilOddPaint)
                }
            }
        }

        for (c in 1 until cols) {
            val x = metrics.boardLeft + c * metrics.cellSize
            canvas.drawLine(x, metrics.boardTop, x, metrics.boardTop + boardH, gridLinePaint)
        }
        for (r in 1 until rows) {
            val y = metrics.boardTop + r * metrics.cellSize
            canvas.drawLine(metrics.boardLeft, y, metrics.boardLeft + boardW, y, gridLinePaint)
        }

        val enclosedCellSet = HashSet<String>()
        for (loop in session.completedLoops) {
            for (ec in loop.enclosedCells) {
                enclosedCellSet.add(ec.key())
            }
            if (loop.points.size >= 4) {
                reusablePath.reset()
                loop.points.forEachIndexed { idx, pt ->
                    val px = metrics.boardLeft + pt.x * metrics.cellSize
                    val py = metrics.boardTop + pt.y * metrics.cellSize
                    if (idx == 0) reusablePath.moveTo(px, py) else reusablePath.lineTo(px, py)
                }
                reusablePath.close()
                canvas.drawPath(reusablePath, meadowFillPaint)
                strokePaint.strokeWidth = 2.4f
                strokePaint.color = Color.argb(62, 54, 130, 68)
                canvas.drawPath(reusablePath, strokePaint)
            }
        }

        // Blooming meadow wildflowers inside completed loops (and full-board bloom on Victory!)
        val obstacleKeySet = session.board.obstacles.map { it.coord.key() }.toSet()
        val centerOccupiedSet = HashSet<String>()
        for (fl in session.board.flowers) {
            for (dc in 0 until fl.spanCols) {
                for (dr in 0 until fl.spanRows) {
                    centerOccupiedSet.add("${fl.coord.col + dc},${fl.coord.row + dr}")
                }
            }
        }
        for (dew in session.board.dewdrops) {
            if (!dew.collected) centerOccupiedSet.add(dew.coord.key())
        }

        val isVictory = session.status == GameSession.SessionOutcome.VICTORY
        for (r in 0 until rows) {
            for (c in 0 until cols) {
                val key = "$c,$r"
                if (obstacleKeySet.contains(key)) continue
                val inClosedLoop = enclosedCellSet.contains(key)
                if (!inClosedLoop && !isVictory) continue
                drawMeadowWildflowers(
                    canvas = canvas,
                    col = c,
                    row = r,
                    m = metrics,
                    levelId = session.level.id,
                    hasCenterEntity = centerOccupiedSet.contains(key),
                    fullVictoryBurst = isVictory && !inClosedLoop
                )
            }
        }

        // Perimeter-only recessed inner lip shadow (keeps interior tiles velvety matte)
        fillPaint.shader = LinearGradient(
            0f, metrics.boardTop, 0f, metrics.boardTop + 14f,
            Color.argb(42, 68, 56, 36),
            Color.argb(0, 68, 56, 36),
            Shader.TileMode.CLAMP
        )
        canvas.drawRect(metrics.boardLeft, metrics.boardTop, metrics.boardLeft + boardW, metrics.boardTop + 14f, fillPaint)

        fillPaint.shader = LinearGradient(
            metrics.boardLeft, 0f, metrics.boardLeft + 12f, 0f,
            Color.argb(32, 68, 56, 36),
            Color.argb(0, 68, 56, 36),
            Shader.TileMode.CLAMP
        )
        canvas.drawRect(metrics.boardLeft, metrics.boardTop, metrics.boardLeft + 12f, metrics.boardTop + boardH, fillPaint)
        fillPaint.shader = null

        strokePaint.strokeWidth = 2.5f
        strokePaint.color = Color.argb(56, 82, 68, 44)
        reusableRect.set(metrics.boardLeft + 1f, metrics.boardTop + 1f, metrics.boardLeft + boardW - 1f, metrics.boardTop + boardH - 1f)
        canvas.drawRoundRect(reusableRect, 18f, 18f, strokePaint)

        canvas.restore()

        // 3. Rocks
        for (obs in session.board.obstacles) {
            drawRock(canvas, obs, metrics)
        }

        // 4. Dewdrops
        for (dew in session.board.dewdrops) {
            if (!dew.collected) {
                drawDewdrop(canvas, dew, metrics)
            }
        }

        // 5. Flowers (1x1 & 2x2 Giant Blossoms) + Harmony Badges
        for (flower in session.board.flowers) {
            val p = when (flower.state) {
                FlowerState.BUD -> 0f
                FlowerState.BLOOMED -> 1f
                FlowerState.BLOOMING -> bloomProgressMap[flower.coord.key()] ?: 0f
            }
            if (flower.isGiant) {
                drawGiantFlower(canvas, flower, p, metrics)
            } else {
                drawFlower(canvas, flower, p, metrics)
            }
        }

        // 6. Tactile Brass/Stone Trellis Intersection Pegs
        val lastActive = activePoints.lastOrNull()
        val startActive = activePoints.firstOrNull()
        for (gy in 0..rows) {
            for (gx in 0..cols) {
                val px = metrics.boardLeft + gx * metrics.cellSize
                val py = metrics.boardTop + gy * metrics.cellSize
                val pt = GridPoint(gx, gy)
                val isStart = startActive == pt
                val isValidNext = lastActive != null &&
                    PolygonGeometry.isOrthogonallyAdjacent(lastActive, pt) &&
                    LoopValidator.checkAppendPoint(activePoints, pt, cols, rows).let {
                        it == AppendStepResult.ADDED || it == AppendStepResult.CLOSED_LOOP
                    }

                fillPaint.shader = null
                if (isStart) {
                    val ringR = if (activePoints.size >= 4) 22f else 17f
                    fillPaint.shader = RadialGradient(
                        px, py, ringR,
                        Color.argb(110, 54, 152, 82),
                        Color.argb(0, 54, 152, 82),
                        Shader.TileMode.CLAMP
                    )
                    canvas.drawCircle(px, py, ringR, fillPaint)
                    fillPaint.shader = null
                    if (activePoints.size >= 4) {
                        strokePaint.strokeWidth = 2.6f
                        strokePaint.color = Color.argb(185, 44, 132, 70)
                        canvas.drawCircle(px, py, 14f, strokePaint)
                    }
                } else if (isValidNext) {
                    fillPaint.color = Color.argb(62, 58, 150, 82)
                    canvas.drawCircle(px, py, 12.5f, fillPaint)
                }

                // Socket shadow
                fillPaint.color = Color.argb(56, 66, 56, 36)
                canvas.drawCircle(px + 1f, py + 1.6f, if (isStart) 8.4f else 5.2f, fillPaint)

                // Peg body
                fillPaint.color = when {
                    isStart -> Color.parseColor("#246B39")
                    isValidNext -> Color.parseColor("#4D9B61")
                    else -> Color.parseColor("#9D937A")
                }
                canvas.drawCircle(px, py, if (isStart) 8f else 4.9f, fillPaint)

                // Specular glint
                fillPaint.color = if (isStart) Color.argb(190, 218, 252, 224) else Color.argb(165, 255, 250, 236)
                canvas.drawCircle(px - 1.6f, py - 1.6f, if (isStart) 2.6f else 1.7f, fillPaint)
            }
        }

        // 7. Completed organic botanical vines
        session.completedLoops.forEachIndexed { idx, loop ->
            drawBotanicalVine(canvas, loop.points, metrics, isActive = false, overBudget = false, seedOffset = idx, null, null)
        }

        // 8. Active growing vine
        if (activePoints.isNotEmpty()) {
            val overBudget = !session.level.isZen && (activePoints.size - 1) > session.remainingVine
            drawBotanicalVine(
                canvas,
                activePoints,
                metrics,
                isActive = true,
                overBudget = overBudget,
                seedOffset = session.completedLoops.size,
                pointerX = pointerX,
                pointerY = pointerY
            )
        }

        // 9. Flash overlay
        if (flash != null) {
            val alpha = ((1f - flash.progress) * 180).toInt().coerceIn(0, 255)
            strokePaint.strokeWidth = if (flash.isValid) 15f else 11f
            strokePaint.color = if (flash.isValid) {
                Color.argb(alpha, 110, 212, 130)
            } else {
                Color.argb(alpha, 214, 92, 78)
            }
            reusablePath.reset()
            flash.points.forEachIndexed { idx, pt ->
                val px = metrics.boardLeft + pt.x * metrics.cellSize
                val py = metrics.boardTop + pt.y * metrics.cellSize
                if (idx == 0) reusablePath.moveTo(px, py) else reusablePath.lineTo(px, py)
            }
            canvas.drawPath(reusablePath, strokePaint)
        }

        // 10. Particles
        fillPaint.shader = null
        for (p in particles) {
            val alpha = ((1f - p.life / p.maxLife) * 255f).toInt().coerceIn(0, 255)
            fillPaint.color = Color.argb(
                alpha,
                Color.red(p.color),
                Color.green(p.color),
                Color.blue(p.color)
            )
            canvas.drawCircle(p.x, p.y, p.radius, fillPaint)
        }

        // 11. Floating "+N Vine" banners
        for (b in banners) {
            val t = (b.life / b.maxLife).coerceIn(0f, 1f)
            val yOffset = -t * 44f
            val alpha = ((1f - t.pow(1.6f)) * 255f).toInt().coerceIn(0, 255)
            bannerStrokePaint.textSize = (metrics.cellSize * 0.22f).coerceAtLeast(22f)
            bannerStrokePaint.alpha = alpha
            textPaint.textSize = bannerStrokePaint.textSize
            textPaint.color = Color.argb(alpha, Color.red(b.color), Color.green(b.color), Color.blue(b.color))
            canvas.drawText(b.text, b.x, b.y + yOffset, bannerStrokePaint)
            canvas.drawText(b.text, b.x, b.y + yOffset, textPaint)
        }
    }

    private fun drawRock(canvas: Canvas, obs: Obstacle, m: BoardMetrics) {
        val cx = m.boardLeft + (obs.coord.col + 0.5f) * m.cellSize
        val cy = m.boardTop + (obs.coord.row + 0.5f) * m.cellSize
        val r = m.cellSize * 0.34f

        fillPaint.shader = null
        fillPaint.color = Color.argb(50, 46, 44, 38)
        reusableRect.set(cx - r * 0.9f, cy + r * 0.25f, cx + r * 0.95f, cy + r * 0.85f)
        canvas.drawOval(reusableRect, fillPaint)

        reusablePath.reset()
        reusablePath.moveTo(cx - r * 0.85f, cy + r * 0.35f)
        reusablePath.quadTo(cx - r * 0.92f, cy - r * 0.45f, cx - r * 0.2f, cy - r * 0.72f)
        reusablePath.quadTo(cx + r * 0.65f, cy - r * 0.78f, cx + r * 0.88f, cy - r * 0.05f)
        reusablePath.quadTo(cx + r * 0.92f, cy + r * 0.55f, cx + r * 0.2f, cy + r * 0.62f)
        reusablePath.quadTo(cx - r * 0.55f, cy + r * 0.64f, cx - r * 0.85f, cy + r * 0.35f)
        reusablePath.close()

        fillPaint.shader = LinearGradient(
            cx - r, cy - r, cx + r, cy + r,
            intArrayOf(Color.parseColor("#9E9C93"), Color.parseColor("#7F7D75"), Color.parseColor("#64625B")),
            floatArrayOf(0f, 0.55f, 1f),
            Shader.TileMode.CLAMP
        )
        canvas.drawPath(reusablePath, fillPaint)
        fillPaint.shader = null

        // Matte chiseled upper stone facet + mineral flecks
        fillPaint.color = Color.argb(52, 244, 239, 226)
        reusableRect.set(cx - r * 0.56f, cy - r * 0.48f, cx + r * 0.22f, cy - r * 0.08f)
        canvas.drawOval(reusableRect, fillPaint)

        fillPaint.color = Color.argb(72, 64, 60, 54)
        canvas.drawCircle(cx - r * 0.34f, cy + r * 0.18f, 2.2f, fillPaint)
        canvas.drawCircle(cx + r * 0.12f, cy + r * 0.32f, 1.9f, fillPaint)

        // Dual-tone botanical moss cushion
        fillPaint.color = Color.parseColor("#4E7840")
        canvas.drawCircle(cx + r * 0.34f, cy - r * 0.35f, r * 0.19f, fillPaint)
        canvas.drawCircle(cx + r * 0.51f, cy - r * 0.22f, r * 0.13f, fillPaint)

        fillPaint.color = Color.parseColor("#77A65C")
        canvas.drawCircle(cx + r * 0.31f, cy - r * 0.38f, r * 0.10f, fillPaint)
        canvas.drawCircle(cx + r * 0.48f, cy - r * 0.25f, r * 0.07f, fillPaint)
    }

    private fun drawDewdrop(canvas: Canvas, dew: Dewdrop, m: BoardMetrics) {
        val cx = m.boardLeft + (dew.coord.col + 0.5f) * m.cellSize
        val cy = m.boardTop + (dew.coord.row + 0.5f) * m.cellSize
        val r = m.cellSize * 0.27f

        fillPaint.shader = RadialGradient(
            cx, cy, r * 1.55f,
            Color.argb(82, 92, 198, 232),
            Color.argb(0, 92, 198, 232),
            Shader.TileMode.CLAMP
        )
        canvas.drawCircle(cx, cy, r * 1.55f, fillPaint)
        fillPaint.shader = null

        // Contact shadow + cupped leaf pad
        fillPaint.color = Color.argb(52, 36, 54, 34)
        reusableRect.set(cx - r * 0.96f, cy + r * 0.26f, cx + r * 0.96f, cy + r * 0.98f)
        canvas.drawOval(reusableRect, fillPaint)

        fillPaint.shader = LinearGradient(
            cx - r, cy + r * 0.2f, cx + r, cy + r * 0.8f,
            Color.parseColor("#6FB36A"),
            Color.parseColor("#448248"),
            Shader.TileMode.CLAMP
        )
        reusableRect.set(cx - r * 0.96f, cy + r * 0.14f, cx + r * 0.96f, cy + r * 0.9f)
        canvas.drawOval(reusableRect, fillPaint)
        fillPaint.shader = null

        reusablePath.reset()
        reusablePath.moveTo(cx, cy - r * 1.04f)
        reusablePath.cubicTo(cx + r * 0.96f, cy - r * 0.15f, cx + r * 0.9f, cy + r * 0.65f, cx, cy + r * 0.65f)
        reusablePath.cubicTo(cx - r * 0.9f, cy + r * 0.65f, cx - r * 0.96f, cy - r * 0.15f, cx, cy - r * 1.04f)
        reusablePath.close()

        fillPaint.shader = LinearGradient(
            cx - r * 0.5f, cy - r, cx + r * 0.5f, cy + r,
            intArrayOf(Color.parseColor("#BCEFFF"), Color.parseColor("#41B4DA"), Color.parseColor("#1E7294")),
            floatArrayOf(0f, 0.5f, 1f),
            Shader.TileMode.CLAMP
        )
        canvas.drawPath(reusablePath, fillPaint)
        fillPaint.shader = null

        // Inner caustic crescent & crisp specular catchlight
        fillPaint.color = Color.argb(115, 198, 246, 255)
        reusableRect.set(cx - r * 0.25f, cy + r * 0.18f, cx + r * 0.5f, cy + r * 0.46f)
        canvas.drawOval(reusableRect, fillPaint)

        fillPaint.color = Color.argb(225, 255, 255, 255)
        reusableRect.set(cx - r * 0.4f, cy - r * 0.42f, cx - r * 0.08f, cy + r * 0.14f)
        canvas.drawOval(reusableRect, fillPaint)

        val pillY = cy + r * 0.86f
        val pillW = (m.cellSize * 0.42f).coerceAtLeast(38f)
        val pillH = (m.cellSize * 0.24f).coerceAtLeast(22f)
        fillPaint.color = Color.argb(46, 22, 68, 86)
        reusableRect.set(cx - pillW / 2f, pillY - pillH / 2f + 3f, cx + pillW / 2f, pillY + pillH / 2f + 3f)
        canvas.drawRoundRect(reusableRect, pillH / 2f, pillH / 2f, fillPaint)

        reusableRect.set(cx - pillW / 2f, pillY - pillH / 2f, cx + pillW / 2f, pillY + pillH / 2f)
        fillPaint.color = Color.parseColor("#FCF9F2")
        canvas.drawRoundRect(reusableRect, pillH / 2f, pillH / 2f, fillPaint)

        strokePaint.strokeWidth = 2.2f
        strokePaint.color = Color.parseColor("#2B7D9E")
        canvas.drawRoundRect(reusableRect, pillH / 2f, pillH / 2f, strokePaint)

        textPaint.textSize = (m.cellSize * 0.17f).coerceAtLeast(16f)
        textPaint.color = Color.parseColor("#155670")
        canvas.drawText("+${dew.vineBonus}", cx, pillY + textPaint.textSize * 0.34f, textPaint)
    }

    private val meadowMiniColors = intArrayOf(
        Color.parseColor("#E8738E"),
        Color.parseColor("#F2B93B"),
        Color.parseColor("#9C7CD8"),
        Color.parseColor("#EC6E5B"),
        Color.parseColor("#5C9BE6"),
        Color.parseColor("#FAF7EE")
    )

    private fun drawMeadowWildflowers(
        canvas: Canvas,
        col: Int,
        row: Int,
        m: BoardMetrics,
        levelId: Int,
        hasCenterEntity: Boolean,
        fullVictoryBurst: Boolean
    ) {
        val x0 = m.boardLeft + col * m.cellSize
        val y0 = m.boardTop + row * m.cellSize
        val seed = ((col + 1) * 31 + (row + 1) * 17 + levelId * 7) % 100

        val spots = if (hasCenterEntity) {
            arrayOf(0.2f to 0.22f, 0.8f to 0.2f, 0.2f to 0.82f)
        } else {
            arrayOf(0.24f to 0.26f, 0.74f to 0.24f, 0.5f to 0.54f, 0.28f to 0.76f, 0.76f to 0.74f)
        }
        val count = when {
            fullVictoryBurst -> spots.size
            hasCenterEntity -> 2
            else -> 4
        }

        fillPaint.shader = null
        for (i in 0 until count) {
            val (ox, oy) = spots[(i + seed) % spots.size]
            val px = x0 + ox * m.cellSize
            val py = y0 + oy * m.cellSize
            val r = m.cellSize * if (hasCenterEntity) 0.055f else 0.072f
            val color = meadowMiniColors[(seed + i * 3) % meadowMiniColors.size]

            fillPaint.color = Color.argb(184, 72, 146, 76)
            canvas.save()
            canvas.rotate(-28f, px - r * 0.85f, py + r * 0.35f)
            reusableRect.set(px - r * 1.5f, py, px - r * 0.2f, py + r * 0.7f)
            canvas.drawOval(reusableRect, fillPaint)
            canvas.restore()

            canvas.save()
            canvas.rotate(28f, px + r * 0.85f, py + r * 0.35f)
            reusableRect.set(px + r * 0.2f, py, px + r * 1.5f, py + r * 0.7f)
            canvas.drawOval(reusableRect, fillPaint)
            canvas.restore()

            fillPaint.color = color
            for (p in 0 until 4) {
                val a = p * PI / 2.0 + (i % 2) * 0.35
                canvas.drawCircle(
                    px + cos(a).toFloat() * r * 0.55f,
                    py + sin(a).toFloat() * r * 0.55f,
                    r * 0.45f,
                    fillPaint
                )
            }

            fillPaint.color = Color.parseColor("#F8DC64")
            canvas.drawCircle(px, py, r * 0.36f, fillPaint)
        }
    }

    private fun drawGiantFlower(canvas: Canvas, flower: Flower, progress: Float, m: BoardMetrics) {
        val cx = m.boardLeft + (flower.coord.col + flower.spanCols * 0.5f) * m.cellSize
        val cy = m.boardTop + (flower.coord.row + flower.spanRows * 0.5f) * m.cellSize
        val maxR = m.cellSize * 0.72f

        // Dashed ring marking the 2x2 footprint cleanly
        strokePaint.strokeWidth = 3f
        strokePaint.color = if (progress > 0.3f) Color.argb(92, 62, 134, 68) else Color.argb(82, 116, 134, 92)
        strokePaint.pathEffect = DashPathEffect(floatArrayOf(10f, 8f), 0f)
        canvas.drawCircle(cx, cy, m.cellSize * 0.82f, strokePaint)
        strokePaint.pathEffect = null

        fillPaint.shader = null
        fillPaint.color = Color.argb(46, 38, 50, 30)
        reusableRect.set(cx - maxR * 0.78f, cy + maxR * 0.26f, cx + maxR * 0.78f, cy + maxR * 0.90f)
        canvas.drawOval(reusableRect, fillPaint)

        // Four broad lush basal leaves
        fillPaint.color = if (progress > 0.3f) Color.parseColor("#46884A") else Color.parseColor("#5C9356")
        for (deg in floatArrayOf(-137f, -40f, 40f, 137f)) {
            canvas.save()
            canvas.translate(cx, cy)
            canvas.rotate(deg)
            reusableRect.set(maxR * 0.22f, -maxR * 0.2f, maxR * 1.02f, maxR * 0.2f)
            canvas.drawOval(reusableRect, fillPaint)
            canvas.restore()
        }

        if (progress <= 0.02f) {
            val budR = maxR * 0.56f
            fillPaint.shader = LinearGradient(
                cx - budR * 0.4f, cy - budR, cx + budR * 0.4f, cy + budR * 0.5f,
                mixWithWhite(flower.petalColor, 0.36f),
                flower.petalColor,
                Shader.TileMode.CLAMP
            )
            reusablePath.reset()
            reusablePath.moveTo(cx, cy - budR * 0.96f)
            reusablePath.quadTo(cx + budR * 0.95f, cy - budR * 0.12f, cx, cy + budR * 0.54f)
            reusablePath.quadTo(cx - budR * 0.95f, cy - budR * 0.12f, cx, cy - budR * 0.96f)
            canvas.drawPath(reusablePath, fillPaint)
            fillPaint.shader = null

            strokePaint.strokeWidth = 2.6f
            strokePaint.color = mixWithWhite(flower.petalColor, -0.2f)
            reusablePath.reset()
            reusablePath.moveTo(cx, cy - budR * 0.88f)
            reusablePath.quadTo(cx + budR * 0.25f, cy - budR * 0.2f, cx, cy + budR * 0.3f)
            canvas.drawPath(reusablePath, strokePaint)

            fillPaint.color = Color.parseColor("#3E733E")
            reusablePath.reset()
            reusablePath.moveTo(cx - budR * 0.75f, cy - budR * 0.02f)
            reusablePath.quadTo(cx, cy + budR * 0.78f, cx + budR * 0.75f, cy - budR * 0.02f)
            reusablePath.quadTo(cx, cy + budR * 0.36f, cx - budR * 0.75f, cy - budR * 0.02f)
            canvas.drawPath(reusablePath, fillPaint)
        } else {
            val glowAlpha = if (progress < 1f) {
                ((0.38f * sin(progress * PI).toFloat() + 0.14f) * 255).toInt()
            } else 40
            fillPaint.shader = RadialGradient(
                cx, cy, maxR * 1.24f,
                Color.argb(glowAlpha.coerceIn(0, 255), 255, 240, 176),
                Color.argb(0, 255, 240, 176),
                Shader.TileMode.CLAMP
            )
            canvas.drawCircle(cx, cy, maxR * 1.24f, fillPaint)
            fillPaint.shader = null

            val scale = 0.56f + 0.44f * easeOutBack(progress)
            canvas.save()
            canvas.translate(cx, cy)
            canvas.scale(scale, scale)

            val outerCount = if (flower.variety == FlowerVariety.SUNFLOWER) 12 else 10
            val spread = 0.25f + 0.75f * progress
            val outerStep = 360f / outerCount
            val pLen = maxR * (0.56f + 0.38f * spread)
            val pWid = maxR * if (flower.variety == FlowerVariety.SUNFLOWER) 0.22f else 0.31f
            val tipColor = mixWithWhite(flower.petalColor, 0.24f)

            for (i in 0 until outerCount) {
                canvas.save()
                canvas.rotate(i * outerStep)
                fillPaint.shader = LinearGradient(
                    0f, -pLen * 1.08f, 0f, 0f,
                    tipColor,
                    flower.petalColor,
                    Shader.TileMode.CLAMP
                )
                reusableRect.set(-pWid, -pLen * 1.08f, pWid, -pLen * 0.04f)
                canvas.drawOval(reusableRect, fillPaint)
                fillPaint.shader = null
                canvas.restore()
            }

            val innerCount = 8
            val innerStep = 360f / innerCount
            val inLen = maxR * (0.38f + 0.28f * spread)
            val inWid = maxR * 0.24f
            fillPaint.color = mixWithWhite(flower.petalColor, 0.34f)
            for (i in 0 until innerCount) {
                canvas.save()
                canvas.rotate(i * innerStep + innerStep * 0.5f)
                reusableRect.set(-inWid, -inLen, inWid, -inLen * 0.04f)
                canvas.drawOval(reusableRect, fillPaint)
                canvas.restore()
            }

            fillPaint.color = flower.centerColor
            canvas.drawCircle(0f, 0f, maxR * 0.28f, fillPaint)

            fillPaint.color = Color.argb(198, 255, 240, 175)
            for (s in 0 until 10) {
                val sa = s * PI / 5.0
                canvas.drawCircle(
                    cos(sa).toFloat() * maxR * 0.19f,
                    sin(sa).toFloat() * maxR * 0.19f,
                    maxR * 0.036f,
                    fillPaint
                )
            }
            canvas.restore()
        }

        val req = flower.requiredGroupSize
        if (req != null) {
            val badgeR = (m.cellSize * 0.19f).coerceAtLeast(15f)
            val bx = cx + maxR * 0.56f
            val by = cy + maxR * 0.52f
            val isOne = req == 1

            fillPaint.color = Color.argb(66, 30, 44, 28)
            canvas.drawCircle(bx, by + 2.5f, badgeR, fillPaint)

            fillPaint.color = if (progress > 0.5f) Color.parseColor("#E9F5E5") else Color.parseColor("#FCF8EE")
            canvas.drawCircle(bx, by, badgeR, fillPaint)

            strokePaint.strokeWidth = 2.6f
            strokePaint.color = if (isOne) Color.parseColor("#B76838") else Color.parseColor("#3C6E47")
            canvas.drawCircle(bx, by, badgeR, strokePaint)

            textPaint.textSize = (badgeR * 1.25f).coerceAtLeast(15f)
            textPaint.color = if (isOne) Color.parseColor("#8F461B") else Color.parseColor("#1E3F28")
            canvas.drawText(req.toString(), bx, by + textPaint.textSize * 0.35f, textPaint)
        }
    }

    private fun easeOutBack(t: Float): Float {
        val c1 = 1.70158f
        val c3 = c1 + 1f
        return 1f + c3 * (t - 1f).pow(3) + c1 * (t - 1f).pow(2)
    }

    private fun drawFlower(canvas: Canvas, flower: Flower, progress: Float, m: BoardMetrics) {
        val cx = m.boardLeft + (flower.coord.col + 0.5f) * m.cellSize
        val cy = m.boardTop + (flower.coord.row + 0.5f) * m.cellSize
        val maxR = m.cellSize * 0.33f

        fillPaint.shader = null
        fillPaint.color = Color.argb(46, 38, 50, 30)
        reusableRect.set(cx - maxR * 0.74f, cy + maxR * 0.37f, cx + maxR * 0.74f, cy + maxR * 0.94f)
        canvas.drawOval(reusableRect, fillPaint)

        fillPaint.color = if (progress > 0.3f) Color.parseColor("#4B8B4E") else Color.parseColor("#61965B")
        canvas.save()
        canvas.rotate(-25f, cx - maxR * 0.44f, cy + maxR * 0.28f)
        reusableRect.set(cx - maxR * 0.8f, cy + maxR * 0.1f, cx - maxR * 0.08f, cy + maxR * 0.46f)
        canvas.drawOval(reusableRect, fillPaint)
        canvas.restore()

        canvas.save()
        canvas.rotate(25f, cx + maxR * 0.44f, cy + maxR * 0.28f)
        reusableRect.set(cx + maxR * 0.08f, cy + maxR * 0.1f, cx + maxR * 0.8f, cy + maxR * 0.46f)
        canvas.drawOval(reusableRect, fillPaint)
        canvas.restore()

        if (progress <= 0.02f) {
            val budR = maxR * 0.52f
            strokePaint.color = Color.parseColor("#4B7D46")
            strokePaint.strokeWidth = (m.cellSize * 0.045f).coerceAtLeast(3.5f)
            canvas.drawLine(cx, cy + maxR * 0.45f, cx, cy + budR * 0.2f, strokePaint)

            fillPaint.shader = LinearGradient(
                cx - budR * 0.3f, cy - budR, cx + budR * 0.3f, cy + budR * 0.4f,
                mixWithWhite(flower.petalColor, 0.34f),
                flower.petalColor,
                Shader.TileMode.CLAMP
            )
            reusablePath.reset()
            reusablePath.moveTo(cx, cy - budR * 1.05f)
            reusablePath.quadTo(cx + budR * 0.9f, cy - budR * 0.15f, cx, cy + budR * 0.45f)
            reusablePath.quadTo(cx - budR * 0.9f, cy - budR * 0.15f, cx, cy - budR * 1.05f)
            canvas.drawPath(reusablePath, fillPaint)
            fillPaint.shader = null

            strokePaint.strokeWidth = 1.8f
            strokePaint.color = mixWithWhite(flower.petalColor, -0.18f)
            reusablePath.reset()
            reusablePath.moveTo(cx, cy - budR * 0.92f)
            reusablePath.quadTo(cx + budR * 0.14f, cy - budR * 0.25f, cx, cy + budR * 0.18f)
            canvas.drawPath(reusablePath, strokePaint)

            fillPaint.color = Color.parseColor("#457944")
            reusablePath.reset()
            reusablePath.moveTo(cx - budR * 0.68f, cy - budR * 0.05f)
            reusablePath.quadTo(cx, cy + budR * 0.72f, cx + budR * 0.68f, cy - budR * 0.05f)
            reusablePath.quadTo(cx, cy + budR * 0.34f, cx - budR * 0.68f, cy - budR * 0.05f)
            canvas.drawPath(reusablePath, fillPaint)
        } else {
            val glowAlpha = if (progress < 1f) {
                ((0.34f * sin(progress * PI).toFloat() + 0.12f) * 255).toInt()
            } else 36
            fillPaint.shader = RadialGradient(
                cx, cy, maxR * 1.28f,
                Color.argb(glowAlpha.coerceIn(0, 255), 255, 240, 176),
                Color.argb(0, 255, 240, 176),
                Shader.TileMode.CLAMP
            )
            canvas.drawCircle(cx, cy, maxR * 1.28f, fillPaint)
            fillPaint.shader = null

            val scale = 0.58f + 0.42f * easeOutBack(progress)
            canvas.save()
            canvas.translate(cx, cy)
            canvas.scale(scale, scale)

            val petalCount = when (flower.variety) {
                FlowerVariety.DAISY -> 7
                FlowerVariety.LAVENDER -> 6
                else -> 5
            }
            val angleStep = 360f / petalCount
            val spread = 0.25f + 0.75f * progress
            val pLen = maxR * (0.55f + 0.38f * spread)
            val pWid = maxR * if (flower.variety == FlowerVariety.DAISY) 0.34f else 0.46f
            val tipColor = mixWithWhite(flower.petalColor, 0.22f)

            for (i in 0 until petalCount) {
                canvas.save()
                canvas.rotate(i * angleStep)
                fillPaint.shader = LinearGradient(
                    0f, -pLen * 1.1f, 0f, 0f,
                    tipColor,
                    flower.petalColor,
                    Shader.TileMode.CLAMP
                )
                reusableRect.set(-pWid, -pLen * 1.1f, pWid, 0f)
                canvas.drawOval(reusableRect, fillPaint)
                fillPaint.shader = null

                strokePaint.strokeWidth = 1.6f
                strokePaint.color = Color.argb(66, 255, 250, 236)
                canvas.drawLine(0f, -pLen * 0.22f, 0f, -pLen * 0.86f, strokePaint)
                canvas.restore()
            }

            fillPaint.color = flower.centerColor
            canvas.drawCircle(0f, 0f, maxR * 0.31f, fillPaint)

            fillPaint.color = Color.argb(175, 255, 238, 170)
            for (s in 0 until 6) {
                val sa = s * PI / 3.0
                canvas.drawCircle(
                    cos(sa).toFloat() * maxR * 0.2f,
                    sin(sa).toFloat() * maxR * 0.2f,
                    maxR * 0.045f,
                    fillPaint
                )
            }

            fillPaint.color = Color.argb(155, 255, 246, 200)
            canvas.drawCircle(-maxR * 0.08f, -maxR * 0.08f, maxR * 0.1f, fillPaint)

            canvas.restore()
        }

        // Glazed porcelain Harmony Bud exact flower-count medallion
        val req = flower.requiredGroupSize
        if (req != null) {
            val badgeR = (m.cellSize * 0.16f).coerceAtLeast(13f)
            val bx = cx + maxR * 0.62f
            val by = cy + maxR * 0.58f
            val isOne = req == 1

            fillPaint.color = Color.argb(56, 30, 44, 28)
            canvas.drawCircle(bx, by + 2.5f, badgeR, fillPaint)

            fillPaint.color = if (progress > 0.5f) Color.parseColor("#E9F5E5") else Color.parseColor("#FCF8EE")
            canvas.drawCircle(bx, by, badgeR, fillPaint)

            strokePaint.strokeWidth = 2.5f
            strokePaint.color = if (isOne) Color.parseColor("#B76838") else Color.parseColor("#3C6E47")
            canvas.drawCircle(bx, by, badgeR, strokePaint)

            textPaint.textSize = (badgeR * 1.2f).coerceAtLeast(14f)
            textPaint.color = if (isOne) Color.parseColor("#8F461B") else Color.parseColor("#1E3F28")
            canvas.drawText(req.toString(), bx, by + textPaint.textSize * 0.35f, textPaint)
        }
    }

    private fun drawBotanicalVine(
        canvas: Canvas,
        points: List<GridPoint>,
        m: BoardMetrics,
        isActive: Boolean,
        overBudget: Boolean,
        seedOffset: Int,
        pointerX: Float?,
        pointerY: Float?
    ) {
        if (points.isEmpty()) return
        val baseWidth = (m.cellSize * 0.088f).coerceAtLeast(5.5f)
        val waveAmp = m.cellSize * 0.042f
        val braidAmp = m.cellSize * 0.062f
        val subSteps = 6

        if (points.size >= 2) {
            vineMainPath.reset()
            vineBraidPath.reset()
            vineShadowPath.reset()

            var firstPointAdded = false
            for (i in 0 until points.size - 1) {
                val a = points[i]
                val b = points[i + 1]
                val ax = m.boardLeft + a.x * m.cellSize
                val ay = m.boardTop + a.y * m.cellSize
                val bx = m.boardLeft + b.x * m.cellSize
                val by = m.boardTop + b.y * m.cellSize

                val len = hypot(bx - ax, by - ay).coerceAtLeast(1f)
                val nx = -(by - ay) / len
                val ny = (bx - ax) / len

                val startS = if (i == 0) 0 else 1
                val sign = if ((i + seedOffset) % 2 == 0) 1f else -1f

                for (s in startS..subSteps) {
                    val t = s.toFloat() / subSteps
                    val px = ax + (bx - ax) * t
                    val py = ay + (by - ay) * t
                    val mainOff = sin(t * PI).toFloat() * waveAmp * sign
                    val braidOff = sin(t * PI * 2.0).toFloat() * braidAmp * -sign

                    val mx = px + nx * mainOff
                    val my = py + ny * mainOff
                    val rx = px + nx * braidOff
                    val ry = py + ny * braidOff

                    if (!firstPointAdded) {
                        vineMainPath.moveTo(mx, my)
                        vineShadowPath.moveTo(mx, my + 3f)
                        vineBraidPath.moveTo(rx, ry)
                        firstPointAdded = true
                    } else {
                        vineMainPath.lineTo(mx, my)
                        vineShadowPath.lineTo(mx, my + 3f)
                        vineBraidPath.lineTo(rx, ry)
                    }
                }
            }

            // 1. Shadow
            strokePaint.strokeWidth = baseWidth + 3f
            strokePaint.color = Color.argb(50, 26, 48, 28)
            canvas.drawPath(vineShadowPath, strokePaint)

            // 2. Main woody-green vine stem
            strokePaint.strokeWidth = baseWidth
            strokePaint.color = when {
                overBudget -> Color.parseColor("#B84A3E")
                isActive -> Color.parseColor("#2F7D43")
                else -> Color.parseColor("#266137")
            }
            canvas.drawPath(vineMainPath, strokePaint)

            // 3. Stem sun highlight
            strokePaint.strokeWidth = (baseWidth * 0.36f).coerceAtLeast(2.2f)
            strokePaint.color = when {
                overBudget -> Color.parseColor("#DF8478")
                isActive -> Color.parseColor("#5BB067")
                else -> Color.parseColor("#4A8D56")
            }
            canvas.drawPath(vineMainPath, strokePaint)

            // 4. Intertwined climbing secondary tendril
            strokePaint.strokeWidth = (baseWidth * 0.42f).coerceAtLeast(2.4f)
            strokePaint.color = when {
                overBudget -> Color.argb(215, 219, 128, 114)
                isActive -> Color.argb(230, 116, 198, 110)
                else -> Color.argb(224, 92, 166, 98)
            }
            canvas.drawPath(vineBraidPath, strokePaint)

            // 5. Veined leaves, curled spiral tendrils, and mini blossoms
            for (i in 0 until points.size - 1) {
                val a = points[i]
                val b = points[i + 1]
                val ax = m.boardLeft + a.x * m.cellSize
                val ay = m.boardTop + a.y * m.cellSize
                val bx = m.boardLeft + b.x * m.cellSize
                val by = m.boardTop + b.y * m.cellSize
                val angleDeg = Math.toDegrees(atan2((by - ay).toDouble(), (bx - ax).toDouble())).toFloat()
                val side = if ((i + seedOffset) % 2 == 0) 1f else -1f

                drawVeinedLeaf(
                    canvas,
                    ax + (bx - ax) * 0.34f,
                    ay + (by - ay) * 0.34f,
                    angleDeg + side * 47f,
                    baseWidth * 1.45f,
                    overBudget
                )
                if (!isActive || i % 2 == 0) {
                    drawVeinedLeaf(
                        canvas,
                        ax + (bx - ax) * 0.72f,
                        ay + (by - ay) * 0.72f,
                        angleDeg - side * 50f,
                        baseWidth * 1.25f,
                        overBudget
                    )
                }

                // Curled spiral tendril at corners
                if (i > 0) {
                    val prev = points[i - 1]
                    val prevDx = a.x - prev.x
                    val prevDy = a.y - prev.y
                    val curDx = b.x - a.x
                    val curDy = b.y - a.y
                    if (prevDx != curDx || prevDy != curDy) {
                        val outAngleDeg = Math.toDegrees(
                            atan2((-(prevDy + curDy)).toDouble(), (-(prevDx + curDx)).toDouble())
                        ).toFloat()
                        drawSpiralTendril(
                            canvas,
                            ax,
                            ay,
                            outAngleDeg,
                            m.cellSize * 0.13f,
                            if (overBudget) Color.parseColor("#D2796A") else Color.parseColor("#58A360")
                        )
                    }
                }

                // Tiny cream vine blossoms on completed loops
                if (!isActive && (i + seedOffset) % 3 == 1) {
                    val angleRad = Math.toRadians(angleDeg.toDouble())
                    val fx = (ax + bx) * 0.5f + cos(angleRad + PI / 2.0).toFloat() * (baseWidth * 0.8f)
                    val fy = (ay + by) * 0.5f + sin(angleRad + PI / 2.0).toFloat() * (baseWidth * 0.8f)
                    drawTinyVineBlossom(canvas, fx, fy, (baseWidth * 0.55f).coerceAtLeast(3.8f))
                }
            }
        }

        if (isActive && pointerX != null && pointerY != null) {
            val last = points.last()
            val lx = m.boardLeft + last.x * m.cellSize
            val ly = m.boardTop + last.y * m.cellSize
            val dist = hypot(pointerX - lx, pointerY - ly)
            if (dist > 6f && dist < m.cellSize * 1.4f) {
                canvas.drawLine(lx, ly, pointerX, pointerY, dashPaint)
            }
        }
    }

    private fun drawVeinedLeaf(
        canvas: Canvas,
        x: Float,
        y: Float,
        angleDeg: Float,
        size: Float,
        isWarn: Boolean
    ) {
        canvas.save()
        canvas.translate(x, y)
        canvas.rotate(angleDeg)

        fillPaint.shader = null
        fillPaint.color = if (isWarn) Color.parseColor("#D67B6C") else Color.parseColor("#4E9E58")
        reusablePath.reset()
        reusablePath.moveTo(0f, 0f)
        reusablePath.quadTo(size * 0.55f, -size * 0.52f, size * 1.12f, 0f)
        reusablePath.quadTo(size * 0.55f, size * 0.52f, 0f, 0f)
        canvas.drawPath(reusablePath, fillPaint)

        fillPaint.color = if (isWarn) Color.parseColor("#E89D90") else Color.parseColor("#6CBF72")
        reusablePath.reset()
        reusablePath.moveTo(0f, 0f)
        reusablePath.quadTo(size * 0.55f, -size * 0.52f, size * 1.12f, 0f)
        reusablePath.lineTo(0f, 0f)
        canvas.drawPath(reusablePath, fillPaint)

        strokePaint.strokeWidth = 1.4f
        strokePaint.color = if (isWarn) Color.parseColor("#A64D40") else Color.parseColor("#2C6A38")
        canvas.drawLine(size * 0.08f, 0f, size * 0.9f, 0f, strokePaint)

        canvas.restore()
    }

    private fun drawSpiralTendril(
        canvas: Canvas,
        x: Float,
        y: Float,
        angleDeg: Float,
        maxR: Float,
        color: Int
    ) {
        canvas.save()
        canvas.translate(x, y)
        canvas.rotate(angleDeg)
        strokePaint.color = color
        strokePaint.strokeWidth = 2.2f
        reusablePath.reset()
        val turns = 1.45f
        val steps = 16
        for (i in 0..steps) {
            val t = i.toFloat() / steps
            val theta = t * turns * PI * 2.0
            val r = maxR * (0.25f + 0.75f * t) * (1f - 0.55f * t * t)
            val px = maxR * 0.55f * t + cos(theta).toFloat() * r
            val py = sin(theta).toFloat() * r
            if (i == 0) reusablePath.moveTo(0f, 0f) else reusablePath.lineTo(px, py)
        }
        canvas.drawPath(reusablePath, strokePaint)
        canvas.restore()
    }

    private fun drawTinyVineBlossom(canvas: Canvas, x: Float, y: Float, r: Float) {
        fillPaint.shader = null
        fillPaint.color = Color.parseColor("#FFF9EA")
        for (p in 0 until 4) {
            val a = p * PI / 2.0
            canvas.drawCircle(
                x + cos(a).toFloat() * r * 0.65f,
                y + sin(a).toFloat() * r * 0.65f,
                r * 0.48f,
                fillPaint
            )
        }
        fillPaint.color = Color.parseColor("#F3C74D")
        canvas.drawCircle(x, y, r * 0.42f, fillPaint)
    }

    private fun mixWithWhite(color: Int, amount: Float): Int {
        val r = (Color.red(color) + (255 - Color.red(color)) * amount).toInt().coerceIn(0, 255)
        val g = (Color.green(color) + (255 - Color.green(color)) * amount).toInt().coerceIn(0, 255)
        val b = (Color.blue(color) + (255 - Color.blue(color)) * amount).toInt().coerceIn(0, 255)
        return Color.rgb(r, g, b)
    }
}
