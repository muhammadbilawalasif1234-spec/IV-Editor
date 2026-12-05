package com.iveditor.media
fun main(){
 val m=FaceBlurMath;var count=0
 fun test(name:String,fn:()->Unit){fn();count++;println("PASS $name")}
 test("padding"){check(m.expanded(FaceBlurMath.Box(20,20,40,40),100,100,25)==FaceBlurMath.Box(15,15,45,45))}
 test("clipping"){check(m.expanded(FaceBlurMath.Box(0,0,10,10),100,100,60)==FaceBlurMath.Box(0,0,16,16))}
 test("outside"){check(m.expanded(FaceBlurMath.Box(110,110,120,120),100,100,0)==null)}
 test("empty"){check(m.expanded(FaceBlurMath.Box(5,5,5,10),100,100,25)==null)}
 test("strength"){check(m.radius(FaceBlurMath.Box(0,0,100,100),100)>m.radius(FaceBlurMath.Box(0,0,100,100),1))}
 test("constant"){val p=IntArray(30){0xff336699.toInt()};check(m.blur(p,6,5,4).contentEquals(p))}
 test("singleton"){val p=intArrayOf(0xffaabbcc.toInt());check(m.blur(p,1,1,10).contentEquals(p))}
 test("impulse"){val p=IntArray(25){0xff000000.toInt()};p[12]=0xffffffff.toInt();val b=m.blur(p,5,5,1);check(b[12]!=p[12]);check(b[11]!=p[11]);check(p[12]==0xffffffff.toInt());check(b.all{it ushr 24==255})}
 test("symmetry"){val p=IntArray(81){0xff000000.toInt()};p[40]=0xffffffff.toInt();val b=m.blur(p,9,9,2);for(i in b.indices)check(b[i]==b[80-i])}
 test("randomized bounds"){val random=java.util.Random(45);repeat(1000){val w=1+random.nextInt(100);val h=1+random.nextInt(100);val x=random.nextInt(w);val y=random.nextInt(h);val b=m.expanded(FaceBlurMath.Box(x,y,x+1+random.nextInt(w-x),y+1+random.nextInt(h-y)),w,h,random.nextInt(61))!!;check(b.left>=0&&b.top>=0&&b.right<=w&&b.bottom<=h&&b.width>0&&b.height>0)}}
 println("$count/$count face blur math tests passed.")
}
