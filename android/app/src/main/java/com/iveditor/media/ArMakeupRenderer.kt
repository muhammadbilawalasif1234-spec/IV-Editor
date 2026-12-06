package com.iveditor.media

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader

/** Cosmetic overlays only: does not modify camera pixels or smooth skin. */
internal class ArMakeupRenderer {
    private val paint=Paint(Paint.ANTI_ALIAS_FLAG)
    // Static unit gradient, positioned using Canvas transforms. Avoid per-frame shader allocation.
    private val gradient=RadialGradient(0f,0f,1f,intArrayOf(Color.WHITE,0xA0FFFFFF.toInt(),0x00FFFFFF),floatArrayOf(0f,.45f,1f),Shader.TileMode.CLAMP)
    private val blushFilters=ArMakeupGeometry.Tone.entries.associateWith {
        android.graphics.PorterDuffColorFilter(0xFF000000.toInt() or it.blush,android.graphics.PorterDuff.Mode.SRC_IN)
    }
    private val lipFilters=ArMakeupGeometry.Tone.entries.associateWith {
        android.graphics.PorterDuffColorFilter(0xFF000000.toInt() or it.lips,android.graphics.PorterDuff.Mode.SRC_IN)
    }
    private fun tint(c: Canvas,x: Float,y: Float,rx: Float,ry: Float,angle: Float,alpha: Int,filter: android.graphics.ColorFilter) {
        if(alpha==0) return
        val save=c.save()
        try {
            c.translate(x,y);c.rotate(angle);c.scale(rx,ry)
            paint.shader=gradient;paint.colorFilter=filter;paint.alpha=alpha
            c.drawCircle(0f,0f,1f,paint)
        } finally { paint.shader=null;paint.colorFilter=null;paint.alpha=255;c.restoreToCount(save) }
    }
    fun draw(c: Canvas,pose: ArFilterGeometry.Pose,layout: ArMakeupGeometry.Layout,strength: Int,tone: ArMakeupGeometry.Tone,blush: Boolean,lips: Boolean) {
        if(strength<=0 || (!blush&&!lips)) return
        val save=c.save()
        try {
            c.translate(pose.x,pose.y);c.rotate(pose.angle);c.scale(pose.scale,pose.scale)
            if(blush) for(cheek in layout.cheeks) tint(c,cheek.x,cheek.y,.32f,.22f,if(cheek.x<0) -12f else 12f,ArMakeupGeometry.alpha(strength,132),blushFilters.getValue(tone))
            if(lips) layout.lip?.let { tint(c,it.x,it.y,it.width/2,it.height/2,it.angle,ArMakeupGeometry.alpha(strength,166),lipFilters.getValue(tone)) }
        } finally { c.restoreToCount(save) }
    }
}
