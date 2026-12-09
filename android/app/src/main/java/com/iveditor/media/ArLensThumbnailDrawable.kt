package com.iveditor.media

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.drawable.Drawable
import kotlin.math.min

/** Lightweight lens thumbnail: a stylized avatar plus the SAME accessory renderer as live AR.
 * No bitmap, face image, model download or per-frame camera work is needed. */
internal class ArLensThumbnailDrawable(private val filter: ArFilter) : Drawable() {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val renderer = ArFilterRenderer()
    private val circularClip = Path().apply { addCircle(32f,32f,31f,Path.Direction.CW) }
    private val pose = ArFilterGeometry.Pose(32f, 34f, 13.2f, 0f)
    private val mint = Color.rgb(142, 248, 214)
    private val idleGradient = RadialGradient(29f, 20f, 43f,
        intArrayOf(Color.rgb(35, 104, 87), Color.rgb(12, 46, 39), Color.rgb(4, 20, 17)),
        floatArrayOf(0f, .62f, 1f), Shader.TileMode.CLAMP)
    private val selectedGradient = RadialGradient(27f, 19f, 46f,
        intArrayOf(Color.rgb(74, 167, 137), Color.rgb(22, 91, 70), Color.rgb(4, 27, 22)),
        floatArrayOf(0f, .58f, 1f), Shader.TileMode.CLAMP)
    private var drawableAlpha = 255
    private var drawableFilter: ColorFilter? = null
    private fun fill(color: Int) {
        paint.shader = null
        paint.style = Paint.Style.FILL
        paint.color = color
    }
    private fun circle(c: Canvas, x: Float, y: Float, r: Float, color: Int) {
        fill(color); c.drawCircle(x, y, r, paint)
    }
    private fun oval(c: Canvas, l: Float, t: Float, r: Float, b: Float, color: Int) {
        fill(color); c.drawOval(l, t, r, b, paint)
    }
    override fun draw(canvas: Canvas) {
        val side = min(bounds.width(), bounds.height()).toFloat()
        if (side <= 0f) return
        val saved = canvas.save()
        try {
            canvas.translate(bounds.exactCenterX() - side / 2f, bounds.exactCenterY() - side / 2f)
            canvas.scale(side / 64f, side / 64f)
            canvas.clipPath(circularClip)
            val selected = state.contains(android.R.attr.state_selected)
            val pressed = state.contains(android.R.attr.state_pressed)
            val enabled = state.contains(android.R.attr.state_enabled)
            val focused = state.contains(android.R.attr.state_focused)
            val composite = drawableAlpha != 255 || drawableFilter != null
            if (composite) {
                paint.shader = null; paint.style = Paint.Style.FILL
                paint.color = Color.WHITE; paint.alpha = drawableAlpha; paint.colorFilter = drawableFilter
                canvas.saveLayer(0f, 0f, 64f, 64f, paint)
                paint.colorFilter = null; paint.alpha = 255
            }
            // A dark outer ring remains readable on bright live footage.
            circle(canvas, 32f, 32f, 31f, Color.rgb(3, 16, 14))
            fill(Color.WHITE)
            paint.shader = if (selected || pressed) selectedGradient else idleGradient
            canvas.drawCircle(32f, 32f, 28.6f, paint)
            paint.shader = null
            // Stylized neutral avatar, not a stock photo or a different promised effect.
            oval(canvas, 17f, 16f, 47f, 51f, Color.rgb(26, 54, 53))
            oval(canvas, 17f, 32f, 23f, 41f, Color.rgb(138, 188, 173))
            oval(canvas, 41f, 32f, 47f, 41f, Color.rgb(138, 188, 173))
            oval(canvas, 20f, 20f, 44f, 51f, Color.rgb(202, 235, 222))
            oval(canvas, 20f, 19f, 44f, 28f, Color.rgb(51, 91, 83))
            circle(canvas, 25.4f, 34f, 1.45f, Color.rgb(25, 54, 50))
            circle(canvas, 38.6f, 34f, 1.45f, Color.rgb(25, 54, 50))
            oval(canvas, 30.6f, 35.5f, 33.4f, 40f, Color.rgb(141, 188, 170))
            oval(canvas, 28f, 44f, 36f, 46.4f, Color.rgb(88, 133, 119))
            if (filter == ArFilter.NONE) {
                // A recognizable no-effect symbol rather than an unadorned face.
                circle(canvas,32f,32f,24f,Color.rgb(12,46,39))
                paint.style = Paint.Style.STROKE; paint.strokeWidth = 3f; paint.color = Color.WHITE
                canvas.drawCircle(32f,32f,13f,paint)
                canvas.drawLine(23f,41f,41f,23f,paint)
                paint.style = Paint.Style.FILL
            } else renderer.draw(canvas, filter, pose)
            if (!enabled) circle(canvas, 32f, 32f, 29f, Color.argb(125, 4, 20, 17))
            paint.style = Paint.Style.STROKE
            paint.strokeWidth = if (selected || focused || pressed) 2.4f else 1.1f
            paint.color = if (selected || focused || pressed) mint else Color.rgb(83, 143, 125)
            canvas.drawCircle(32f, 32f, 29.4f, paint)
            paint.style = Paint.Style.FILL
            if (composite) canvas.restore()
        } finally { canvas.restoreToCount(saved) }
    }
    override fun isStateful() = true
    override fun onStateChange(state: IntArray): Boolean { invalidateSelf(); return true }
    override fun setAlpha(alpha: Int) { drawableAlpha = alpha.coerceIn(0, 255); invalidateSelf() }
    override fun getAlpha() = drawableAlpha
    override fun setColorFilter(colorFilter: ColorFilter?) { drawableFilter = colorFilter; invalidateSelf() }
    @Suppress("DEPRECATION")
    override fun getOpacity() = PixelFormat.TRANSLUCENT
}
