package com.iveditor.media

import kotlin.math.roundToInt

internal object ObjectMaskMath {
    fun grid(w:Int,h:Int):Pair<Int,Int> {
        require(w in 64..1024 && h in 64..1024) { "AI object removal requires 64–1024 pixels per side." }
        val scale=96.0/maxOf(w,h)
        return maxOf(1,(w*scale).roundToInt()) to maxOf(1,(h*scale).roundToInt())
    }
    fun validate(w:Int,h:Int,cols:Int,rows:Int,mask:String) {
        require(grid(w,h)==(cols to rows) && mask.length==cols*rows && mask.all { it=='0'||it=='1' }) { "Invalid object selection." }
        val n=mask.count { it=='1' }
        require(n>0 && n<=mask.length*.85) { "Leave at least 15% of the image unselected." }
    }
    fun selected(x:Int,y:Int,w:Int,h:Int,cols:Int,rows:Int,mask:String):Boolean {
        val c=((2*x+1)*cols/(2*w)).coerceIn(0,cols-1)
        val r=((2*y+1)*rows/(2*h)).coerceIn(0,rows-1)
        return mask[r*cols+c]=='1'
    }
    fun merge(original:Int,red:Int,green:Int,blue:Int,selected:Boolean):Int =
        if(!selected) original else (original and 0xff000000.toInt()) or ((red and 255) shl 16) or ((green and 255) shl 8) or (blue and 255)
}
