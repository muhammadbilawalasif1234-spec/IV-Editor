package com.iveditor.media

import kotlin.math.roundToInt
import kotlin.math.ceil

/** Pure pixel/geometry operations; coordinates are in the actual decoded frame. */
internal object FaceBlurMath {
    data class Box(val left:Int,val top:Int,val right:Int,val bottom:Int) {
        val width get()=right-left
        val height get()=bottom-top
    }
    fun expanded(box:Box,w:Int,h:Int,padding:Int):Box? {
        require(w>0 && h>0 && padding in 0..60)
        if(box.width<=0 || box.height<=0) return null
        val dx=ceil(box.width*padding/100.0).toInt()
        val dy=ceil(box.height*padding/100.0).toInt()
        val b=Box((box.left-dx).coerceIn(0,w),(box.top-dy).coerceIn(0,h),
            (box.right+dx).coerceIn(0,w),(box.bottom+dy).coerceIn(0,h))
        return b.takeIf{it.width>0 && it.height>0}
    }
    fun radius(box:Box,strength:Int):Int {
        require(strength in 1..100)
        return (minOf(box.width,box.height)*(0.015+0.235*strength/100.0)).roundToInt().coerceAtLeast(1)
    }
    /** Two box-blur passes approximate a Gaussian; edge sampling is clamped to the region. */
    fun blur(pixels:IntArray,w:Int,h:Int,radius:Int):IntArray {
        require(w>0 && h>0 && pixels.size==w*h && radius>0)
        val tmp=IntArray(pixels.size); val result=pixels.copyOf()
        repeat(2){
            pass(result,tmp,w,h,radius,true)
            pass(tmp,result,w,h,radius,false)
        }
        return result
    }
    private fun pass(src:IntArray,dst:IntArray,w:Int,h:Int,r:Int,horizontal:Boolean){
        val length=if(horizontal) w else h
        val lines=if(horizontal) h else w
        val n=2*r+1
        for(line in 0 until lines){
            fun index(p:Int):Int { val i=p.coerceIn(0,length-1); return if(horizontal) line*w+i else i*w+line }
            var a=0;var red=0;var green=0;var blue=0
            fun add(p:Int,sign:Int){ val c=src[index(p)];a+=(c ushr 24)*sign;red+=((c ushr 16) and 255)*sign;green+=((c ushr 8) and 255)*sign;blue+=(c and 255)*sign }
            for(p in -r..r)add(p,1)
            for(p in 0 until length){
                dst[index(p)]=((a/n) shl 24) or ((red/n) shl 16) or ((green/n) shl 8) or (blue/n)
                if(p+1<length){add(p-r,-1);add(p+r+1,1)}
            }
        }
    }
}
