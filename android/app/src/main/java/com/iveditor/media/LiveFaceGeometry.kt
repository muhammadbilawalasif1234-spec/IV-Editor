package com.iveditor.media

import kotlin.math.atan2
import kotlin.math.hypot

/** Preview-space geometry only. CameraX already handles rotation and mirroring. */
internal object LiveFaceGeometry {
    data class Point(val x: Float, val y: Float) {
        fun valid() = x.isFinite() && y.isFinite()
    }
    data class Box(val left: Float, val top: Float, val right: Float, val bottom: Float)
    data class EyeGuide(val first: Point, val second: Point, val center: Point, val distance: Float, val angleDegrees: Float)

    fun clipped(box: Box, width: Int, height: Int): Box? {
        if (width <= 0 || height <= 0 || !listOf(box.left, box.top, box.right, box.bottom).all { it.isFinite() }) return null
        val l = box.left.coerceIn(0f, width.toFloat())
        val t = box.top.coerceIn(0f, height.toFloat())
        val r = box.right.coerceIn(0f, width.toFloat())
        val b = box.bottom.coerceIn(0f, height.toFloat())
        return if (r > l && b > t) Box(l, t, r, b) else null
    }

    fun visible(point: Point, width: Int, height: Int): Boolean =
        width > 0 && height > 0 && point.valid() && point.x >= 0f && point.y >= 0f && point.x < width && point.y < height

    // Sort by screen x (then y), not anatomical left/right, to support mirrored previews.
    fun eyeGuide(a: Point?, b: Point?): EyeGuide? {
        if (a == null || b == null || !a.valid() || !b.valid()) return null
        val (first, second) = if (a.x < b.x || (a.x == b.x && a.y <= b.y)) a to b else b to a
        val dx = second.x - first.x
        val dy = second.y - first.y
        val distance = hypot(dx.toDouble(), dy.toDouble()).toFloat()
        if (!distance.isFinite() || distance < 2f) return null
        return EyeGuide(first, second, Point(first.x + dx / 2, first.y + dy / 2), distance,
            Math.toDegrees(atan2(dy.toDouble(), dx.toDouble())).toFloat())
    }
}
