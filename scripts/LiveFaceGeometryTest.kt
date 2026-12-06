package com.iveditor.media

import kotlin.math.abs

fun main() {
    val g = LiveFaceGeometry
    fun p(x: Float, y: Float) = LiveFaceGeometry.Point(x, y)
    fun b(l: Float, t: Float, r: Float, bot: Float) = LiveFaceGeometry.Box(l,t,r,bot)
    fun near(a: Float,b: Float) = abs(a-b) < .001f
    var tests = 0
    fun test(name: String, block: () -> Unit) { block(); tests++; println("PASS $name") }
    test("visible rectangle") { check(g.clipped(b(1f,2f,30f,40f),100,100)==b(1f,2f,30f,40f)) }
    test("cropped rectangle") { check(g.clipped(b(-20f,-10f,110f,120f),100,90)==b(0f,0f,100f,90f)) }
    test("offscreen and invalid") { check(g.clipped(b(-50f,0f,-10f,10f),100,100)==null); check(g.clipped(b(30f,0f,20f,10f),100,100)==null); check(g.clipped(b(Float.NaN,0f,20f,20f),100,100)==null); check(g.clipped(b(0f,0f,10f,10f),0,100)==null) }
    test("landmark bounds") { check(g.visible(p(0f,0f),100,100)); check(!g.visible(p(100f,0f),100,100)); check(!g.visible(p(1f,-1f),100,100)); check(!g.visible(p(Float.POSITIVE_INFINITY,1f),100,100)) }
    test("eye guide") { val e=g.eyeGuide(p(10f,20f),p(30f,20f))!!; check(e.center==p(20f,20f)); check(e.distance==20f); check(e.angleDegrees==0f) }
    test("mirrored order") { check(g.eyeGuide(p(30f,20f),p(10f,20f))==g.eyeGuide(p(10f,20f),p(30f,20f))) }
    test("positive roll") { val e=g.eyeGuide(p(10f,10f),p(20f,20f))!!; check(near(e.angleDegrees,45f)); check(near(e.distance,14.142136f)) }
    test("negative roll") { check(near(g.eyeGuide(p(10f,20f),p(20f,10f))!!.angleDegrees,-45f)) }
    test("vertical eyes") { check(near(g.eyeGuide(p(20f,20f),p(20f,10f))!!.angleDegrees,90f)) }
    test("missing and degenerate eyes") { check(g.eyeGuide(null,p(10f,20f))==null); check(g.eyeGuide(p(10f,10f),p(10f,10f))==null); check(g.eyeGuide(p(Float.NaN,0f),p(1f,2f))==null) }
    test("randomized clipping and mirrored geometry") {
        val random=java.util.Random(51)
        repeat(5000) {
            val x=random.nextFloat()*400-200; val y=random.nextFloat()*400-200
            val q=b(x,y,x+random.nextFloat()*200,y+random.nextFloat()*200)
            val c=g.clipped(q,100,90)
            if(c!=null) check(c.left>=0 && c.top>=0 && c.right<=100 && c.bottom<=90 && c.right>c.left && c.bottom>c.top)
            val a=p(x,y); val z=p(random.nextFloat()*400-200,random.nextFloat()*400-200)
            check(g.eyeGuide(a,z)==g.eyeGuide(z,a))
        }
    }
    println("$tests/$tests live face geometry tests passed.")
}
