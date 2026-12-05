package com.iveditor.media
private fun pixel(r:Int,g:Int,b:Int,a:Int=255)=(a shl 24) or (r shl 16) or (g shl 8) or b
private fun c(p:Int,s:Int)=(p ushr s) and 255
private fun one(id:String,n:Int,p:Int):Int = intArrayOf(p).also{PhotoFilters(id,n).processRow(it)}[0]
fun main(){
    val presets=listOf("original","grayscale","sepia","vintage","cinematic","vivid","warm","cool","fade","retro","noir","matte","rose","golden")
    val sample=intArrayOf(pixel(30,100,190),pixel(180,70,20),pixel(110,110,110),pixel(240,220,200),pixel(12,12,12))
    var count=0
    fun test(name:String, f:()->Unit){f();count++;println("PASS $name")}
    test("original identity"){check(sample.all{one("original",100,it)==it})}
    test("zero intensity identity"){check(presets.all{id->sample.all{one(id,0,it)==it}})}
    test("unique presets"){check(presets.map{id->sample.map{one(id,100,it)}}.distinct().size==presets.size)}
    test("grayscale"){val p=one("grayscale",100,sample[0]);check(c(p,16)==c(p,8)&&c(p,8)==c(p,0))}
    test("sepia reference"){val p=one("sepia",100,pixel(100,150,200));check(p==pixel(192,171,134))}
    test("warm and cool"){val p=pixel(100,100,100);val w=one("warm",100,p);val q=one("cool",100,p);check(c(w,16)>c(w,0)&&c(q,0)>c(q,16))}
    test("noir contrast"){val p=one("noir",100,pixel(210,210,210));check(c(p,16)>210&&c(p,16)==c(p,8))}
    test("fade lifts blacks"){check(c(one("fade",100,pixel(0,0,0)),16)>0)}
    test("half intensity"){for(id in presets)for(p in sample){val full=one(id,100,p);val half=one(id,50,p);for(shift in listOf(0,8,16)){check(kotlin.math.abs(c(half,shift)-(c(p,shift)+c(full,shift))/2.0)<=1)}}}
    test("alpha preservation"){for(id in presets){val p=pixel(70,90,150,113);check(c(one(id,100,p),24)==113);val z=pixel(12,14,15,0);check(one(id,100,z)==z)}}
    test("clamping"){check(one("sepia",100,pixel(255,255,255))==pixel(255,255,239))}
    test("invalid intensity and preset"){check(runCatching{PhotoFilters("original",101)}.isFailure);check(runCatching{PhotoFilters("warm",-1)}.isFailure);check(runCatching{PhotoFilters("bad",50)}.isFailure)}
    test("multi pixel row"){val row=sample.copyOf();PhotoFilters("vivid",72).processRow(row);check(row.contentEquals(sample.map{one("vivid",72,it)}.toIntArray()))}
    println("$count/$count native filter tests passed.")
}
