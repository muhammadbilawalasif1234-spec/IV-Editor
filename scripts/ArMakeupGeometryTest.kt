package com.iveditor.media

import kotlin.math.abs
fun main() {
    val g=ArMakeupGeometry
    val pose=ArFilterGeometry.Pose(100f,100f,50f,0f)
    fun pt(x:Float,y:Float)=LiveFaceGeometry.Point(x,y)
    val a=pt(65f,130f); val b=pt(135f,130f); val l=pt(85f,150f);val r=pt(115f,150f);val bottom=pt(100f,156f)
    var count=0
    fun test(name:String,block:()->Unit){block();count++;println("PASS $name")}
    fun layout(p:ArFilterGeometry.Pose=pose, c1:LiveFaceGeometry.Point?=a,c2:LiveFaceGeometry.Point?=b,m1:LiveFaceGeometry.Point?=l,m2:LiveFaceGeometry.Point?=r,mb:LiveFaceGeometry.Point?=bottom)=g.layout(p,c1,c2,m1,m2,mb)
    test("landmark localization"){check(g.local(a,pose)==pt(-.7f,.6f))}
    test("normal layout"){val o=layout();check(o.cheeks.size==2);check(o.lip!=null);check(abs(o.lip.width-.546f)<.001f)}
    test("mirrored landmark order"){val one=layout();val two=layout(c1=b,c2=a,m1=r,m2=l);check(one.cheeks.toSet()==two.cheeks.toSet());check(one.lip==two.lip)}
    test("missing landmarks"){val o=layout(c1=null,c2=null,m1=null,mb=null);check(o.cheeks.isEmpty()&&o.lip==null)}
    test("invalid cheek and duplicated side"){check(layout(c1=pt(100f,100f)).cheeks.size==1);check(layout(c1=b,c2=b).cheeks.isEmpty())}
    test("invalid lip positions"){check(layout(m1=r).lip==null);check(layout(mb=pt(160f,160f)).lip==null);check(layout(mb=pt(100f,175f)).lip==null)}
    test("reject nonfinite invalid scale"){check(layout(p=pose.copy(scale=0f)).cheeks.isEmpty());check(g.local(pt(Float.NaN,1f),pose)==null);check(g.local(a,pose.copy(angle=Float.NaN))==null)}
    test("rotation normalization"){val p=pose.copy(angle=90f);val local=g.local(pt(70f,65f),p)!!;check(abs(local.x+.7f)<.001f&&abs(local.y-.6f)<.001f)}
    test("intensity and bounds"){check(g.alpha(0,132)==0);check(g.alpha(50,132)==66);check(g.alpha(100,132)==132);check(g.alpha(-4,132)==0);check(g.alpha(999,300)==255)}
    test("tone fallback"){check(ArMakeupGeometry.Tone.entries.size==3);check(ArMakeupGeometry.Tone.fromName("BERRY")==ArMakeupGeometry.Tone.BERRY);check(ArMakeupGeometry.Tone.fromName(null)==ArMakeupGeometry.Tone.ROSE)}
    test("randomized inverse transforms") { val random=java.util.Random(53); repeat(5000){val p=ArFilterGeometry.Pose(200f,300f,10+random.nextFloat()*200,random.nextFloat()*140-70); val x=random.nextFloat()*2-1; val y=random.nextFloat()*2-1;val angle=Math.toRadians(p.angle.toDouble()); val world=pt(p.x+p.scale*(x*kotlin.math.cos(angle)-y*kotlin.math.sin(angle)).toFloat(),p.y+p.scale*(x*kotlin.math.sin(angle)+y*kotlin.math.cos(angle)).toFloat());val local=g.local(world,p)!!;check(abs(local.x-x)<.00001f&&abs(local.y-y)<.00001f)} }
    println("$count/$count makeup geometry tests passed.")
}
