package com.iveditor.media
fun main(){
 val s=ObjectBlurSelection;var count=0
 fun test(name:String,fn:()->Unit){fn();count++;println("PASS $name")}
 fun l(i:Int,c:Float)=ObjectBlurSelection.Label(i,c)
 test("all includes unknown"){check(s.matches("all",100,emptyList()));check(s.matches("all",100,listOf(l(-1,0f))))}
 test("category mapping"){listOf("fashion","home","food","places","plants").forEachIndexed{i,c->check(s.matches(c,50,listOf(l(i,.5f))));check(!s.matches(c,50,listOf(l((i+1)%5,1f))))}}
 test("confidence boundary"){check(s.matches("food",60,listOf(l(2,.6f))));check(!s.matches("food",61,listOf(l(2,.6f))))}
 test("any qualifying label"){check(s.matches("plants",70,listOf(l(2,1f),l(4,.8f),l(4,.1f))))}
 test("unknown excluded"){check(!s.matches("food",0,emptyList()));check(!s.matches("food",0,listOf(l(-1,1f))))}
 test("invalid confidence values"){for(c in listOf(Float.NaN,Float.POSITIVE_INFINITY,-.1f,1.1f))check(!s.matches("food",0,listOf(l(2,c))))}
 test("valid settings"){check(!s.valid("car",60));check(!s.valid("all",101));check(!s.valid("all",-1));check(s.valid("all",0));check(s.valid("plants",100))}
 test("invalid rejects"){check(runCatching{s.matches("car",60,emptyList())}.isFailure)}
 test("randomized"){val r=java.util.Random(46);repeat(2000){val i=r.nextInt(5);val c=r.nextInt(101);val p=r.nextFloat();val category=listOf("fashion","home","food","places","plants")[i];check(s.matches(category,c,listOf(l(i,p)))==(p>=c/100f))}}
 println("$count/$count object selection tests passed.")
}
