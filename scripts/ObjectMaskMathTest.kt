package com.iveditor.media
fun main(){
    var n=0
    fun test(name:String,block:()->Unit){block();n++;println("PASS $name")}
    val w=800;val h=600;val (cols,rows)=ObjectMaskMath.grid(w,h)
    val mask="1"+"0".repeat(cols*rows-1)
    test("landscape grid"){check(cols==96&&rows==72)}
    test("portrait grid"){check(ObjectMaskMath.grid(600,800)==(72 to 96))}
    test("valid mask"){ObjectMaskMath.validate(w,h,cols,rows,mask)}
    test("empty mask rejected"){check(runCatching{ObjectMaskMath.validate(w,h,cols,rows,"0".repeat(cols*rows))}.isFailure)}
    test("full mask rejected"){check(runCatching{ObjectMaskMath.validate(w,h,cols,rows,"1".repeat(cols*rows))}.isFailure)}
    test("invalid grid rejected"){check(runCatching{ObjectMaskMath.validate(w,h,1,1,"1")}.isFailure)}
    test("top left selected"){check(ObjectMaskMath.selected(0,0,w,h,cols,rows,mask))}
    test("bottom right kept"){check(!ObjectMaskMath.selected(w-1,h-1,w,h,cols,rows,mask))}
    test("unmasked pixel unchanged"){check(ObjectMaskMath.merge(0x80223344.toInt(),255,255,255,false)==0x80223344.toInt())}
    test("masked RGB and original alpha"){check(ObjectMaskMath.merge(0x80223344.toInt(),255,128,3,true)==0x80ff8003.toInt())}
    println("$n/10 Kotlin mask tests passed.")
}
