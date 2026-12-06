package com.iveditor.media

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF

/** Original 2D vector accessories. No bitmap allocation or decoding in onDraw. */
internal class ArFilterRenderer {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val path = Path()
    private val rect = RectF()
    private fun color(hex: String) = Color.parseColor(hex)
    private val dark = color("#18202C")
    private val gold = color("#FFCA52")
    private val pink = color("#FF648C")
    private val brown = color("#915837")
    private fun fill(c: Int) { paint.style=Paint.Style.FILL; paint.color=c }
    private fun stroke(c: Int,w: Float) { paint.style=Paint.Style.STROKE; paint.color=c; paint.strokeWidth=w; paint.strokeCap=Paint.Cap.ROUND; paint.strokeJoin=Paint.Join.ROUND }
    private fun oval(c: Canvas,l: Float,t: Float,r: Float,b: Float,col: Int) { fill(col); rect.set(l,t,r,b); c.drawOval(rect,paint) }
    private fun rounded(c: Canvas,l: Float,t: Float,r: Float,b: Float,rad: Float,col: Int) { fill(col); rect.set(l,t,r,b); c.drawRoundRect(rect,rad,rad,paint) }
    private fun line(c: Canvas,x: Float,y: Float,x2: Float,y2: Float,col: Int,w: Float) { stroke(col,w); c.drawLine(x,y,x2,y2,paint) }
    private fun circle(c: Canvas,x: Float,y: Float,r: Float,col: Int) { fill(col); c.drawCircle(x,y,r,paint) }
    private fun heart(c: Canvas,x: Float,y: Float,s: Float,col: Int) {
        path.reset(); path.moveTo(x,y+s*.55f)
        path.cubicTo(x-s*1.1f,y-s*.15f,x-s*.45f,y-s*.86f,x,y-s*.36f)
        path.cubicTo(x+s*.45f,y-s*.86f,x+s*1.1f,y-s*.15f,x,y+s*.55f); path.close()
        fill(col); c.drawPath(path,paint)
    }
    fun draw(c: Canvas,filter: ArFilter,p: ArFilterGeometry.Pose) {
        if (filter == ArFilter.NONE) return
        val save = c.save()
        try {
            c.translate(p.x,p.y); c.rotate(p.angle); c.scale(p.scale,p.scale)
            when(filter) {
                ArFilter.NONE -> Unit
                ArFilter.SUNGLASSES -> {
                    line(c,-.16f,-.05f,.16f,-.05f,dark,.11f)
                    for (x in listOf(-.5f,.5f)) {
                        rounded(c,x-.46f,-.31f,x+.46f,.31f,.13f,dark)
                        rounded(c,x-.37f,-.23f,x+.37f,.23f,.09f,Color.rgb(42,58,77))
                        line(c,x-.27f,-.12f,x-.04f,-.19f,Color.argb(150,220,240,255),.035f)
                    }
                    line(c,-.94f,-.14f,-1.1f,-.22f,dark,.09f); line(c,.94f,-.14f,1.1f,-.22f,dark,.09f)
                }
                ArFilter.HEART_GLASSES -> {
                    line(c,-.17f,-.02f,.17f,-.02f,pink,.10f)
                    for (x in listOf(-.5f,.5f)) {
                        heart(c,x,0f,.65f,pink); heart(c,x,0f,.49f,Color.rgb(111,34,74))
                        circle(c,x-.14f,-.14f,.045f,Color.WHITE)
                    }
                }
                ArFilter.DOG -> {
                    for (side in listOf(-1f,1f)) {
                        val saved=c.save(); c.translate(side*.87f,-.87f); c.rotate(side*-22f)
                        oval(c,-.27f,-.57f,.27f,.38f,brown); oval(c,-.17f,-.44f,.17f,.26f,Color.rgb(216,151,123)); c.restoreToCount(saved)
                    }
                    oval(c,-.36f,.43f,.04f,.80f,Color.rgb(243,211,178)); oval(c,-.04f,.43f,.36f,.80f,Color.rgb(243,211,178))
                    rounded(c,-.19f,.40f,.19f,.59f,.09f,dark); circle(c,-.07f,.45f,.025f,Color.WHITE)
                    line(c,0f,.58f,0f,.69f,dark,.035f)
                }
                ArFilter.CROWN -> {
                    path.reset(); path.moveTo(-.98f,-.83f); path.lineTo(-1.15f,-1.66f); path.lineTo(-.52f,-1.32f); path.lineTo(0f,-1.94f); path.lineTo(.52f,-1.32f); path.lineTo(1.15f,-1.66f); path.lineTo(.98f,-.83f); path.close()
                    fill(gold); c.drawPath(path,paint); stroke(Color.rgb(173,103,21),.045f); c.drawPath(path,paint)
                    rounded(c,-.98f,-.97f,.98f,-.80f,.04f,Color.rgb(230,155,44)); circle(c,0f,-1.25f,.14f,Color.rgb(206,43,80)); circle(c,-.57f,-1.10f,.08f,Color.rgb(33,147,192)); circle(c,.57f,-1.10f,.08f,Color.rgb(33,147,192))
                }
                ArFilter.MASK -> {
                    path.reset(); path.moveTo(-1.12f,-.37f); path.quadTo(-.5f,-.45f,0f,-.20f); path.quadTo(.5f,-.45f,1.12f,-.37f); path.quadTo(.96f,.53f,.48f,.44f); path.quadTo(.15f,.40f,0f,.08f); path.quadTo(-.15f,.40f,-.48f,.44f); path.quadTo(-.96f,.53f,-1.12f,-.37f); path.close()
                    path.addOval(-.82f,-.18f,-.18f,.20f,Path.Direction.CW); path.addOval(.18f,-.18f,.82f,.20f,Path.Direction.CW); path.fillType=Path.FillType.EVEN_ODD
                    fill(Color.rgb(66,30,105)); c.drawPath(path,paint); stroke(gold,.035f); c.drawPath(path,paint)
                    circle(c,0f,-.19f,.065f,gold)
                    path.fillType=Path.FillType.WINDING
                }
                ArFilter.CHEEK_HEARTS -> {
                    for (side in listOf(-1f,1f)) {
                        heart(c,side*.69f,.58f,.24f,pink); heart(c,side*.93f,.40f,.13f,Color.rgb(255,174,194)); circle(c,side*.50f,.71f,.04f,gold)
                    }
                }
            }
        } finally { c.restoreToCount(save) }
    }
}
