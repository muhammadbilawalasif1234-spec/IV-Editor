package com.iveditor.media

import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.exp

internal enum class ArFilter(val label: String) {
    NONE("None"), SUNGLASSES("Sunglasses"), HEART_GLASSES("Heart glasses"),
    DOG("Dog"), CROWN("Crown"), MASK("Mask"), CHEEK_HEARTS("Cheek hearts"), CAT("Cat"),
    ROUND_GLASSES("Round glasses"), STAR_CROWN("Star crown"), NEON_MASK("Neon mask");
    companion object { fun fromName(name: String?) = entries.firstOrNull { it.name == name } ?: NONE }
}

/** Coordinates in preview pixels. Local accessory units are multiples of inter-eye distance. */
internal object ArFilterGeometry {
    data class Pose(val x: Float, val y: Float, val scale: Float, val angle: Float)
    data class Tracked(val pose: Pose, val timeMs: Long)
    fun pose(eyes: LiveFaceGeometry.EyeGuide?, width: Int, height: Int): Pose? {
        if (eyes == null || !LiveFaceGeometry.visible(eyes.first,width,height) ||
            !LiveFaceGeometry.visible(eyes.second,width,height) || !eyes.center.valid() ||
            !eyes.distance.isFinite() || eyes.distance < 8f || !eyes.angleDegrees.isFinite() ||
            abs(eyes.angleDegrees) > 75f) return null
        return Pose(eyes.center.x, eyes.center.y, eyes.distance, eyes.angleDegrees)
    }
    fun previewPose(eyes: LiveFaceGeometry.EyeGuide?, face: LiveFaceGeometry.Box, width: Int, height: Int): Pose? {
        pose(eyes, width, height)?.let { return it }
        val box = LiveFaceGeometry.clipped(face, width, height) ?: return null
        val faceWidth = box.right - box.left
        val faceHeight = box.bottom - box.top
        if (faceWidth < 24f || faceHeight < 32f) return null
        val centerX = (box.left + box.right) / 2f
        val eyeY = box.top + faceHeight * .38f
        val halfEyeDistance = faceWidth * .195f
        return pose(
            LiveFaceGeometry.eyeGuide(
                LiveFaceGeometry.Point(centerX - halfEyeDistance, eyeY),
                LiveFaceGeometry.Point(centerX + halfEyeDistance, eyeY),
            ),
            width,
            height,
        )
    }
    // Do not carry stale poses over a disappearance, resize, camera switch or large jump.
    fun smooth(previous: Tracked?, current: Pose, timeMs: Long): Tracked {
        if (previous == null || timeMs <= previous.timeMs || timeMs - previous.timeMs > 300L) return Tracked(current,timeMs)
        val old = previous.pose
        if (hypot((current.x-old.x).toDouble(), (current.y-old.y).toDouble()) > current.scale * .75 ||
            current.scale / old.scale !in .65f..1.55f || abs(current.angle-old.angle) > 40f) return Tracked(current,timeMs)
        val a = (1.0-exp(-(timeMs-previous.timeMs)/65.0)).toFloat().coerceIn(.25f, .9f)
        fun blend(x: Float, y: Float) = x+(y-x)*a
        return Tracked(Pose(blend(old.x,current.x),blend(old.y,current.y),blend(old.scale,current.scale),blend(old.angle,current.angle)),timeMs)
    }
    fun next(previous: Map<Int, Tracked>, current: List<Pair<Int?, Pose>>, timeMs: Long): Pair<Map<Int, Tracked>, List<Pose>> {
        val next = mutableMapOf<Int, Tracked>()
        val counts = current.mapNotNull { it.first }.groupingBy { it }.eachCount()
        val poses = current.map { (id, pose) ->
            if (id == null || counts[id] != 1) pose else smooth(previous[id], pose,timeMs).also { next[id]=it }.pose
        }
        return next to poses
    }
}
