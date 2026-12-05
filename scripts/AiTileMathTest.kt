package com.iveditor.media
fun main() {
    var count=0
    for ((w,h) in listOf(1 to 1,224 to 224,192 to 192,193 to 385,640 to 640,640 to 1)) {
        val coverage=IntArray(w*h)
        for (t in AiTileMath.tiles(w,h)) {
            check(t.width<=192 && t.height<=192)
            for(y in t.y until t.y+t.height) for(x in t.x until t.x+t.width) coverage[y*w+x]++
        }
        check(coverage.all{it==1}); count++
    }
    check(runCatching{AiTileMath.tiles(641,1)}.isFailure); count++
    check(runCatching{AiTileMath.tiles(0,1)}.isFailure); count++
    check(AiTileMath.luminance(0xff000000.toInt())==0f); count++
    check(kotlin.math.abs(AiTileMath.luminance(-1)-1f)<0.0001); count++
    check(AiTileMath.replaceLuma(0x80808080.toInt(),AiTileMath.luminance(0x80808080.toInt()))==0x80808080.toInt()); count++
    check(AiTileMath.replaceLuma(0x12000000,1f)==0x12ffffff); count++
    check(AiTileMath.replaceLuma(-1,0f)==0xff000000.toInt()); count++
    check(runCatching{AiTileMath.replaceLuma(0,Float.NaN)}.isFailure); count++
    println("$count AI tile and luminance tests passed.")
}
