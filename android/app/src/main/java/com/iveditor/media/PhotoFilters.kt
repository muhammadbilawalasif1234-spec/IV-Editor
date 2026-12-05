package com.iveditor.media

import kotlin.math.roundToInt

/** Per-pixel color grading. Intensity is a linear blend with the original RGB.
 * Alpha is preserved; no Android dependency so these operations can be JVM-tested.
 */
internal class PhotoFilters(preset: String, intensity: Int) {
    init { require(intensity in 0..100) { "Filter intensity must be 0–100." } }
    private val blend = intensity / 100.0
    // 3x4 RGB matrix: coefficients followed by an offset in 8-bit channel units.
    private val matrix = when (preset) {
        "original" -> doubleArrayOf(1.0,0.0,0.0,0.0, 0.0,1.0,0.0,0.0, 0.0,0.0,1.0,0.0)
        "grayscale" -> grade(0.0,1.0)
        "sepia" -> doubleArrayOf(.393,.769,.189,0.0, .349,.686,.168,0.0, .272,.534,.131,0.0)
        "vintage" -> grade(.62,.85,17.0,8.0,-5.0)
        "cinematic" -> grade(.83,1.18,-9.0,1.0,12.0)
        "vivid" -> grade(1.52,1.10,3.0,3.0,3.0)
        "warm" -> grade(1.08,1.0,21.0,6.0,-19.0)
        "cool" -> grade(.94,1.0,-18.0,2.0,24.0)
        "fade" -> grade(.78,.73,17.0,17.0,17.0)
        "retro" -> grade(.82,1.12,15.0,-4.0,-13.0)
        "noir" -> grade(0.0,1.48,-6.0,-6.0,-6.0)
        "matte" -> grade(.65,.80,7.0,11.0,16.0)
        "rose" -> grade(.92,.94,22.0,-7.0,13.0)
        "golden" -> grade(1.16,1.06,24.0,12.0,-25.0)
        else -> throw IllegalArgumentException("Unsupported photo filter: $preset")
    }
    val isIdentity = preset == "original" || intensity == 0
    private fun channel(pixel: Int, shift: Int) = (pixel ushr shift) and 255
    private fun mixed(original: Int, target: Double): Int =
        (original + (target.coerceIn(0.0,255.0) - original)*blend).roundToInt().coerceIn(0,255)
    fun processRow(row: IntArray) {
        if (isIdentity) return
        for (i in row.indices) {
            val p=row[i]; val a=channel(p,24)
            if (a==0) continue
            val r=channel(p,16); val g=channel(p,8); val b=channel(p,0)
            val rr=mixed(r,matrix[0]*r+matrix[1]*g+matrix[2]*b+matrix[3])
            val gg=mixed(g,matrix[4]*r+matrix[5]*g+matrix[6]*b+matrix[7])
            val bb=mixed(b,matrix[8]*r+matrix[9]*g+matrix[10]*b+matrix[11])
            row[i]=(a shl 24) or (rr shl 16) or (gg shl 8) or bb
        }
    }
    companion object {
        private fun grade(saturation:Double, contrast:Double, red:Double=0.0, green:Double=0.0, blue:Double=0.0):DoubleArray {
            val luma=doubleArrayOf(.2126,.7152,.0722)
            val offsets=doubleArrayOf(red,green,blue)
            return DoubleArray(12) { k ->
                val row=k/4; val col=k%4
                if(col==3) 127.5*(1-contrast)+offsets[row]
                else contrast*((1-saturation)*luma[col]+if(row==col) saturation else 0.0)
            }
        }
    }
}
