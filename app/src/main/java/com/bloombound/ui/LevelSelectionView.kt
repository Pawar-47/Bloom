package com.bloombound.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RadialGradient
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import com.bloombound.R
import com.bloombound.levels.EndlessPreset
import com.bloombound.levels.LevelData
import com.bloombound.levels.SagaCatalog
import com.bloombound.progression.ProgressManager
import kotlin.math.hypot
import kotlin.math.sin

class LevelSelectionView(
    context: Context,
    private val levels: List<LevelData>,
    private val meadowLevels: List<LevelData>,
    private val zenLevels: List<LevelData>,
    private val progressManager: ProgressManager,
    private val onSelectLevel: (Int) -> Unit,
    private val onSelectMeadowLevel: (Int) -> Unit,
    private val onPlayDaily: () -> Unit,
    private val onPlayEndless: (EndlessPreset) -> Unit,
    private val onSelectZenLevel: (Int) -> Unit,
    private val onBack: () -> Unit
) : FrameLayout(context) {

    enum class MapTab { CAMPAIGN, FULL_MEADOW, DAILY_ENDLESS, ZEN }

    fun selectTab(tab: MapTab) {}

    private data class ChapterMeta(
        val world: Int,
        val name: String,
        val subtitle: String,
        val accentColor: Int
    )

    private val chapters = listOf(
        ChapterMeta(1, "Sakura Glen", "Levels 1–5", Color.parseColor("#F9A8D4")),
        ChapterMeta(2, "Golden Terraces", "Levels 6–10", Color.parseColor("#FDE047")),
        ChapterMeta(3, "Crimson Fields", "Levels 11–15", Color.parseColor("#FCA5A5")),
        ChapterMeta(4, "Lotus Pond", "Levels 16–20", Color.parseColor("#7DD3FC")),
        ChapterMeta(5, "Crystal Conservatory", "Levels 21–25", Color.parseColor("#86EFAC"))
    )

    private lateinit var scrollView: ScrollView
    private lateinit var mapCanvas: SagaMapCanvasView
    private val subtitleView: TextView
    private val statsView: TextView
    private val chapterButtons = mutableListOf<Pair<Int, TextView>>()

    fun refresh() {
        val highest = progressManager.highestUnlockedLevel
        val activeWorld = ((highest - 1) / 5 + 1).coerceIn(1, 5)
        val activeChapter = chapters.find { it.world == activeWorld } ?: chapters.first()
        val totalStars = (1..SagaCatalog.levels.size).sumOf { progressManager.getStars(it) }
        subtitleView.text = "${activeChapter.name} · Level $highest/${SagaCatalog.levels.size}"
        statsView.text = "♥ ${progressManager.lives}/5  |  🪙 ${progressManager.coins}  |  ★ $totalStars"
        styleChapterButtons(activeWorld)
        mapCanvas.refreshPaths()
        post {
            val curY = mapCanvas.getLevelY(highest)
            val targetScroll = (curY - height * 0.5f).toInt().coerceAtLeast(0)
            scrollView.scrollTo(0, targetScroll)
        }
    }

    private fun styleChapterButtons(activeWorld: Int) {
        val dp = resources.displayMetrics.density
        for ((world, btn) in chapterButtons) {
            val isActive = world == activeWorld
            btn.setTextColor(if (isActive) Color.parseColor("#3B220B") else Color.parseColor("#EFE0C3"))
            btn.background = if (isActive) {
                GradientDrawable(
                    GradientDrawable.Orientation.TOP_BOTTOM,
                    intArrayOf(Color.parseColor("#F5C75B"), Color.parseColor("#C8841B"))
                ).apply {
                    cornerRadius = 8f * dp
                    setStroke((1 * dp).toInt().coerceAtLeast(1), Color.parseColor("#FFF3D1"))
                }
            } else {
                GradientDrawable().apply {
                    cornerRadius = 8f * dp
                    setColor(Color.parseColor("#4E301A"))
                    setStroke((1 * dp).toInt().coerceAtLeast(1), Color.parseColor("#754A2A"))
                }
            }
        }
    }

    init {
        val dp = resources.displayMetrics.density
        fun d(v: Int) = (v * dp).toInt()

        setBackgroundColor(Color.parseColor("#182B1D"))

        val rootCol = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
        }

        // 1. Carved Wood & Brass Top Saga Header
        val topBar = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(d(12), d(10), d(12), d(10))
            val woodBmp = runCatching {
                BitmapFactory.decodeResource(resources, R.drawable.img_hud_carved_wood)
            }.getOrNull()
            val woodTint = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.argb(215, 64, 37, 18), Color.argb(235, 42, 22, 10))
            )
            background = if (woodBmp != null) {
                LayerDrawable(arrayOf(BitmapDrawable(resources, woodBmp), woodTint))
            } else {
                woodTint
            }
            elevation = d(6).toFloat()
        }

        val backBtn = ImageButton(context).apply {
            setImageResource(R.drawable.ic_back)
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#FAF2E1"), Color.parseColor("#DFCCA9"))
            ).apply {
                cornerRadius = d(11).toFloat()
                setStroke(d(2), Color.parseColor("#FFFDF7"))
            }
            setPadding(d(8), d(8), d(8), d(8))
            scaleType = ImageView.ScaleType.FIT_CENTER
            elevation = d(3).toFloat()
            setOnClickListener { onBack() }
        }
        topBar.addView(backBtn, LinearLayout.LayoutParams(d(40), d(40)))

        val highest = progressManager.highestUnlockedLevel
        val activeWorld = ((highest - 1) / 5 + 1).coerceIn(1, 5)
        val activeChapter = chapters.find { it.world == activeWorld } ?: chapters.first()

        val titleCol = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(d(10), 0, d(8), 0)
        }
        titleCol.addView(TextView(context).apply {
            text = "Garden Trail"
            textSize = 16f
            typeface = Typeface.create("serif", Typeface.BOLD)
            setTextColor(Color.parseColor("#FFF8E8"))
        })
        subtitleView = TextView(context).apply {
            text = "${activeChapter.name} · Level $highest/${SagaCatalog.levels.size}"
            textSize = 11f
            setTextColor(Color.parseColor("#EAD5AF"))
        }
        titleCol.addView(subtitleView)
        topBar.addView(titleCol, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

        val totalStars = (1..SagaCatalog.levels.size).sumOf { progressManager.getStars(it) }
        statsView = TextView(context).apply {
            text = "♥ ${progressManager.lives}/5  |  🪙 ${progressManager.coins}  |  ★ $totalStars"
            textSize = 11.5f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#FFF7E2"))
            setPadding(d(10), d(6), d(10), d(6))
            background = GradientDrawable().apply {
                cornerRadius = d(11).toFloat()
                setColor(Color.argb(220, 39, 21, 9))
                setStroke(d(1), Color.parseColor("#8E6237"))
            }
        }
        topBar.addView(statsView)

        rootCol.addView(topBar)

        // 2. Chapter Quick-Travel Ribbon
        val chapterScroll = HorizontalScrollView(context).apply {
            isHorizontalScrollBarEnabled = false
            setBackgroundColor(Color.parseColor("#362010"))
            setPadding(d(10), d(6), d(10), d(6))
        }
        val chapterRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        for (ch in chapters) {
            val chBtn = TextView(context).apply {
                text = "${ch.world}. ${ch.name}"
                textSize = 11f
                typeface = Typeface.DEFAULT_BOLD
                setPadding(d(10), d(5), d(10), d(5))
                setOnClickListener {
                    val firstLvl = (ch.world - 1) * 5 + 1
                    val targetY = mapCanvas.getLevelY(firstLvl)
                    val targetScroll = (targetY - scrollView.height * 0.55f).toInt().coerceAtLeast(0)
                    scrollView.smoothScrollTo(0, targetScroll)
                }
            }
            chapterButtons.add(Pair(ch.world, chBtn))
            chapterRow.addView(chBtn, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                marginEnd = d(6)
            })
        }
        styleChapterButtons(activeWorld)
        chapterScroll.addView(chapterRow)
        rootCol.addView(chapterScroll)

        // 3. Scrollable Full-Bleed 2.5D Painterly Candy-Crush-Style Saga Map
        mapCanvas = SagaMapCanvasView(
            context = context,
            progressManager = progressManager,
            chapters = chapters,
            onLevelTapped = { lvlId -> onSelectLevel(lvlId) }
        )

        scrollView = ScrollView(context).apply {
            isVerticalScrollBarEnabled = false
            addView(
                mapCanvas,
                ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, mapCanvas.totalMapHeightPx)
            )
        }
        rootCol.addView(scrollView, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

        addView(rootCol, LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        post {
            val curY = mapCanvas.getLevelY(progressManager.highestUnlockedLevel)
            val targetScroll = (curY - height * 0.5f).toInt().coerceAtLeast(0)
            scrollView.scrollTo(0, targetScroll)
        }
    }

    private class SagaMapCanvasView(
        context: Context,
        private val progressManager: ProgressManager,
        private val chapters: List<ChapterMeta>,
        private val onLevelTapped: (Int) -> Unit
    ) : View(context) {

        private val dp = resources.displayMetrics.density
        private fun f(v: Int) = v * dp
        private fun f(v: Float) = v * dp

        val totalMapHeightPx = f(2560).toInt()
        private val nodeRadius = f(22)

        private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        private val bitmapPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textAlign = Paint.Align.CENTER
            isFakeBoldText = true
        }
        private val roadPath = Path()
        private val clearedRoadPath = Path()
        private val rectF = RectF()
        private val srcRect = Rect()
        private val dstRect = RectF()

        private val conservatoryBmp: Bitmap?
        private val valleyBmp: Bitmap?
        private val meadowBmp: Bitmap?

        init {
            val opts = BitmapFactory.Options().apply { inSampleSize = 1 }
            conservatoryBmp = decodeFeathered(R.drawable.img_saga_conservatory_panorama, featherTop = false, featherBottom = true, opts)
            valleyBmp = decodeFeathered(R.drawable.img_saga_valley_panorama, featherTop = true, featherBottom = true, opts)
            meadowBmp = decodeFeathered(R.drawable.img_saga_meadow_panorama, featherTop = true, featherBottom = false, opts)
        }

        private fun decodeFeathered(resId: Int, featherTop: Boolean, featherBottom: Boolean, opts: BitmapFactory.Options): Bitmap? {
            val raw = runCatching { BitmapFactory.decodeResource(resources, resId, opts) }.getOrNull() ?: return null
            val targetW = 720
            val scale = targetW.toFloat() / raw.width.coerceAtLeast(1)
            val targetH = (raw.height * scale).toInt().coerceAtLeast(1)
            val out = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888)
            val c = Canvas(out)
            c.drawBitmap(raw, null, Rect(0, 0, targetW, targetH), Paint(Paint.FILTER_BITMAP_FLAG))
            if (raw !== out) raw.recycle()

            if (featherTop || featherBottom) {
                val maskPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
                }
                val topStop = if (featherTop) 0.14f else 0f
                val botStop = if (featherBottom) 0.86f else 1f
                maskPaint.shader = LinearGradient(
                    0f, 0f, 0f, targetH.toFloat(),
                    intArrayOf(
                        if (featherTop) Color.TRANSPARENT else Color.BLACK,
                        Color.BLACK,
                        Color.BLACK,
                        if (featherBottom) Color.TRANSPARENT else Color.BLACK
                    ),
                    floatArrayOf(0f, topStop, botStop, 1f),
                    Shader.TileMode.CLAMP
                )
                c.drawRect(0f, 0f, targetW.toFloat(), targetH.toFloat(), maskPaint)
            }
            return out
        }

        private data class NodePos(val levelId: Int, val x: Float, val y: Float)
        private val nodePositions = mutableListOf<NodePos>()

        fun getLevelY(levelId: Int): Float {
            val idx = (levelId - 1).coerceIn(0, SagaCatalog.levels.size - 1)
            val chapterIdx = idx / 5
            return totalMapHeightPx - f(125) - idx * f(82) - chapterIdx * f(68)
        }

        private fun computeNodes(w: Int) {
            nodePositions.clear()
            if (w <= 0) return
            val centerX = w * 0.5f
            val swing = (w * 0.22f).coerceAtMost(f(96))
            for (lvl in SagaCatalog.levels) {
                val idx = lvl.id - 1
                val y = getLevelY(lvl.id)
                val x = centerX + sin(idx * 0.92 + 0.45).toFloat() * swing
                nodePositions.add(NodePos(lvl.id, x, y))
            }

            roadPath.reset()
            clearedRoadPath.reset()
            val highest = progressManager.highestUnlockedLevel
            if (nodePositions.isNotEmpty()) {
                roadPath.moveTo(nodePositions[0].x, nodePositions[0].y)
                clearedRoadPath.moveTo(nodePositions[0].x, nodePositions[0].y)
                for (i in 0 until nodePositions.size - 1) {
                    val p0 = nodePositions[maxOf(0, i - 1)]
                    val p1 = nodePositions[i]
                    val p2 = nodePositions[i + 1]
                    val p3 = nodePositions[minOf(nodePositions.size - 1, i + 2)]
                    val cp1x = p1.x + (p2.x - p0.x) / 6f
                    val cp1y = p1.y + (p2.y - p0.y) / 6f
                    val cp2x = p2.x - (p3.x - p1.x) / 6f
                    val cp2y = p2.y - (p3.y - p1.y) / 6f
                    roadPath.cubicTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y)
                    if (p2.levelId <= highest) {
                        clearedRoadPath.cubicTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y)
                    }
                }
            }
        }

        fun refreshPaths() {
            computeNodes(width)
            invalidate()
        }

        override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
            super.onSizeChanged(w, h, oldw, oldh)
            computeNodes(w)
        }

        private fun drawCoverBitmap(canvas: Canvas, bmp: Bitmap?, topY: Float, bottomY: Float, viewW: Float) {
            bmp ?: return
            val dstW = viewW
            val dstH = bottomY - topY
            val bmpAspect = bmp.width.toFloat() / bmp.height.coerceAtLeast(1)
            val dstAspect = dstW / dstH.coerceAtLeast(1f)
            if (bmpAspect > dstAspect) {
                val cropW = (bmp.height * dstAspect).toInt().coerceAtMost(bmp.width)
                val left = (bmp.width - cropW) / 2
                srcRect.set(left, 0, left + cropW, bmp.height)
            } else {
                val cropH = (bmp.width / dstAspect).toInt().coerceAtMost(bmp.height)
                val top = (bmp.height - cropH) / 2
                srcRect.set(0, top, bmp.width, top + cropH)
            }
            dstRect.set(0f, topY, dstW, bottomY)
            canvas.drawBitmap(bmp, srcRect, dstRect, bitmapPaint)
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val w = width.toFloat()
            val h = height.toFloat()
            if (nodePositions.isEmpty()) computeNodes(width)

            // 1. Base evergreen tone underneath feathered seams
            canvas.drawColor(Color.parseColor("#2A4930"))

            // 2. Stacked 2.5D Painterly Panoramas (Base Meadow -> Mid Valley -> Top Conservatory)
            drawCoverBitmap(canvas, meadowBmp, h * 0.66f, h, w)
            drawCoverBitmap(canvas, valleyBmp, h * 0.30f, h * 0.72f, w)
            drawCoverBitmap(canvas, conservatoryBmp, 0f, h * 0.36f, w)

            // Gentle atmospheric edge vignette to frame the winding valley
            fillPaint.shader = RadialGradient(
                w * 0.5f, h * 0.5f, maxOf(w, 1f) * 0.75f,
                Color.argb(6, 255, 250, 235),
                Color.argb(72, 16, 28, 18),
                Shader.TileMode.CLAMP
            )
            canvas.drawRect(0f, 0f, w, h, fillPaint)
            fillPaint.shader = null

            // 3. Candy-Crush-Style Ivory & Sunlit Gold Dotted Stepping-Stone Path
            strokePaint.color = Color.argb(145, 52, 31, 12)
            strokePaint.strokeWidth = f(12)
            strokePaint.pathEffect = DashPathEffect(floatArrayOf(f(2), f(18)), 0f)
            canvas.drawPath(roadPath, strokePaint)

            strokePaint.color = Color.argb(238, 255, 247, 226)
            strokePaint.strokeWidth = f(7.5f)
            canvas.drawPath(roadPath, strokePaint)

            if (progressManager.highestUnlockedLevel > 1) {
                strokePaint.color = Color.argb(145, 245, 158, 11)
                strokePaint.strokeWidth = f(11)
                canvas.drawPath(clearedRoadPath, strokePaint)

                strokePaint.color = Color.parseColor("#FEF08A")
                strokePaint.strokeWidth = f(6.5f)
                canvas.drawPath(clearedRoadPath, strokePaint)
            }
            strokePaint.pathEffect = null

            // 4. Carved Timber Episode Signposts centered cleanly in Inter-Chapter Gaps
            val gatePositions = listOf(
                Pair(1, totalMapHeightPx - f(44)),
                Pair(2, (getLevelY(5) + getLevelY(6)) * 0.5f),
                Pair(3, (getLevelY(10) + getLevelY(11)) * 0.5f),
                Pair(4, (getLevelY(15) + getLevelY(16)) * 0.5f),
                Pair(5, (getLevelY(20) + getLevelY(21)) * 0.5f)
            )
            for ((worldId, by) in gatePositions) {
                val ch = chapters.find { it.world == worldId } ?: continue
                val label = "${ch.world}. ${ch.name} · ${ch.subtitle}"
                val halfW = f(128)
                // Dark timber shadow & body
                rectF.set(w * 0.5f - halfW, by - f(13), w * 0.5f + halfW, by + f(17))
                fillPaint.color = Color.parseColor("#4D2B10")
                canvas.drawRoundRect(rectF, f(12), f(12), fillPaint)

                rectF.set(w * 0.5f - halfW, by - f(15), w * 0.5f + halfW, by + f(14))
                fillPaint.shader = LinearGradient(
                    0f, rectF.top, 0f, rectF.bottom,
                    Color.parseColor("#543117"),
                    Color.parseColor("#321C0B"),
                    Shader.TileMode.CLAMP
                )
                canvas.drawRoundRect(rectF, f(12), f(12), fillPaint)
                fillPaint.shader = null

                strokePaint.color = Color.parseColor("#E5C17B")
                strokePaint.strokeWidth = f(2)
                canvas.drawRoundRect(rectF, f(12), f(12), strokePaint)

                // Chapter accent dot
                fillPaint.color = ch.accentColor
                canvas.drawCircle(w * 0.5f - halfW + f(14), by - f(0.5f), f(3.5f), fillPaint)

                textPaint.color = Color.parseColor("#FFF8E6")
                textPaint.textSize = 11f * dp
                canvas.drawText(label, w * 0.5f + f(6), by + f(3.5f), textPaint)
            }

            // 5. Equalized Glossy 3D Candy Crush Saga Level Medallions
            val highest = progressManager.highestUnlockedLevel
            for (pos in nodePositions) {
                val lvl = SagaCatalog.levels[pos.levelId - 1]
                val isUnlocked = lvl.id <= highest
                val isCurrent = lvl.id == highest
                val isCleared = lvl.id < highest
                val stars = progressManager.getStars(lvl.id)
                val r = nodeRadius

                if (isCurrent) {
                    fillPaint.color = Color.argb(120, 253, 224, 71)
                    canvas.drawCircle(pos.x, pos.y, r + f(7), fillPaint)
                }

                // 3D Bottom Lip Shadow
                fillPaint.color = when {
                    isCurrent -> Color.parseColor("#7A3F02")
                    isCleared -> Color.parseColor("#0E401B")
                    else -> Color.parseColor("#374151")
                }
                canvas.drawCircle(pos.x, pos.y + f(4.5f), r, fillPaint)

                // Medallion Gradient Face
                val topCol = when {
                    isCurrent -> Color.parseColor("#FFE680")
                    isCleared -> Color.parseColor("#6ED67D")
                    else -> Color.parseColor("#9CA3AF")
                }
                val botCol = when {
                    isCurrent -> Color.parseColor("#C66F08")
                    isCleared -> Color.parseColor("#1A652E")
                    else -> Color.parseColor("#4B5563")
                }
                fillPaint.shader = LinearGradient(
                    pos.x, pos.y - r, pos.x, pos.y + r,
                    topCol, botCol, Shader.TileMode.CLAMP
                )
                canvas.drawCircle(pos.x, pos.y, r, fillPaint)
                fillPaint.shader = null

                // Glossy Specular Dome Highlight
                fillPaint.color = Color.argb(95, 255, 255, 255)
                rectF.set(pos.x - r * 0.62f, pos.y - r * 0.80f, pos.x + r * 0.62f, pos.y - r * 0.14f)
                canvas.drawOval(rectF, fillPaint)

                // Porcelain Rim
                strokePaint.color = if (isUnlocked) Color.parseColor("#FFFDF7") else Color.parseColor("#D1D5DB")
                strokePaint.strokeWidth = f(2.5f)
                canvas.drawCircle(pos.x, pos.y, r, strokePaint)

                // Numeral or Lock
                textPaint.color = if (isCurrent) Color.parseColor("#3B1E05") else Color.parseColor("#FFFDF7")
                textPaint.textSize = 13.5f * dp
                canvas.drawText(if (isUnlocked) "${lvl.id}" else "🔒", pos.x, pos.y + f(4.8f), textPaint)

                // Tight 3-Star Ribbon Hugging Bottom Rim
                if (isUnlocked) {
                    val starStr = (1..3).joinToString("") { if (it <= stars) "★" else "☆" }
                    rectF.set(pos.x - f(20), pos.y + r - f(5), pos.x + f(20), pos.y + r + f(10))
                    fillPaint.color = Color.argb(235, 44, 24, 11)
                    canvas.drawRoundRect(rectF, f(8), f(8), fillPaint)
                    strokePaint.color = Color.parseColor("#D4AF6A")
                    strokePaint.strokeWidth = f(1)
                    canvas.drawRoundRect(rectF, f(8), f(8), strokePaint)
                    textPaint.color = Color.parseColor("#FBBF24")
                    textPaint.textSize = 9.5f * dp
                    canvas.drawText(starStr, pos.x, pos.y + r + f(6), textPaint)
                }

                // Active "Play" Pointer Crest
                if (isCurrent) {
                    rectF.set(pos.x - f(26), pos.y - r - f(25), pos.x + f(26), pos.y - r - f(7))
                    fillPaint.color = Color.parseColor("#FFFDF7")
                    canvas.drawRoundRect(rectF, f(8), f(8), fillPaint)
                    strokePaint.color = Color.parseColor("#D4921D")
                    strokePaint.strokeWidth = f(1.6f)
                    canvas.drawRoundRect(rectF, f(8), f(8), strokePaint)
                    textPaint.color = Color.parseColor("#45270A")
                    textPaint.textSize = 10f * dp
                    canvas.drawText("🌱 Play", pos.x, pos.y - r - f(12.5f), textPaint)
                }
            }
        }

        private var downX = 0f
        private var downY = 0f

        override fun onTouchEvent(event: MotionEvent): Boolean {
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    downX = event.x
                    downY = event.y
                    return true
                }
                MotionEvent.ACTION_UP -> {
                    if (hypot(event.x - downX, event.y - downY) < f(18)) {
                        val highest = progressManager.highestUnlockedLevel
                        for (pos in nodePositions) {
                            if (pos.levelId <= highest && hypot(event.x - pos.x, event.y - pos.y) <= nodeRadius * 1.4f) {
                                onLevelTapped(pos.levelId)
                                return true
                            }
                        }
                    }
                }
            }
            return super.onTouchEvent(event)
        }
    }
}

