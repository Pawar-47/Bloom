package com.bloombound.ui

import android.app.Dialog
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.Switch
import android.widget.TextView
import com.bloombound.R

object PauseDialog {

    fun show(
        context: Context,
        levelNumber: Int,
        levelTitle: String,
        soundEnabled: Boolean,
        musicEnabled: Boolean,
        hapticsEnabled: Boolean,
        onToggleSound: (Boolean) -> Unit,
        onToggleMusic: (Boolean) -> Unit,
        onToggleHaptics: (Boolean) -> Unit,
        onResume: () -> Unit,
        onRestart: () -> Unit,
        onLevelSelect: () -> Unit
    ): Dialog {
        val dp = context.resources.displayMetrics.density
        fun d(v: Int) = (v * dp).toInt()

        val dialog = Dialog(context)
        val root = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_panel_cream)
            setPadding(d(24), d(22), d(24), d(22))
        }

        root.addView(TextView(context).apply {
            text = "LEVEL $levelNumber · ${levelTitle.uppercase()}"
            textSize = 11f
            letterSpacing = 0.08f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#4B6955"))
            gravity = Gravity.CENTER
        })

        root.addView(TextView(context).apply {
            text = "Paused"
            textSize = 25f
            typeface = Typeface.create("serif", Typeface.BOLD)
            setTextColor(Color.parseColor("#1B3724"))
            gravity = Gravity.CENTER
            setPadding(0, d(4), 0, d(14))
        })

        val sfxSwitch = Switch(context).apply {
            text = "Sound Effects"
            isChecked = soundEnabled
            textSize = 15f
            setTextColor(Color.parseColor("#233F2C"))
            setOnCheckedChangeListener { _, checked -> onToggleSound(checked) }
        }
        root.addView(sfxSwitch, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, d(44)))

        val musicSwitch = Switch(context).apply {
            text = "Garden Ambience"
            isChecked = musicEnabled
            textSize = 15f
            setTextColor(Color.parseColor("#233F2C"))
            setOnCheckedChangeListener { _, checked -> onToggleMusic(checked) }
        }
        root.addView(musicSwitch, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, d(44)))

        val hapticsSwitch = Switch(context).apply {
            text = "Haptic Feedback"
            isChecked = hapticsEnabled
            textSize = 15f
            setTextColor(Color.parseColor("#233F2C"))
            setOnCheckedChangeListener { _, checked -> onToggleHaptics(checked) }
        }
        root.addView(hapticsSwitch, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, d(44)).apply {
            bottomMargin = d(16)
        })

        fun addBtn(label: String, primary: Boolean, action: () -> Unit) {
            val btn = Button(context).apply {
                text = label
                isAllCaps = false
                textSize = 15f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(if (primary) Color.WHITE else Color.parseColor("#213F2B"))
                setBackgroundResource(if (primary) R.drawable.bg_button_primary else R.drawable.bg_button_secondary)
                setOnClickListener {
                    dialog.dismiss()
                    action()
                }
            }
            root.addView(btn, LinearLayout.LayoutParams(d(268), d(48)).apply {
                bottomMargin = d(10)
            })
        }

        addBtn("Resume", true, onResume)
        addBtn("Restart Level", false, onRestart)
        addBtn("Level Selection", false, onLevelSelect)

        dialog.setContentView(root)
        dialog.window?.setBackgroundDrawableResource(android.R.color.transparent)
        dialog.setCancelable(true)
        dialog.setOnCancelListener { onResume() }
        dialog.show()
        return dialog
    }
}
