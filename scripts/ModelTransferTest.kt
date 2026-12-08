package com.iveditor.media

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream

fun main() {
    var count = 0
    fun test(name:String, action:()->Unit) { action(); count++; println("PASS $name") }
    fun rejects(action:()->Unit) { check(runCatching(action).isFailure) }
    val bytes=ByteArray(140_000){ (it % 251).toByte() }
    test("exact length and monotonically increasing progress") {
        val out=ByteArrayOutputStream(); val values=mutableListOf<Long>()
        ModelTransfer.copy(ByteArrayInputStream(bytes),out,bytes.size.toLong(),{}){values.add(it)}
        check(out.toByteArray().contentEquals(bytes));check(values.last()==bytes.size.toLong());check(values.zipWithNext().all{it.first<it.second})
    }
    test("truncated body rejected") { rejects { ModelTransfer.copy(ByteArrayInputStream(byteArrayOf(1)),ByteArrayOutputStream(),2,{}, {}) } }
    test("oversized body rejected before write") { val out=ByteArrayOutputStream();rejects { ModelTransfer.copy(ByteArrayInputStream(bytes),out,1,{}, {}) };check(out.size()==0) }
    test("cancel before transfer") { val out=ByteArrayOutputStream();rejects { ModelTransfer.copy(ByteArrayInputStream(bytes),out,bytes.size.toLong(),{throw InterruptedException()}, {}) };check(out.size()==0) }
    test("cancel after first chunk") { val out=ByteArrayOutputStream(); var cancelled=false;rejects { ModelTransfer.copy(ByteArrayInputStream(bytes),out,bytes.size.toLong(),{if(cancelled)throw InterruptedException()},{cancelled=true}) };check(out.size() in 1 until bytes.size) }
    test("cancel during a blocking read does not commit bytes") { val out=ByteArrayOutputStream();var cancelled=false;val source=object:InputStream(){override fun read():Int=-1; override fun read(b:ByteArray,off:Int,len:Int):Int {b[off]=1;cancelled=true;return 1}};rejects { ModelTransfer.copy(source,out,1,{if(cancelled)throw InterruptedException()}, {}) };check(out.size()==0) }
    test("reject invalid size") { rejects { ModelTransfer.copy(ByteArrayInputStream(byteArrayOf()),ByteArrayOutputStream(),0,{}, {}) } }
    test("known SHA-256 and corruption detection") {val file=File.createTempFile("iv-model-test", ".part");try{file.writeText("abc");check(ModelTransfer.sha256(file)=="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");file.writeText("abd");check(ModelTransfer.sha256(file)!="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")}finally{file.delete()} }
    println("$count/$count model-transfer JVM checks passed.")
}
