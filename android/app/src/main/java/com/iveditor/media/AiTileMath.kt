package com.iveditor.media

import kotlin.math.roundToInt

internal object AiTileMath {
    const val MAX_SIDE = 640
    const val SCALE = 3
    const val TILE = 224
    const val PAD = 16
    const val CORE = TILE - 2 * PAD
    data class Tile(val x: Int,val y: Int,val width: Int,val height: Int)
    fun tiles(w: Int,h: Int): List<Tile> {
        require(w in 1..MAX_SIDE && h in 1..MAX_SIDE) { "AI 3× requires input no larger than 640 pixels per side." }
        return (0 until h step CORE).flatMap { y ->
            (0 until w step CORE).map { x -> Tile(x,y,minOf(CORE,w-x),minOf(CORE,h-y)) }
        }
    }
    fun luminance(c: Int): Float = (0.299f*((c ushr 16) and 255)+0.587f*((c ushr 8) and 255)+0.114f*(c and 255))/255f
    // Retain the interpolated RGB chroma and alpha; replace its luminance with the network prediction.
    fun replaceLuma(c: Int,y: Float): Int {
        require(y.isFinite()) { "AI produced a non-finite pixel." }
        val d = (y.coerceIn(0f,1f)-luminance(c))*255f
        fun channel(shift: Int) = (((c ushr shift) and 255)+d).roundToInt().coerceIn(0,255)
        return (c and 0xff000000.toInt()) or (channel(16) shl 16) or (channel(8) shl 8) or channel(0)
    }
}
