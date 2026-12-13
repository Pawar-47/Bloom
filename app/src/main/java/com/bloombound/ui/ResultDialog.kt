package com.bloombound.ui

import android.app.Dialog
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import com.bloombound.R

object ResultDialog {

    fun showVictory(
        context: Context,
        levelNumber: Int,
        levelTitle: String,
        bloomedCount: Int,
        loopsRemaining: Int,
        vineRemaining: Int,
        stars: Int,
        hasNextLevel: Boolean,
        nextLabel: String = "Next Level",
        chapterName: String = "",
        nextUnlockNote: String = "",
        isZen: Boolean = false,
        onNextLevel: () -> Unit,
        onReplay: () -> Unit,
        onLevelSelect: () -> Unit
    ): Dialog {
        val dp = context.resources.displayMetrics.density
        fun d(v: Int) = (v * dp).toInt()

        val dialog = Dialog(context)
        val root = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#FAF4E8"), Color.parseColor("#EAE0CC"))
            ).apply {
                cornerRadius = 24f * dp
                setStroke(d(3), Color.parseColor("#D9AA4E"))
            }
            setPadding(d(24), d(20), d(24), d(22))
        }

        // Carved Timber Top Banner Crest
        root.addView(TextView(context).apply {
            text = "Level $levelNumber Complete"
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#FFF8E6"))
            setPadding(d(18), d(6), d(18), d(6))
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#6B3F1D"), Color.parseColor("#42230D"))
            ).apply {
                cornerRadius = 14f * dp
                setStroke(d(2), Color.parseColor("#F2C96B"))
            }
            elevation = d(4).toFloat()
        })

        root.addView(TextView(context).apply {
            text = "Garden Awakened"
            textSize = 27f
            typeface = Typeface.create("serif", Typeface.BOLD)
            setTextColor(Color.parseColor("#1F3A26"))
            setPadding(0, d(10), 0, d(2))
        })

        root.addView(TextView(context).apply {
            text = levelTitle
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#5A6D5B"))
            setPadding(0, 0, 0, d(6))
        })

        if (chapterName.isNotEmpty()) {
            val stage = ((levelNumber - 1) % 5) + 1
            root.addView(TextView(context).apply {
                text = "$chapterName · Stage $stage/5"
                textSize = 11f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(Color.parseColor("#3B523F"))
                setPadding(d(12), d(4), d(12), d(4))
                background = GradientDrawable().apply {
                    cornerRadius = 10f * dp
                    setColor(Color.parseColor("#E7DEC9"))
                    setStroke(d(1), Color.parseColor("#CDBEAA"))
                }
            }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = d(10)
            })
        }

        // 3 Sculpted Gold Stars (center star larger)
        val starRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, d(14))
        }
        for (s in 1..3) {
            val earned = s <= stars
            starRow.addView(TextView(context).apply {
                text = if (earned) "★" else "☆"
                textSize = if (s == 2) 44f else 34f
                setTextColor(if (earned) Color.parseColor("#FBBF24") else Color.parseColor("#C7BFA9"))
                setPadding(d(6), 0, d(6), 0)
            })
        }
        root.addView(starRow)

        // Recessed Dark-Oak Scoreboard Plaque
        val statsCard = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#3A2210"), Color.parseColor("#261408"))
            ).apply {
                setStroke(d(2), Color.parseColor("#9B6D3D"))
                cornerRadius = 16f * dp
            }
            setPadding(d(10), d(12), d(10), d(12))
        }

        fun addStat(value: String, label: String, valueColor: Int, showDivider: Boolean) {
            val col = LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
            }
            col.addView(TextView(context).apply {
                text = value
                textSize = 18f
                typeface = Typeface.create("serif", Typeface.BOLD)
                setTextColor(valueColor)
                gravity = Gravity.CENTER
            })
            col.addView(TextView(context).apply {
                text = label
                textSize = 9.5f
                letterSpacing = 0.06f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(Color.parseColor("#D8B98D"))
                gravity = Gravity.CENTER
            })
            statsCard.addView(col, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            if (showDivider) {
                statsCard.addView(View(context).apply {
                    setBackgroundColor(Color.parseColor("#694424"))
                }, LinearLayout.LayoutParams((1 * dp).toInt().coerceAtLeast(1), d(30)))
            }
        }

        addStat("$bloomedCount", "SCORE", Color.parseColor("#FEF08A"), true)
        addStat(if (isZen) "∞" else "$loopsRemaining", "LOOPS LEFT", Color.parseColor("#FCD34D"), true)
        addStat(if (isZen) "∞" else "$vineRemaining", "VINE LEFT", Color.parseColor("#86EFAC"), false)

        root.addView(statsCard, LinearLayout.LayoutParams(d(276), ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            bottomMargin = if (nextUnlockNote.isNotEmpty()) d(12) else d(18)
        })

        if (nextUnlockNote.isNotEmpty()) {
            root.addView(TextView(context).apply {
                text = "✨ Next Garden: $nextUnlockNote"
                textSize = 11.5f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(Color.parseColor("#215A32"))
                setPadding(d(12), d(8), d(12), d(8))
                background = GradientDrawable().apply {
                    cornerRadius = 12f * dp
                    setColor(Color.parseColor("#E3EFE0"))
                    setStroke(d(1), Color.parseColor("#8BB58E"))
                }
            }, LinearLayout.LayoutParams(d(276), ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = d(14)
            })
        }

        if (hasNextLevel) {
            val nextBtn = Button(context).apply {
                text = if (nextLabel == "Next Level") "Next Garden" else nextLabel
                isAllCaps = false
                textSize = 15.5f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(Color.parseColor("#FFFDF7"))
                background = GradientDrawable(
                    GradientDrawable.Orientation.TOP_BOTTOM,
                    intArrayOf(Color.parseColor("#49A55E"), Color.parseColor("#246936"))
                ).apply {
                    cornerRadius = 15f * dp
                    setStroke(d(2), Color.parseColor("#A7F3D0"))
                }
                elevation = d(4).toFloat()
                setOnClickListener {
                    dialog.dismiss()
                    onNextLevel()
                }
            }
            root.addView(nextBtn, LinearLayout.LayoutParams(d(276), d(48)).apply { bottomMargin = d(10) })
        }

        val replayBtn = Button(context).apply {
            text = "Replay"
            isAllCaps = false
            textSize = 14f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#3B220B"))
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#FAF2E1"), Color.parseColor("#E0CEAC"))
            ).apply {
                cornerRadius = 14f * dp
                setStroke(d(2), Color.parseColor("#FFFDF7"))
            }
            setOnClickListener {
                dialog.dismiss()
                onReplay()
            }
        }
        root.addView(replayBtn, LinearLayout.LayoutParams(d(276), d(46)).apply { bottomMargin = d(10) })

        val levelsBtn = Button(context).apply {
            text = "Garden Trail"
            isAllCaps = false
            textSize = 14f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#3B220B"))
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#FAF2E1"), Color.parseColor("#E0CEAC"))
            ).apply {
                cornerRadius = 14f * dp
                setStroke(d(2), Color.parseColor("#FFFDF7"))
            }
            setOnClickListener {
                dialog.dismiss()
                onLevelSelect()
            }
        }
        root.addView(levelsBtn, LinearLayout.LayoutParams(d(276), d(46)))

        dialog.setContentView(root)
        dialog.window?.setBackgroundDrawableResource(android.R.color.transparent)
        dialog.setCancelable(false)
        dialog.show()
        return dialog
    }

    fun showFailure(
        context: Context,
        levelNumber: Int,
        bloomedCount: Int,
        requiredCount: Int,
        reasonText: String,
        onRetry: () -> Unit,
        onLevelSelect: () -> Unit
    ): Dialog {
        val dp = context.resources.displayMetrics.density
        fun d(v: Int) = (v * dp).toInt()

        val dialog = Dialog(context)
        val root = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setBackgroundResource(R.drawable.bg_panel_cream)
            setPadding(d(24), d(24), d(24), d(22))
        }

        root.addView(TextView(context).apply {
            text = "LEVEL $levelNumber"
            textSize = 11f
            letterSpacing = 0.08f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#B4473A"))
        })

        root.addView(TextView(context).apply {
            text = "Out of Vines"
            textSize = 25f
            typeface = Typeface.create("serif", Typeface.BOLD)
            setTextColor(Color.parseColor("#1B3724"))
            setPadding(0, d(4), 0, d(8))
        })

        root.addView(TextView(context).apply {
            text = "$reasonText You bloomed $bloomedCount of $requiredCount flowers."
            textSize = 14f
            setTextColor(Color.parseColor("#4B6955"))
            gravity = Gravity.CENTER
            setLineSpacing(0f, 1.25f)
            setPadding(0, 0, 0, d(18))
        })

        val retryBtn = Button(context).apply {
            text = "Retry Level"
            isAllCaps = false
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.WHITE)
            setBackgroundResource(R.drawable.bg_button_primary)
            setOnClickListener {
                dialog.dismiss()
                onRetry()
            }
        }
        root.addView(retryBtn, LinearLayout.LayoutParams(d(268), d(48)).apply { bottomMargin = d(10) })

        val levelsBtn = Button(context).apply {
            text = "Level Selection"
            isAllCaps = false
            textSize = 14f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#385341"))
            setBackgroundResource(R.drawable.bg_button_secondary)
            setOnClickListener {
                dialog.dismiss()
                onLevelSelect()
            }
        }
        root.addView(levelsBtn, LinearLayout.LayoutParams(d(268), d(46)))

        dialog.setContentView(root)
        dialog.window?.setBackgroundDrawableResource(android.R.color.transparent)
        dialog.setCancelable(false)
        dialog.show()
        return dialog
    }
}
