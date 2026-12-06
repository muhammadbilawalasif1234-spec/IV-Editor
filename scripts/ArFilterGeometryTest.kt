package com.iveditor.media

import kotlin.math.abs
fun main() {
    val g=ArFilterGeometry
    fun p(x:Float,y:Float)=LiveFaceGeometry.Point(x,y)
    fun eyes(a:LiveFaceGeometry.Point?,b:LiveFaceGeometry.Point?)=LiveFaceGeometry.eyeGuide(a,b)
    fun pose(x:Float=100f,y:Float=100f,s:Float=40f,a:Float=0f)=ArFilterGeometry.Pose(x,y,s,a)
    fun tr(p:ArFilterGeometry.Pose,t:Long=100)=ArFilterGeometry.Tracked(p,t)
    var count=0
    fun test(name:String,fn:()->Unit){fn();count++;println("PASS $name")}
    test("filter names and fallback") { check(ArFilter.entries.size==11); check(ArFilter.fromName("DOG")==ArFilter.DOG); check(ArFilter.fromName("NEON_MASK")==ArFilter.NEON_MASK); check(ArFilter.fromName(null)==ArFilter.NONE); check(ArFilter.fromName("invalid")==ArFilter.NONE) }
    test("center and scale") { check(g.pose(eyes(p(80f,100f),p(120f,100f)),200,200)==pose()) }
    test("mirrored eyes") { check(g.pose(eyes(p(80f,80f),p(120f,100f)),200,200)==g.pose(eyes(p(120f,100f),p(80f,80f)),200,200)) }
    test("rotation") { val a=g.pose(eyes(p(80f,80f),p(120f,120f)),200,200)!!; check(abs(a.angle-45f)<.001f);check(a.scale>40f) }
    test("missing tiny offscreen and extreme roll") { check(g.pose(null,200,200)==null);check(g.pose(eyes(p(80f,80f),p(84f,80f)),200,200)==null);check(g.pose(eyes(p(-2f,50f),p(40f,50f)),200,200)==null);check(g.pose(eyes(p(80f,80f),p(80f,120f)),200,200)==null) }
    test("smooth jitter") { val out=g.smooth(tr(pose()),pose(104f,102f,42f,4f),133).pose;check(out.x in 100.1f..103.9f);check(out.y in 100.1f..101.9f);check(out.scale in 40.1f..41.9f);check(out.angle in .1f..3.9f) }
    test("reset stale or reversed time") { val now=pose(104f);check(g.smooth(tr(pose()),now,401).pose==now);check(g.smooth(tr(pose()),now,99).pose==now) }
    test("reset jumps") { for(now in listOf(pose(150f),pose(s=80f),pose(a=50f)))check(g.smooth(tr(pose()),now,133).pose==now) }
    test("separate tracking IDs and order") { val a=pose(100f);val b=pose(200f);val old=mapOf(1 to tr(a),2 to tr(b));val (next,out)=g.next(old,listOf(2 to pose(204f),1 to pose(104f)),133);check(next.size==2);check(out[0].x in 200.1f..203.9f);check(out[1].x in 100.1f..103.9f) }
    test("missing ID and duplicate IDs never share history") { val old=mapOf(1 to tr(pose()));val input=listOf(null to pose(104f),1 to pose(105f),1 to pose(106f));val (next,out)=g.next(old,input,133);check(next.isEmpty());check(out==input.map{it.second}) }
    test("disappearance resets state") { val (next,out)=g.next(mapOf(1 to tr(pose())),emptyList(),133);check(next.isEmpty()&&out.isEmpty());check(g.next(next,listOf(1 to pose(103f)),166).second.single()==pose(103f)) }
    test("randomized smoothing bounds") { val r=java.util.Random(52);repeat(5000){val a=pose(r.nextFloat()*1000,r.nextFloat()*1000,50f,r.nextFloat()*40-20);val b=a.copy(x=a.x+r.nextFloat()*10-5,y=a.y+r.nextFloat()*10-5,scale=45+r.nextFloat()*10,angle=a.angle+r.nextFloat()*10-5);val result=g.smooth(tr(a),b,101+r.nextInt(300).toLong()).pose;check(result.x in minOf(a.x,b.x)..maxOf(a.x,b.x));check(result.y in minOf(a.y,b.y)..maxOf(a.y,b.y));check(result.scale in minOf(a.scale,b.scale)..maxOf(a.scale,b.scale));check(result.angle in minOf(a.angle,b.angle)..maxOf(a.angle,b.angle))} }
    println("$count/$count AR geometry tests passed.")
}
