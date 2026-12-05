package com.iveditor.media

fun main() {
    val n=320*320
    var tests=0
    fun test(name:String, f:()->Unit) { f(); tests++; println("PASS $name") }
    fun near(a:Float,b:Float)=check(kotlin.math.abs(a-b)<1e-5f)
    val m=FloatArray(n){if(it%320<160) .2f else .8f}
    val mask=BackgroundMaskMath.normalize(m)
    test("normalize") { near(mask[0],0f); near(mask[319],1f) }
    test("flat rejected") { check(runCatching { BackgroundMaskMath.normalize(FloatArray(n){.5f}) }.isFailure) }
    test("NaN rejected") { check(runCatching { BackgroundMaskMath.normalize(FloatArray(n){Float.NaN}) }.isFailure) }
    test("wrong shape rejected") { check(runCatching { BackgroundMaskMath.normalize(FloatArray(2)) }.isFailure) }
    test("left edge") { near(BackgroundMaskMath.sample(mask,0,0,800,600),0f) }
    test("right edge") { near(BackgroundMaskMath.sample(mask,799,599,800,600),1f) }
    test("bilinear") { near(BackgroundMaskMath.sample(mask,0,0,1,1),.5f) }
    test("identity") { check(BackgroundMaskMath.cutout(0xff123456.toInt(),1f)==0xff123456.toInt()) }
    test("transparent") { check(BackgroundMaskMath.cutout(0xff123456.toInt(),0f)==0) }
    test("existing alpha") { check(BackgroundMaskMath.cutout(0x80123456.toInt(),.5f)==0x40123456) }
    test("composite foreground") { check(BackgroundMaskMath.overOpaque(0xff123456.toInt(),-1)==0xff123456.toInt()) }
    test("composite background") { check(BackgroundMaskMath.overOpaque(0,0xff123456.toInt())==0xff123456.toInt()) }
    test("half alpha") { check(BackgroundMaskMath.overOpaque(0x80ff0000.toInt(),0xff0000ff.toInt())==0xff80007f.toInt()) }
    println("$tests/13 mask math tests passed.")
}
