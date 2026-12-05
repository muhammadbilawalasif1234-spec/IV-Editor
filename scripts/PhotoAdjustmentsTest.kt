package com.iveditor.media

// Standalone JVM tests; not part of the Android source tree.
private fun rgb(r:Int,g:Int,b:Int,a:Int=255)=(a shl 24) or (r shl 16) or (g shl 8) or b
private fun r(p:Int)=(p ushr 16) and 255
private fun g(p:Int)=(p ushr 8) and 255
private fun b(p:Int)=p and 255
private fun a(p:Int)=(p ushr 24) and 255
private fun apply(v:AdjustmentValues, pixels:IntArray, w:Int,h:Int):IntArray {
    val engine=PhotoAdjustments(v,w,h); val output=IntArray(pixels.size)
    fun row(y:Int)=pixels.copyOfRange(y*w,(y+1)*w)
    for(y in 0 until h) {
        val result=IntArray(w)
        engine.processRow(y,row((y-1).coerceAtLeast(0)),row(y),row((y+1).coerceAtMost(h-1)),result)
        result.copyInto(output,y*w)
    }
    return output
}
private fun one(v:AdjustmentValues,p:Int)=apply(v,intArrayOf(p),1,1)[0]
fun main(){
    var count=0
    fun test(name:String,f:()->Unit){f();count++;println("PASS $name")}
    val mid=rgb(100,100,100)
    test("neutral identity"){check(one(AdjustmentValues(),rgb(10,120,250,110))==rgb(10,120,250,110))}
    test("brightness"){check(r(one(AdjustmentValues(brightness=30),mid))>100);check(r(one(AdjustmentValues(brightness=-30),mid))<100)}
    test("contrast"){check(r(one(AdjustmentValues(contrast=50),rgb(200,200,200)))>200);check(r(one(AdjustmentValues(contrast=50),rgb(40,40,40)))<40)}
    test("saturation to grayscale"){val p=one(AdjustmentValues(saturation=-100),rgb(200,50,100));check(r(p)==g(p)&&g(p)==b(p))}
    test("exposure"){check(r(one(AdjustmentValues(exposure=100),mid))==200);check(r(one(AdjustmentValues(exposure=-100),mid))==50)}
    test("warmth"){val p=one(AdjustmentValues(warmth=50),mid);check(r(p)>100&&b(p)<100)}
    test("tint"){val p=one(AdjustmentValues(tint=50),mid);check(g(p)<100&&r(p)>100&&b(p)>100)}
    test("highlights"){val p=one(AdjustmentValues(highlights=-100),rgb(200,200,200));check(r(p)<200);check(200-r(p)>40-r(one(AdjustmentValues(highlights=-100),rgb(40,40,40))))}
    test("shadows"){val p=one(AdjustmentValues(shadows=100),rgb(50,50,50));check(r(p)>50);check(r(p)-50>r(one(AdjustmentValues(shadows=100),rgb(220,220,220)))-220)}
    test("vignette"){val p=apply(AdjustmentValues(vignette=100),IntArray(9){rgb(200,200,200)},3,3);check(r(p[0])<r(p[4]));check(p[4]==rgb(200,200,200))}
    test("sharpness"){val p=apply(AdjustmentValues(sharpness=100),intArrayOf(rgb(100,100,100),rgb(150,150,150),rgb(100,100,100)),3,1);check(r(p[1])>150);check(r(p[0])<100)}
    test("alpha preservation"){val p=rgb(70,80,90,113);check(a(one(AdjustmentValues(brightness=100,sharpness=100),p))==113);val z=rgb(1,2,3,0);check(one(AdjustmentValues(brightness=100),z)==z)}
    test("sharpness alpha boundary"){val p=apply(AdjustmentValues(sharpness=100),intArrayOf(rgb(120,120,120),rgb(0,0,0,0)),2,1);check(p[0]==rgb(120,120,120))}
    test("clamping"){check(r(one(AdjustmentValues(brightness=100,exposure=100),rgb(250,250,250)))==255);check(r(one(AdjustmentValues(brightness=-100),rgb(5,5,5)))==0)}
    test("validation"){check(runCatching{AdjustmentValues(brightness=101)}.isFailure);check(runCatching{AdjustmentValues(sharpness=-1)}.isFailure)}
    test("combined preset"){check(one(AdjustmentValues(brightness=4,contrast=12,saturation=10,shadows=15,highlights=-10,sharpness=12),rgb(80,120,170))!=rgb(80,120,170))}
    println("$count/$count native pixel-math tests passed.")
}
