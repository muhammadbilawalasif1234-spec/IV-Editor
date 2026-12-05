package com.iveditor.media

import kotlin.math.pow
import kotlin.math.roundToInt

/** Pure pixel math; independent of Android so it can be tested on a JVM. */
internal data class AdjustmentValues(
    val brightness: Int = 0, val contrast: Int = 0, val saturation: Int = 0,
    val exposure: Int = 0, val warmth: Int = 0, val sharpness: Int = 0,
    val highlights: Int = 0, val shadows: Int = 0, val tint: Int = 0, val vignette: Int = 0
) {
    init {
        require(listOf(brightness, contrast, saturation, exposure, warmth, highlights, shadows, tint).all { it in -100..100 }) { "Adjustment must be -100 to 100." }
        require(sharpness in 0..100 && vignette in 0..100) { "Sharpness and vignette must be 0 to 100." }
    }
    fun isNeutral() = this == AdjustmentValues()
}

/** Tone, color, spatial vignette and four-neighbor unsharp detail. Alpha stays unchanged. */
internal class PhotoAdjustments(private val v: AdjustmentValues, private val width: Int, private val height: Int) {
    init { require(width > 0 && height > 0) }
    private val neutral = v.isNeutral()
    private val exposure = 2.0.pow(v.exposure / 100.0)
    private val contrast = if (v.contrast >= 0) 1.0 + 1.5 * v.contrast / 100.0 else 1.0 + v.contrast / 100.0
    private val saturation = 1.0 + v.saturation / 100.0
    private val warmth = v.warmth * 0.42
    private val tint = v.tint * 0.35
    private val detail = v.sharpness * 0.008
    private val tone = DoubleArray(256) { i ->
        val t = i / 255.0
        val shadowWeight = (1-t)*(1-t)*t*3.0
        val highlightWeight = t*t*(1-t)*3.0
        val adjusted = i * exposure + v.brightness * 1.05 + v.shadows * shadowWeight + v.highlights * highlightWeight
        (adjusted - 127.5) * contrast + 127.5
    }
    private val x2 = DoubleArray(width) { x -> if (width == 1) 0.0 else (2.0*x/(width-1)-1).let { it*it } }
    private val y2 = DoubleArray(height) { y -> if (height == 1) 0.0 else (2.0*y/(height-1)-1).let { it*it } }
    private fun channel(p: Int, shift: Int) = (p ushr shift) and 255
    private fun byte(n: Double) = n.coerceIn(0.0,255.0).roundToInt()
    private fun pack(a: Int, r: Int, g: Int, b: Int) = (a shl 24) or (r shl 16) or (g shl 8) or b
    private fun sharpen(c: Int, l: Int, r: Int, u: Int, d: Int, shift: Int): Int {
        val value = channel(c,shift)
        // Transparent neighbors must not introduce dark halos at alpha boundaries.
        val a = channel(c,24)
        fun neighbor(p: Int) = if (channel(p,24) == a) channel(p,shift) else value
        val avg = (neighbor(l)+neighbor(r)+neighbor(u)+neighbor(d))*0.25
        return byte(value + detail*(value-avg))
    }
    fun processRow(y: Int, above: IntArray, current: IntArray, below: IntArray, output: IntArray) {
        for (x in 0 until width) {
            val c = current[x]; val a = channel(c,24)
            if (a == 0 || neutral) { output[x] = c; continue }
            val left=current[(x-1).coerceAtLeast(0)]; val right=current[(x+1).coerceAtMost(width-1)]
            val r0=if (detail==0.0) channel(c,16) else sharpen(c,left,right,above[x],below[x],16)
            val g0=if (detail==0.0) channel(c,8) else sharpen(c,left,right,above[x],below[x],8)
            val b0=if (detail==0.0) channel(c,0) else sharpen(c,left,right,above[x],below[x],0)
            val r=tone[r0]+warmth+tint*0.5
            val g=tone[g0]-tint
            val b=tone[b0]-warmth+tint*0.5
            val luma=0.2126*r+0.7152*g+0.0722*b
            val edge=((x2[x]+y2[y])*0.5).coerceIn(0.0,1.0)
            val shade=1.0-0.75*(v.vignette/100.0)*edge*edge
            output[x]=pack(a,byte((luma+(r-luma)*saturation)*shade),byte((luma+(g-luma)*saturation)*shade),byte((luma+(b-luma)*saturation)*shade))
        }
    }
}
