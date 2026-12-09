package com.iveditor.media

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Outline
import android.graphics.drawable.Drawable
import android.text.TextUtils
import android.view.Gravity
import android.view.View
import android.view.ViewOutlineProvider
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/** A labelled circular preview with no Android Button background, tint or inset. */
internal class ArPreviewTile(
    context: Context,
    label: String,
    artwork: Drawable,
    diameterDp: Int,
    onTap: () -> Unit,
) : LinearLayout(context) {
    private fun dp(n: Int) = (n * resources.displayMetrics.density + .5f).toInt()

    init {
        orientation = VERTICAL
        gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
        minimumWidth = dp(48)
        minimumHeight = dp(48)
        isClickable = true
        isFocusable = true
        contentDescription = label
        setPadding(dp(2), dp(3), dp(2), dp(3))
        background = null
        addView(ImageView(context).apply {
            setImageDrawable(artwork)
            scaleType = ImageView.ScaleType.FIT_CENTER
            imageTintList = null
            background = null
            setDuplicateParentStateEnabled(true)
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            outlineProvider = object : ViewOutlineProvider() {
                override fun getOutline(view: View, outline: Outline) {
                    outline.setOval(0, 0, view.width, view.height)
                }
            }
            clipToOutline = true
        }, LayoutParams(dp(diameterDp), dp(diameterDp)))
        addView(TextView(context).apply {
            text = label
            textSize = 10f
            gravity = Gravity.CENTER
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            setDuplicateParentStateEnabled(true)
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            setTextColor(ColorStateList(
                arrayOf(intArrayOf(-android.R.attr.state_enabled), intArrayOf(android.R.attr.state_selected), intArrayOf()),
                intArrayOf(Color.rgb(147, 166, 158), Color.rgb(142, 248, 214), Color.WHITE),
            ))
        }, LayoutParams(-1, -2).apply { topMargin = dp(3) })
        setOnClickListener { onTap() }
    }

    override fun getAccessibilityClassName(): CharSequence = "android.widget.Button"
}
