package com.iveditor.media

import kotlin.math.roundToInt

internal object ArVideoPlan {
    const val MAX_MS = 5000L
    const val FRAME_MS = 100L
    const val FPS = 10
    const val MAX_SIDE = 960
    data class Plan(val durationMs: Long, val count: Int, val width: Int, val height: Int) {
        fun timeUs(index: Int): Long {
            require(index in 0 until count)
            return (index * FRAME_MS + FRAME_MS / 2) * 1000
        }
    }
    fun create(duration: Long, width: Int, height: Int, rotation: Int): Plan {
        require(duration >= 1000L) { "Record at least one second." }
        require(width > 0 && height > 0 && width.toLong()*height <= 8_847_360L) { "Unsupported recording dimensions." }
        require(rotation in listOf(0,90,180,270)) { "Unsupported video rotation." }
        val w = if (rotation == 90 || rotation == 270) height else width
        val h = if (rotation == 90 || rotation == 270) width else height
        val scale = minOf(1.0, MAX_SIDE.toDouble()/maxOf(w,h))
        fun even(n: Int) = ((n*scale/2).roundToInt()*2).coerceIn(2,MAX_SIDE)
        val outW = even(w); val outH = even(h)
        require(outW >= 32 && outH >= 32) { "Video dimensions are too small." }
        val ms = minOf(duration, MAX_MS)/FRAME_MS*FRAME_MS
        return Plan(ms,(ms/FRAME_MS).toInt(),outW,outH)
    }
}
