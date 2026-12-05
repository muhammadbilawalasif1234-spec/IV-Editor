package com.iveditor.media

import kotlin.math.floor
import kotlin.math.roundToInt

/** Pure mask and alpha math; no Android dependency. Coordinates are pixel centers. */
internal object BackgroundMaskMath {
    const val SIDE = 320
    fun normalize(raw: FloatArray): FloatArray {
        require(raw.size == SIDE*SIDE && raw.all { it.isFinite() }) { "Invalid AI mask." }
        val low=raw.minOrNull()!!; val high=raw.maxOrNull()!!
        require(high-low > 1e-6f) { "AI could not identify a clear subject. Try another image." }
        return FloatArray(raw.size) { ((raw[it]-low)/(high-low)).coerceIn(0f,1f) }
    }
    fun sample(mask: FloatArray, x: Int, y: Int, w: Int, h: Int): Float {
        val fx=((x+0.5)*SIDE/w-0.5).coerceIn(0.0,(SIDE-1).toDouble())
        val fy=((y+0.5)*SIDE/h-0.5).coerceIn(0.0,(SIDE-1).toDouble())
        val ix=floor(fx).toInt(); val iy=floor(fy).toInt()
        val nx=(ix+1).coerceAtMost(SIDE-1); val ny=(iy+1).coerceAtMost(SIDE-1)
        val dx=(fx-ix).toFloat(); val dy=(fy-iy).toFloat()
        return (mask[iy*SIDE+ix]*(1-dx)+mask[iy*SIDE+nx]*dx)*(1-dy)+
            (mask[ny*SIDE+ix]*(1-dx)+mask[ny*SIDE+nx]*dx)*dy
    }
    fun cutout(pixel: Int, mask: Float): Int {
        val alpha=((pixel ushr 24)*mask.coerceIn(0f,1f)).roundToInt()
        return if(alpha==0) 0 else (alpha shl 24) or (pixel and 0x00ffffff)
    }
    fun overOpaque(foreground: Int, background: Int): Int {
        val a=foreground ushr 24
        fun channel(shift:Int): Int = (((foreground ushr shift and 255)*a+(background ushr shift and 255)*(255-a)+127)/255)
        return (255 shl 24) or (channel(16) shl 16) or (channel(8) shl 8) or channel(0)
    }
}
