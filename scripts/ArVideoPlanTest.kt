package com.iveditor.media

fun main() {
    val p=ArVideoPlan
    var count=0
    fun test(name:String,block:()->Unit) { block();count++;println("PASS $name") }
    fun rejects(block:()->Unit) { check(runCatching(block).isFailure) }
    test("landscape") { val x=p.create(5000,1920,1080,0);check(x.width==960 && x.height==540 && x.count==50) }
    test("portrait") { val x=p.create(5000,1920,1080,90);check(x.width==540 && x.height==960) }
    test("rotation 270 and 180") { check(p.create(2000,1280,720,270).height==960);check(p.create(2000,1280,720,180).width==960) }
    test("small source") { val x=p.create(1234,320,180,0);check(x.width==320 && x.height==180 && x.durationMs==1200L && x.count==12) }
    test("sampling centers") { val x=p.create(3000,640,480,0);check(x.timeUs(0)==50_000L && x.timeUs(29)==2_950_000L);rejects{x.timeUs(30)};rejects{x.timeUs(-1)} }
    test("duration cap") { check(p.create(7200,640,480,0).durationMs==5000L) }
    test("duration minimum") { rejects{p.create(999,640,480,0)};check(p.create(1000,640,480,0).count==10) }
    test("invalid geometry") { for(w in listOf(0,-1,Int.MAX_VALUE,5))rejects{p.create(5000,w,480,0)};rejects{p.create(2000,640,480,45)} }
    test("randomized invariants") { val random=java.util.Random(55);repeat(5000) { val w=128+random.nextInt(1372);val h=128+random.nextInt(1372);val ms=1000+random.nextInt(6000);val x=p.create(ms.toLong(),w,h,listOf(0,90,180,270)[random.nextInt(4)]);check(x.width in 32..960 && x.height in 32..960 && x.width%2==0 && x.height%2==0);check(x.count in 10..50 && x.durationMs<=ms && x.timeUs(x.count-1)<x.durationMs*1000) } }
    println("$count/$count AR video plan tests passed.")
}
