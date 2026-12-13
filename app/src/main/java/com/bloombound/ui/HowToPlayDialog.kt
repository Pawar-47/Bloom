package com.bloombound.ui

import android.app.Dialog
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import com.bloombound.R

object HowToPlayDialog {

    fun show(context: Context): Dialog {
        val dp = context.resources.displayMetrics.density
        fun d(v: Int) = (v * dp).toInt()

        val dialog = Dialog(context)
        val root = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_panel_cream)
            setPadding(d(22), d(22), d(22), d(20))
        }

        root.addView(TextView(context).apply {
            text = "Botanical Field Guide"
            textSize = 23f
            typeface = Typeface.create("serif", Typeface.BOLD)
            setTextColor(Color.parseColor("#1F3A26"))
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, d(14))
        })

        fun addRule(badgeText: String, badgeBg: String, badgeStroke: String, badgeFg: String, title: String, body: String) {
            val row = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, d(6), 0, d(8))
            }

            val badge = TextView(context).apply {
                text = badgeText
                textSize = 13f
                typeface = Typeface.DEFAULT_BOLD
                gravity = Gravity.CENTER
                setTextColor(Color.parseColor(badgeFg))
                background = GradientDrawable().apply {
                    cornerRadius = d(10).toFloat()
                    setColor(Color.parseColor(badgeBg))
                    setStroke(d(1), Color.parseColor(badgeStroke))
                }
            }
            row.addView(badge, LinearLayout.LayoutParams(d(38), d(38)).apply {
                marginEnd = d(12)
            })

            val textCol = LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
            }
            textCol.addView(TextView(context).apply {
                text = title
                textSize = 14f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(Color.parseColor("#1F3A26"))
            })
            textCol.addView(TextView(context).apply {
                text = body
                textSize = 12.5f
                setTextColor(Color.parseColor("#445946"))
            })
            row.addView(textCol, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            root.addView(row)
        }

        addRule(
            "8", "#EAF3E5", "#9EC09E", "#2E6B3E",
            "Max Vine Reach Per Loop",
            "Drag along trellis edges and close back at your root peg. Each loop stretches up to 8–12 edges, rewarding smart compact shapes."
        )
        addRule(
            "☀️", "#FAF4E4", "#DDD0B6", "#9A6814",
            "Solar Surges & Grafted Conduits",
            "Enclose 3+ flowers of one species to surge outward into adjacent sleeping buds. Already-bloomed flowers stay open and fuel species surges."
        )
        addRule(
            "◎", "#F7EBD5", "#D9941E", "#92400E",
            "Heirloom Husks",
            "Gold-ringed buds have double husks—awaken them twice, hit them with a dew splash, or trigger a Solar Surge."
        )
        addRule(
            "💧", "#EAF6FB", "#BBDCE8", "#185E7A",
            "Spring Dewdrops",
            "Enclosing a dewdrop adds +6 vine hydration, +2 reach on your next loop, and splashes neighboring briars."
        )
        addRule(
            "🐝", "#FFFBEB", "#EAB308", "#854D0E",
            "Bumblebees & Briars",
            "Free bees to pollinate 3 distant buds. Cleanse thorny briars by enclosing 2+ Sunflowers or Clovers alongside them."
        )

        val okBtn = Button(context).apply {
            text = "Back to Garden"
            isAllCaps = false
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.WHITE)
            setBackgroundResource(R.drawable.bg_button_primary)
            setOnClickListener { dialog.dismiss() }
        }
        root.addView(okBtn, LinearLayout.LayoutParams(d(280), d(48)).apply {
            topMargin = d(14)
        })

        dialog.setContentView(root)
        dialog.window?.setBackgroundDrawableResource(android.R.color.transparent)
        dialog.show()
        return dialog
    }
}
