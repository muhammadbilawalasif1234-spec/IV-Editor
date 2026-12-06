package com.iveditor.media

import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.hypot
import kotlin.math.roundToInt

/** Local units are inter-eye distances. Missing or implausible landmarks are skipped. */
internal object ArMakeupGeometry {
    data class Lip(val x: Float, val y: Float, val width: Float, val height: Float, val angle: Float)
    data class Layout(val cheeks: List<LiveFaceGeometry.Point>, val lip: Lip?)
    enum class Tone(val label: String, val blush: Int, val lips: Int) {
        ROSE("Rose", 0xE35E83, 0xB42D59), PEACH("Peach", 0xF28A63, 0xC95D49), BERRY("Berry", 0xC45C9B, 0x94386E);
        companion object { fun fromName(name: String?) = entries.firstOrNull { it.name == name } ?: ROSE }
    }
    fun alpha(strength: Int, maximum: Int): Int = (strength.coerceIn(0,100) * maximum.coerceIn(0,255) / 100f).roundToInt()
    fun local(point: LiveFaceGeometry.Point?, pose: ArFilterGeometry.Pose): LiveFaceGeometry.Point? {
        if (point == null || !point.valid() || !pose.x.isFinite() || !pose.y.isFinite() ||
            !pose.scale.isFinite() || pose.scale < 8f || !pose.angle.isFinite()) return null
        val angle = Math.toRadians(pose.angle.toDouble()); val x = (point.x-pose.x)/pose.scale; val y=(point.y-pose.y)/pose.scale
        val out=LiveFaceGeometry.Point((x*cos(angle)+y*sin(angle)).toFloat(), (-x*sin(angle)+y*cos(angle)).toFloat())
        return out.takeIf { it.valid() }
    }
    fun layout(pose: ArFilterGeometry.Pose, cheekA: LiveFaceGeometry.Point?, cheekB: LiveFaceGeometry.Point?,
        mouthA: LiveFaceGeometry.Point?, mouthB: LiveFaceGeometry.Point?, mouthBottom: LiveFaceGeometry.Point?): Layout {
        val cheeks=listOfNotNull(local(cheekA,pose),local(cheekB,pose)).filter {
            kotlin.math.abs(it.x) in .26f..1.25f && it.y in .12f..1.2f
        }.groupBy { it.x >= 0f }.values.filter { it.size == 1 }.map { it.single() }
        val corners=listOfNotNull(local(mouthA,pose),local(mouthB,pose)).sortedBy { it.x }
        val bottom=local(mouthBottom,pose)
        val lip=if(corners.size==2 && bottom!=null) {
            val a=corners[0];val b=corners[1];val dx=b.x-a.x;val dy=b.y-a.y
            val w=hypot(dx.toDouble(),dy.toDouble()).toFloat();val x=(a.x+b.x)/2;val y=(a.y+b.y)/2
            val depth=bottom.y-y
            if(dx in .23f..1.1f && kotlin.math.abs(dy)<=.2f && kotlin.math.abs(x)<=.38f && y in .45f..1.55f &&
                kotlin.math.abs(bottom.x-x)<=w*.4f && depth in 0.015f..0.35f) {
                Lip(x,y+depth*.18f,w*.91f,(depth*1.55f).coerceIn(.07f,.25f),Math.toDegrees(kotlin.math.atan2(dy.toDouble(),dx.toDouble())).toFloat())
            } else null
        } else null
        return Layout(cheeks,lip)
    }
}
