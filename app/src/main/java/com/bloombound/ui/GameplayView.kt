package com.bloombound.ui

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import com.bloombound.R
import com.bloombound.audio.SoundManager
import com.bloombound.board.CellCoord
import com.bloombound.board.GridPoint
import com.bloombound.game.BloomboundEngine
import com.bloombound.game.BloomboundSession
import com.bloombound.game.GoalType

class GameplayView(
    context: Context,
    soundManager: SoundManager,
    private val onPauseClick: () -> Unit,
    private val onGuideClick: () -> Unit,
    private val onUndoClick: () -> Unit,
    private val onRestartClick: () -> Unit,
    private val onLoopExecuted: (List<GridPoint>) -> Unit,
    private val onBoosterUsed: (String, CellCoord?) -> Unit = { _, _ -> }
) : LinearLayout(context) {

    private val levelTitle: TextView
    private val loopsDial: TextView
    private val vineText: TextView
    private val reachCapText: TextView
    private val scoreText: TextView
    private val scoreStarGauge: ScoreStarGaugeView
    private val vineHydrationBar: VineHydrationBarView
    private val goalsContainer: LinearLayout
    val boardCanvas: BotanicalCanvasView

    private val shearsBadge: TextView
    private val sunbeamBadge: TextView
    private val beeBadge: TextView
    private val dewBadge: TextView

    private var currentSession: BloomboundSession? = null

    private fun buildWoodPlankDrawable(topAlpha: Int = 215, botAlpha: Int = 240): Drawable {
        val woodBmp = runCatching {
            BitmapFactory.decodeResource(resources, R.drawable.img_hud_carved_wood)
        }.getOrNull()
        val tint = GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(Color.argb(topAlpha, 66, 39, 19), Color.argb(botAlpha, 42, 22, 10))
        )
        return if (woodBmp != null) {
            LayerDrawable(arrayOf(BitmapDrawable(resources, woodBmp), tint))
        } else {
            tint
        }
    }

    init {
        orientation = VERTICAL
        background = GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(Color.parseColor("#233B27"), Color.parseColor("#2C472F"), Color.parseColor("#1D3120"))
        )

        val dp = resources.displayMetrics.density
        fun d(v: Int) = (v * dp).toInt()

        // 1. Top Carved Timber & Brass HD HUD
        val topHud = LinearLayout(context).apply {
            orientation = VERTICAL
            setPadding(d(12), d(10), d(12), d(10))
            background = buildWoodPlankDrawable()
            elevation = d(6).toFloat()
        }

        val topRow = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val pauseBtn = ImageButton(context).apply {
            setImageResource(R.drawable.ic_pause)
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
            setOnClickListener { onPauseClick() }
        }
        topRow.addView(pauseBtn, LayoutParams(d(40), d(40)))

        val guideBtn = TextView(context).apply {
            text = "?"
            textSize = 17f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#246636"))
            gravity = Gravity.CENTER
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#FAF2E1"), Color.parseColor("#DFCCA9"))
            ).apply {
                cornerRadius = d(11).toFloat()
                setStroke(d(2), Color.parseColor("#FFFDF7"))
            }
            elevation = d(3).toFloat()
            setOnClickListener { onGuideClick() }
        }
        topRow.addView(guideBtn, LayoutParams(d(38), d(40)).apply {
            marginStart = d(6)
        })

        // Recessed Dark-Oak Objective Tray
        goalsContainer = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(d(8), d(5), d(8), d(5))
            background = GradientDrawable().apply {
                cornerRadius = d(14).toFloat()
                setColor(Color.argb(220, 39, 21, 9))
                setStroke(d(1), Color.parseColor("#8D6137"))
            }
            layoutParams = LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginStart = d(8)
                marginEnd = d(8)
            }
        }
        topRow.addView(goalsContainer)

        // Sculpted 3D Glossy Loops Remaining Medallion
        loopsDial = TextView(context).apply {
            textSize = 16.5f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#3B1E05"))
            gravity = Gravity.CENTER
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#FFE680"), Color.parseColor("#C66F08"))
            ).apply {
                cornerRadius = d(14).toFloat()
                setStroke(d(2), Color.parseColor("#FFFDF7"))
            }
            elevation = d(5).toFloat()
        }
        topRow.addView(loopsDial, LayoutParams(d(50), d(46)))

        topHud.addView(topRow)

        // Tier 2: HD Scoreboard Plaque (3-Star Gauge + Score) & Glass Vine Hydration Tube
        val tier2Row = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, d(8), 0, 0)
        }

        // HD 3-Star Scoreboard Plaque
        val scorePlaque = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(d(9), d(5), d(9), d(5))
            background = GradientDrawable().apply {
                cornerRadius = d(12).toFloat()
                setColor(Color.argb(220, 39, 21, 9))
                setStroke(d(1), Color.parseColor("#8D6137"))
            }
        }

        val scoreCol = LinearLayout(context).apply {
            orientation = VERTICAL
            setPadding(0, 0, d(8), 0)
        }
        scoreCol.addView(TextView(context).apply {
            text = "SCORE"
            textSize = 9f
            letterSpacing = 0.08f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#D8B685"))
        })
        scoreText = TextView(context).apply {
            text = "0"
            textSize = 13.5f
            typeface = Typeface.create("serif", Typeface.BOLD)
            setTextColor(Color.parseColor("#FEF3C7"))
        }
        scoreCol.addView(scoreText)
        scorePlaque.addView(scoreCol)

        scoreStarGauge = ScoreStarGaugeView(context)
        scorePlaque.addView(scoreStarGauge, LayoutParams(0, d(22), 1f))

        tier2Row.addView(scorePlaque, LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1.35f).apply {
            marginEnd = d(8)
        })

        // HD Glass Vine Hydration Vial
        val vinePlaque = LinearLayout(context).apply {
            orientation = VERTICAL
            setPadding(d(9), d(5), d(9), d(6))
            background = GradientDrawable().apply {
                cornerRadius = d(12).toFloat()
                setColor(Color.argb(220, 39, 21, 9))
                setStroke(d(1), Color.parseColor("#8D6137"))
            }
        }
        val vineLabels = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        vineText = TextView(context).apply {
            text = "42 Vine"
            textSize = 10.5f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#A7F3D0"))
        }
        vineLabels.addView(vineText, LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        reachCapText = TextView(context).apply {
            text = "max 8"
            textSize = 10.5f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#FDE68A"))
        }
        vineLabels.addView(reachCapText)
        vinePlaque.addView(vineLabels)

        vineHydrationBar = VineHydrationBarView(context)
        vinePlaque.addView(vineHydrationBar, LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, d(10)).apply {
            topMargin = d(3)
        })

        tier2Row.addView(vinePlaque, LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        topHud.addView(tier2Row)

        addView(topHud)

        // Compact Garden Subheader Ribbon
        val levelStrip = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(d(12), d(6), d(12), d(2))
        }
        levelTitle = TextView(context).apply {
            text = "Level 1"
            textSize = 11.5f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#E8F3E4"))
            setPadding(d(12), d(3), d(12), d(3))
            background = GradientDrawable().apply {
                cornerRadius = d(10).toFloat()
                setColor(Color.argb(190, 22, 40, 26))
                setStroke(d(1), Color.argb(140, 69, 107, 75))
            }
        }
        levelStrip.addView(levelTitle)
        addView(levelStrip)

        // 2. Raised Cedar Garden Soil Bed Frame
        val outerBoardWrapper = FrameLayout(context).apply {
            layoutParams = LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f).apply {
                setPadding(d(12), d(8), d(12), d(10))
            }
        }

        val cedarPlanterFrame = FrameLayout(context).apply {
            val cedarBmp = runCatching {
                BitmapFactory.decodeResource(resources, R.drawable.img_cedar_frame_hd)
            }.getOrNull()
            val cedarGrad = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.argb(180, 126, 82, 49), Color.argb(215, 82, 50, 26))
            ).apply {
                cornerRadius = d(20).toFloat()
                setStroke(d(2), Color.parseColor("#A87344"))
            }
            background = if (cedarBmp != null) {
                LayerDrawable(arrayOf(BitmapDrawable(resources, cedarBmp), cedarGrad))
            } else {
                cedarGrad
            }
            setPadding(d(10), d(10), d(10), d(10))
            elevation = d(10).toFloat()
        }

        boardCanvas = BotanicalCanvasView(context, soundManager).apply {
            onLoopSubmitted = { path ->
                onLoopExecuted(path)
            }
        }
        cedarPlanterFrame.addView(
            boardCanvas,
            FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        )
        outerBoardWrapper.addView(
            cedarPlanterFrame,
            FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT).apply {
                gravity = Gravity.CENTER
            }
        )
        addView(outerBoardWrapper)

        // 3. Carved Cedar Pedestal Booster Dock
        val boosterDock = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(d(10), d(10), d(10), d(12))
            background = buildWoodPlankDrawable(topAlpha = 225, botAlpha = 245)
            elevation = d(8).toFloat()
        }

        val shearsCol = createBoosterItem(
            context, "✂️", "Shears",
            Color.parseColor("#FAF2E1"), Color.parseColor("#DFCCA9"), Color.parseColor("#FFFDF7")
        ) { onBoosterUsed("SHEARS", null) }
        shearsBadge = shearsCol.second
        boosterDock.addView(shearsCol.first, LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

        val sunbeamCol = createBoosterItem(
            context, "☀️", "Sunbeam",
            Color.parseColor("#FFE680"), Color.parseColor("#D98212"), Color.parseColor("#FFFDF7")
        ) { onBoosterUsed("SUNBEAM_FLUTE", null) }
        sunbeamBadge = sunbeamCol.second
        boosterDock.addView(sunbeamCol.first, LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

        val beeCol = createBoosterItem(
            context, "🐝", "Bee Hive",
            Color.parseColor("#6ED67D"), Color.parseColor("#237B39"), Color.parseColor("#DCFCE7")
        ) { onBoosterUsed("POLLINATOR_HIVE", null) }
        beeBadge = beeCol.second
        boosterDock.addView(beeCol.first, LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

        val dewCol = createBoosterItem(
            context, "💧", "+8 Vine",
            Color.parseColor("#7DD3FC"), Color.parseColor("#0284C7"), Color.parseColor("#E0F2FE")
        ) { onBoosterUsed("SPRING_DEW", null) }
        dewBadge = dewCol.second
        boosterDock.addView(dewCol.first, LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

        addView(boosterDock)
    }

    private fun createBoosterItem(
        context: Context,
        icon: String,
        label: String,
        topColor: Int,
        botColor: Int,
        strokeColor: Int,
        onClick: () -> Unit
    ): Pair<LinearLayout, TextView> {
        val dp = resources.displayMetrics.density
        fun d(v: Int) = (v * dp).toInt()

        val col = LinearLayout(context).apply {
            orientation = VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setOnClickListener { onClick() }
        }

        val frame = FrameLayout(context).apply {
            layoutParams = LayoutParams(d(50), d(46))
        }

        val btn = TextView(context).apply {
            text = icon
            textSize = 20f
            gravity = Gravity.CENTER
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(topColor, botColor)
            ).apply {
                cornerRadius = d(14).toFloat()
                setStroke(d(2), strokeColor)
            }
            elevation = d(4).toFloat()
        }
        frame.addView(
            btn,
            FrameLayout.LayoutParams(d(44), d(44)).apply {
                gravity = Gravity.CENTER
            }
        )

        val badge = TextView(context).apply {
            text = "3"
            textSize = 10f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#FFFDF7"))
            gravity = Gravity.CENTER
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#2E8547"), Color.parseColor("#1A542A"))
            ).apply {
                shape = GradientDrawable.OVAL
                setStroke(d(1), Color.parseColor("#FFF3D1"))
            }
            elevation = d(5).toFloat()
        }
        frame.addView(badge, FrameLayout.LayoutParams(d(19), d(19)).apply {
            gravity = Gravity.TOP or Gravity.END
        })

        col.addView(frame)

        val name = TextView(context).apply {
            text = label
            textSize = 10.5f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#F5E6CC"))
        }
        col.addView(name)

        return Pair(col, badge)
    }

    private var activeBoosterPrompt: String? = null

    fun setBoosterPrompt(mode: String?) {
        activeBoosterPrompt = mode
        val dp = resources.displayMetrics.density
        fun d(v: Int) = (v * dp).toInt()
        if (mode != null) {
            val textLabel = when (mode) {
                "SHEARS" -> "Tap any bud, bramble, dewdrop, or bee to use Shears (tap button again to cancel)"
                "SUNBEAM_FLUTE" -> "Tap any row to bloom across it with Sunbeam (tap button again to cancel)"
                else -> "Select a soil plot"
            }
            levelTitle.text = textLabel
            levelTitle.setTextColor(Color.parseColor("#3B1E05"))
            levelTitle.background = GradientDrawable().apply {
                cornerRadius = d(10).toFloat()
                setColor(Color.parseColor("#FDE047"))
                setStroke(d(1), Color.parseColor("#B45309"))
            }
        } else {
            val s = currentSession
            levelTitle.text = if (s != null) {
                when {
                    s.bonusReachNextLoop > 0 -> "Lv ${s.level.id} · ${s.level.chapter} (+${s.bonusReachNextLoop} Dew reach)"
                    s.level.unlockNote.isNotEmpty() -> "Lv ${s.level.id} · ${s.level.unlockNote}"
                    else -> "Lv ${s.level.id} · ${s.level.title}"
                }
            } else {
                "Level 1"
            }
            levelTitle.setTextColor(Color.parseColor("#E8F3E4"))
            levelTitle.background = GradientDrawable().apply {
                cornerRadius = d(10).toFloat()
                setColor(Color.argb(190, 22, 40, 26))
                setStroke(d(1), Color.argb(140, 69, 107, 75))
            }
        }
    }

    fun bindBloomboundSession(
        session: BloomboundSession,
        shears: Int = 3,
        sunbeam: Int = 2,
        bees: Int = 2,
        dew: Int = 2
    ) {
        this.currentSession = session
        val dp = resources.displayMetrics.density
        fun d(v: Int) = (v * dp).toInt()

        background = GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            when (session.level.world) {
                2 -> intArrayOf(Color.parseColor("#343A1C"), Color.parseColor("#3F4521"), Color.parseColor("#222712"))
                3 -> intArrayOf(Color.parseColor("#3D2024"), Color.parseColor("#4B262B"), Color.parseColor("#261215"))
                4 -> intArrayOf(Color.parseColor("#13383B"), Color.parseColor("#17464A"), Color.parseColor("#0C2427"))
                5 -> intArrayOf(Color.parseColor("#192F3B"), Color.parseColor("#203D4B"), Color.parseColor("#101E28"))
                else -> intArrayOf(Color.parseColor("#233B27"), Color.parseColor("#2C472F"), Color.parseColor("#1D3120"))
            }
        )

        val maxSpan = BloomboundEngine.getEffectiveMaxLoopSpan(session)
        if (activeBoosterPrompt == null) {
            levelTitle.text = when {
                session.bonusReachNextLoop > 0 -> "Lv ${session.level.id} · ${session.level.chapter} (+${session.bonusReachNextLoop} Dew reach)"
                session.level.unlockNote.isNotEmpty() -> "Lv ${session.level.id} · ${session.level.unlockNote}"
                else -> "Lv ${session.level.id} · ${session.level.title}"
            }
        }

        loopsDial.text = "${session.loopsRemaining}"
        if (session.loopsRemaining <= 2) {
            loopsDial.setTextColor(Color.parseColor("#FFFDF7"))
            loopsDial.background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#F87171"), Color.parseColor("#991B1B"))
            ).apply {
                cornerRadius = d(14).toFloat()
                setStroke(d(2), Color.parseColor("#FECACA"))
            }
        } else {
            loopsDial.setTextColor(Color.parseColor("#3B1E05"))
            loopsDial.background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#FFE680"), Color.parseColor("#C66F08"))
            ).apply {
                cornerRadius = d(14).toFloat()
                setStroke(d(2), Color.parseColor("#FFFDF7"))
            }
        }

        vineText.text = "${session.vineRemaining} Vine"
        reachCapText.text = "max $maxSpan"
        scoreText.text = "${session.score}"

        scoreStarGauge.update(session.score, session.level.starScores)
        vineHydrationBar.update(session.vineRemaining, session.maxVineBudget)

        shearsBadge.text = "$shears"
        sunbeamBadge.text = "$sunbeam"
        beeBadge.text = "$bees"
        dewBadge.text = "$dew"

        goalsContainer.removeAllViews()
        for (goal in session.goals) {
            val goalBadge = TextView(context).apply {
                val rem = (goal.target - goal.current).coerceAtLeast(0)
                val icon = when (goal.type) {
                    GoalType.COLLECT_FLOWER -> goal.flowerType?.symbol ?: "🌸"
                    GoalType.CLEAR_WEEDS -> "🌿"
                    GoalType.BREAK_POTS -> "🪵"
                    GoalType.REACH_SCORE -> "🏆"
                }
                text = if (rem == 0) "$icon ✓" else "$icon $rem"
                textSize = 12f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(if (rem == 0) Color.parseColor("#FFFDF7") else Color.parseColor("#2A1A0B"))
                background = GradientDrawable(
                    GradientDrawable.Orientation.TOP_BOTTOM,
                    if (rem == 0) {
                        intArrayOf(Color.parseColor("#2F7D46"), Color.parseColor("#1D542E"))
                    } else {
                        intArrayOf(Color.parseColor("#FFFDF7"), Color.parseColor("#EFE2CA"))
                    }
                ).apply {
                    cornerRadius = d(10).toFloat()
                    setStroke(d(1), if (rem == 0) Color.parseColor("#86EFAC") else Color.parseColor("#C9A773"))
                }
                setPadding(d(8), d(3), d(8), d(3))
            }
            goalsContainer.addView(goalBadge, LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                marginStart = d(3)
                marginEnd = d(3)
            })
        }

        boardCanvas.bindSession(session)
    }

    private class ScoreStarGaugeView(context: Context) : View(context) {
        private var score: Int = 0
        private var starScores: Triple<Int, Int, Int> = Triple(1000, 2000, 3000)

        private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
        private val starPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textAlign = Paint.Align.CENTER
            isFakeBoldText = true
        }
        private val rectF = RectF()

        fun update(newScore: Int, thresholds: Triple<Int, Int, Int>) {
            this.score = newScore
            this.starScores = thresholds
            invalidate()
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val dp = resources.displayMetrics.density
            val w = width.toFloat()
            val h = height.toFloat()
            if (w <= 0f || h <= 0f) return

            val padRight = 8f * dp
            val trackLeft = 2f * dp
            val trackRight = w - padRight
            val trackW = (trackRight - trackLeft).coerceAtLeast(1f)
            val barH = 9f * dp
            val cy = h * 0.5f

            // Track
            rectF.set(trackLeft, cy - barH * 0.5f, trackRight, cy + barH * 0.5f)
            fillPaint.color = Color.parseColor("#150B04")
            canvas.drawRoundRect(rectF, barH * 0.5f, barH * 0.5f, fillPaint)
            strokePaint.color = Color.parseColor("#6E4A28")
            strokePaint.strokeWidth = 1f * dp
            canvas.drawRoundRect(rectF, barH * 0.5f, barH * 0.5f, strokePaint)

            // Golden honey fill
            val maxS = starScores.third.coerceAtLeast(1)
            val frac = (score.toFloat() / maxS).coerceIn(0f, 1f)
            if (frac > 0.01f) {
                val fillRight = (trackLeft + trackW * frac).coerceAtLeast(trackLeft + barH)
                rectF.set(trackLeft, cy - barH * 0.5f, fillRight, cy + barH * 0.5f)
                fillPaint.shader = LinearGradient(
                    trackLeft, 0f, fillRight, 0f,
                    intArrayOf(Color.parseColor("#D97706"), Color.parseColor("#FBBF24"), Color.parseColor("#FEF08A")),
                    null, Shader.TileMode.CLAMP
                )
                canvas.drawRoundRect(rectF, barH * 0.5f, barH * 0.5f, fillPaint)
                fillPaint.shader = null
            }

            // 3 Beveled Star Milestone Medallions
            val thresholds = intArrayOf(starScores.first, starScores.second, starScores.third)
            val nodeR = 7f * dp
            for (th in thresholds) {
                val pos = trackLeft + trackW * (th.toFloat() / maxS).coerceIn(0.15f, 1f)
                val earned = score >= th
                if (earned) {
                    fillPaint.shader = LinearGradient(
                        pos, cy - nodeR, pos, cy + nodeR,
                        Color.parseColor("#FDE047"), Color.parseColor("#CA8A04"),
                        Shader.TileMode.CLAMP
                    )
                } else {
                    fillPaint.color = Color.parseColor("#3C2512")
                }
                canvas.drawCircle(pos, cy, nodeR, fillPaint)
                fillPaint.shader = null

                strokePaint.color = if (earned) Color.parseColor("#FFFDF7") else Color.parseColor("#8A613B")
                strokePaint.strokeWidth = 1.2f * dp
                canvas.drawCircle(pos, cy, nodeR, strokePaint)

                starPaint.color = if (earned) Color.parseColor("#FFFDF7") else Color.parseColor("#8C6D4D")
                starPaint.textSize = 9f * dp
                canvas.drawText(if (earned) "★" else "☆", pos, cy + 3.2f * dp, starPaint)
            }
        }
    }

    private class VineHydrationBarView(context: Context) : View(context) {
        private var current = 42
        private var max = 42
        private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
        private val rectF = RectF()

        fun update(cur: Int, maxVal: Int) {
            this.current = cur
            this.max = maxVal.coerceAtLeast(1)
            invalidate()
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val dp = resources.displayMetrics.density
            val w = width.toFloat()
            val h = height.toFloat()
            if (w <= 0f || h <= 0f) return

            val r = h * 0.5f
            rectF.set(0f, 0f, w, h)
            fillPaint.color = Color.parseColor("#150B04")
            canvas.drawRoundRect(rectF, r, r, fillPaint)

            val frac = (current.toFloat() / max).coerceIn(0f, 1f)
            if (frac > 0.01f) {
                val fillW = (w * frac).coerceAtLeast(h)
                rectF.set(0f, 0f, fillW, h)
                fillPaint.shader = LinearGradient(
                    0f, 0f, fillW, 0f,
                    if (current <= 8) {
                        intArrayOf(Color.parseColor("#DC2626"), Color.parseColor("#F87171"))
                    } else {
                        intArrayOf(Color.parseColor("#16A34A"), Color.parseColor("#4ADE80"), Color.parseColor("#BBF7D0"))
                    },
                    null, Shader.TileMode.CLAMP
                )
                canvas.drawRoundRect(rectF, r, r, fillPaint)
                fillPaint.shader = null
            }

            // Glass tube top glint
            fillPaint.color = Color.argb(72, 255, 255, 255)
            rectF.set(4f * dp, 1.5f * dp, (w - 4f * dp).coerceAtLeast(4f * dp), 3.2f * dp)
            canvas.drawRoundRect(rectF, 2f * dp, 2f * dp, fillPaint)

            strokePaint.color = Color.parseColor("#5A4632")
            strokePaint.strokeWidth = 1f * dp
            rectF.set(0f, 0f, w, h)
            canvas.drawRoundRect(rectF, r, r, strokePaint)
        }
    }
}

