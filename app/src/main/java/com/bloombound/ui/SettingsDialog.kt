package com.bloombound.ui

import android.app.Dialog
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.Switch
import android.widget.TextView
import com.bloombound.R

object SettingsDialog {

    fun show(
        context: Context,
        soundEnabled: Boolean,
        musicEnabled: Boolean,
        hapticsEnabled: Boolean,
        onToggleSound: (Boolean) -> Unit,
        onToggleMusic: (Boolean) -> Unit,
        onToggleHaptics: (Boolean) -> Unit
    ): Dialog {
        val dp = context.resources.displayMetrics.density
        fun d(v: Int) = (v * dp).toInt()

        val dialog = Dialog(context)
        val root = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_panel_cream)
            setPadding(d(24), d(22), d(24), d(20))
        }

        root.addView(TextView(context).apply {
            text = "Settings"
            textSize = 24f
            typeface = Typeface.create("serif", Typeface.BOLD)
            setTextColor(Color.parseColor("#1B3724"))
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, d(14))
        })

        val sfxSwitch = Switch(context).apply {
            text = "Sound Effects"
            isChecked = soundEnabled
            textSize = 15f
            setTextColor(Color.parseColor("#233F2C"))
            setOnCheckedChangeListener { _, checked -> onToggleSound(checked) }
        }
        root.addView(sfxSwitch, LinearLayout.LayoutParams(d(260), d(46)))

        val musicSwitch = Switch(context).apply {
            text = "Garden Ambience"
            isChecked = musicEnabled
            textSize = 15f
            setTextColor(Color.parseColor("#233F2C"))
            setOnCheckedChangeListener { _, checked -> onToggleMusic(checked) }
        }
        root.addView(musicSwitch, LinearLayout.LayoutParams(d(260), d(46)))

        val hapticsSwitch = Switch(context).apply {
            text = "Haptic Feedback"
            isChecked = hapticsEnabled
            textSize = 15f
            setTextColor(Color.parseColor("#233F2C"))
            setOnCheckedChangeListener { _, checked -> onToggleHaptics(checked) }
        }
        root.addView(hapticsSwitch, LinearLayout.LayoutParams(d(260), d(46)).apply {
            bottomMargin = d(12)
        })

        val versionName = try {
            context.packageManager.getPackageInfo(context.packageName, 0).versionName ?: "1.0.0"
        } catch (_: Exception) {
            "1.0.0"
        }
        root.addView(TextView(context).apply {
            text = "Bloombound v$versionName · Offline"
            textSize = 12f
            setTextColor(Color.parseColor("#6B7E6F"))
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, d(14))
        })

        val doneBtn = Button(context).apply {
            text = "Done"
            isAllCaps = false
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.WHITE)
            setBackgroundResource(R.drawable.bg_button_primary)
            setOnClickListener { dialog.dismiss() }
        }
        root.addView(doneBtn, LinearLayout.LayoutParams(d(260), d(48)))

        dialog.setContentView(root)
        dialog.window?.setBackgroundDrawableResource(android.R.color.transparent)
        dialog.show()
        return dialog
    }
}
