package com.bloombound.ui

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import com.bloombound.R

class MainMenuView(
    context: Context,
    private val onPlayClick: () -> Unit,
    private val onDailyClick: () -> Unit,
    private val onLevelSelectClick: () -> Unit,
    private val onGuideClick: () -> Unit,
    private val onSettingsClick: () -> Unit
) : FrameLayout(context) {

    private val playButton: Button

    init {
        val dp = resources.displayMetrics.density
        fun d(v: Int) = (v * dp).toInt()

        // 1. Splash Background
        val bgImage = ImageView(context).apply {
            setImageResource(R.drawable.img_game_splash)
            scaleType = ImageView.ScaleType.CENTER_CROP
        }
        addView(bgImage, LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        // Unified botanical canopy/earth scrim
        val overlay = ImageView(context).apply {
            val grad = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#991B291C"), Color.parseColor("#332C2016"), Color.parseColor("#CC231810"))
            )
            setImageDrawable(grad)
        }
        addView(overlay, LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        // 2. Top Bar: Guide & Settings
        val topActions = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.END
        }

        val guideBtn = ImageButton(context).apply {
            setImageResource(R.drawable.ic_help)
            setBackgroundResource(R.drawable.bg_button_secondary)
            contentDescription = "Field Guide"
            setPadding(d(11), d(11), d(11), d(11))
            scaleType = ImageView.ScaleType.FIT_CENTER
            setOnClickListener { onGuideClick() }
        }
        topActions.addView(guideBtn, LinearLayout.LayoutParams(d(44), d(44)).apply {
            marginEnd = d(10)
        })

        val settingsBtn = ImageButton(context).apply {
            setImageResource(R.drawable.ic_settings)
            setBackgroundResource(R.drawable.bg_button_secondary)
            contentDescription = "Settings"
            setPadding(d(11), d(11), d(11), d(11))
            scaleType = ImageView.ScaleType.FIT_CENTER
            setOnClickListener { onSettingsClick() }
        }
        topActions.addView(settingsBtn, LinearLayout.LayoutParams(d(44), d(44)))

        addView(
            topActions,
            LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                gravity = Gravity.TOP or Gravity.END
                topMargin = d(22)
                marginEnd = d(20)
            }
        )

        // 3. Center Branding & Emblem
        val centerCol = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
        }

        val emblem = ImageView(context).apply {
            setImageResource(R.drawable.img_blossom_emblem)
            scaleType = ImageView.ScaleType.CENTER_CROP
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setStroke(d(3), Color.parseColor("#EADDC8"))
            }
            clipToOutline = true
        }
        centerCol.addView(emblem, LinearLayout.LayoutParams(d(104), d(104)).apply {
            bottomMargin = d(14)
        })

        val title = TextView(context).apply {
            text = "Bloombound"
            textSize = 38f
            typeface = Typeface.create("serif", Typeface.BOLD)
            setTextColor(Color.parseColor("#FAF4E6"))
            setShadowLayer(16f, 0f, 4f, Color.parseColor("#CC140E09"))
            gravity = Gravity.CENTER
            letterSpacing = 0.03f
        }
        centerCol.addView(title)

        val subtitle = TextView(context).apply {
            text = "BOTANICAL GARDEN SAGA"
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#E6D5B6"))
            setShadowLayer(8f, 0f, 2f, Color.parseColor("#99000000"))
            gravity = Gravity.CENTER
            letterSpacing = 0.18f
        }
        centerCol.addView(subtitle, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            topMargin = d(6)
        })

        addView(
            centerCol,
            LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                gravity = Gravity.CENTER_HORIZONTAL
                topMargin = d(132)
            }
        )

        // 4. Bottom Unified Sage & Linen Buttons
        val bottomCol = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(d(24), 0, d(24), d(32))
        }

        playButton = Button(context).apply {
            text = "Play Level 1"
            isAllCaps = false
            textSize = 18f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#FAF6EE"))
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#357B49"), Color.parseColor("#265D36"))
            ).apply {
                cornerRadius = d(18).toFloat()
                setStroke(d(2), Color.parseColor("#88C094"))
            }
            elevation = d(8).toFloat()
            setOnClickListener { onPlayClick() }
        }
        bottomCol.addView(playButton, LinearLayout.LayoutParams(d(280), d(58)).apply {
            bottomMargin = d(12)
        })

        val mapButton = Button(context).apply {
            text = "Garden Trail Map"
            isAllCaps = false
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#1F3A26"))
            background = GradientDrawable().apply {
                cornerRadius = d(16).toFloat()
                setColor(Color.parseColor("#F6EFE2"))
                setStroke(d(2), Color.parseColor("#BFA886"))
            }
            setOnClickListener { onLevelSelectClick() }
        }
        bottomCol.addView(mapButton, LinearLayout.LayoutParams(d(280), d(50)).apply {
            bottomMargin = d(12)
        })

        val footerHint = TextView(context).apply {
            text = "Weave living vines · Close soil loops · Awaken the garden"
            textSize = 11.5f
            setTextColor(Color.parseColor("#EAE0CD"))
            setShadowLayer(4f, 0f, 2f, Color.BLACK)
            gravity = Gravity.CENTER
        }
        bottomCol.addView(footerHint)

        addView(
            bottomCol,
            LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                gravity = Gravity.BOTTOM
            }
        )
    }

    fun updateHighestUnlocked(levelId: Int, dailyDone: Boolean) {
        playButton.text = "Play Level $levelId"
    }
}
